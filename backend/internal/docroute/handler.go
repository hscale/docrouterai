package docroute

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"bpms/internal/auth"
	"bpms/internal/memorix"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
)

// Handler handles DocRoute HTTP endpoints.
type Handler struct {
	store       *Store
	pipeline    *Pipeline
	memorix     *memorix.Client
	storagePath string
}

// NewHandler creates a new DocRoute HTTP handler.
func NewHandler(store *Store, pipeline *Pipeline, storagePath string) *Handler {
	return &Handler{
		store:       store,
		pipeline:    pipeline,
		storagePath: storagePath,
	}
}

// SetMemorix enables institutional memory features.
func (h *Handler) SetMemorix(m *memorix.Client) {
	h.memorix = m
}

// RegisterRoutes registers all DocRoute endpoints on the given router.
func (h *Handler) RegisterRoutes(r chi.Router) {
	r.Post("/docroute/upload", h.handleUpload)
	r.Get("/docroute/documents", h.handleList)
	r.Get("/docroute/documents/{id}", h.handleGet)
	r.Get("/docroute/documents/{id}/file", h.handleServeFile)
	r.Get("/docroute/routing-rules", h.handleRoutingRules)
	r.Post("/docroute/documents/{id}/correct", h.handleCorrection)
	r.Get("/docroute/documents/{id}/similar", h.handleSimilar)
}

// handleUpload accepts a file upload and starts AI processing.
func (h *Handler) handleUpload(w http.ResponseWriter, r *http.Request) {
	wsID := auth.WorkspaceIDFromCtx(r.Context())
	if wsID == "" {
		http.Error(w, `{"error":"workspace context required"}`, http.StatusUnauthorized)
		return
	}

	// Parse multipart form (max 50MB)
	if err := r.ParseMultipartForm(50 << 20); err != nil {
		http.Error(w, `{"error":"invalid multipart form"}`, http.StatusBadRequest)
		return
	}

	file, header, err := r.FormFile("file")
	if err != nil {
		http.Error(w, `{"error":"file field required"}`, http.StatusBadRequest)
		return
	}
	defer file.Close()

	// Validate file type
	ext := strings.ToLower(filepath.Ext(header.Filename))
	validExts := map[string]string{
		".pdf": "pdf", ".jpg": "jpg", ".jpeg": "jpg", ".png": "png", ".webp": "webp", ".txt": "txt",
	}
	fileType, ok := validExts[ext]
	if !ok {
		http.Error(w, `{"error":"unsupported file type, use PDF, JPG, or PNG"}`, http.StatusBadRequest)
		return
	}

	// Create storage directory
	docID := uuid.New().String()
	dir := filepath.Join(h.storagePath, "docroute", wsID)
	if err := os.MkdirAll(dir, 0755); err != nil {
		http.Error(w, `{"error":"storage error"}`, http.StatusInternalServerError)
		return
	}

	// Save file
	filePath := filepath.Join(dir, docID+ext)
	dst, err := os.Create(filePath)
	if err != nil {
		http.Error(w, `{"error":"storage error"}`, http.StatusInternalServerError)
		return
	}
	written, err := io.Copy(dst, file)
	dst.Close()
	if err != nil {
		os.Remove(filePath)
		http.Error(w, `{"error":"file write error"}`, http.StatusInternalServerError)
		return
	}

	// Create document record
	doc := &DocumentProcessing{
		WorkspaceID: wsID,
		FileName:    header.Filename,
		FilePath:    filePath,
		FileType:    fileType,
		FileSize:    written,
		Status:      "pending",
	}

	if err := h.store.CreateDocument(r.Context(), doc); err != nil {
		os.Remove(filePath)
		http.Error(w, fmt.Sprintf(`{"error":"database error: %v"}`, err), http.StatusInternalServerError)
		return
	}

	// Start AI processing in background with a detached context
	// (r.Context() is cancelled when the HTTP response completes)
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Minute)
		defer cancel()
		if err := h.pipeline.Process(ctx, doc); err != nil {
			log.Printf("DocRoute: pipeline error for %s: %v", doc.ID, err)
		}
	}()

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(doc)
}

// handleGet returns a single document processing record.
func (h *Handler) handleGet(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	doc, err := h.store.GetDocument(r.Context(), id)
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"error":"document not found: %v"}`, err), http.StatusNotFound)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(doc)
}

// handleList returns documents for the current workspace.
func (h *Handler) handleList(w http.ResponseWriter, r *http.Request) {
	wsID := auth.WorkspaceIDFromCtx(r.Context())
	if wsID == "" {
		http.Error(w, `{"error":"workspace context required"}`, http.StatusUnauthorized)
		return
	}

	securityLevel := r.URL.Query().Get("security_level")
	status := r.URL.Query().Get("status")

	docs, err := h.store.ListDocuments(r.Context(), wsID, securityLevel, status)
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"error":"%v"}`, err), http.StatusInternalServerError)
		return
	}
	if docs == nil {
		docs = []DocumentProcessing{}
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]any{
		"documents":  docs,
		"totalCount": len(docs),
	})
}

// handleServeFile serves the original uploaded document file.
func (h *Handler) handleServeFile(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	doc, err := h.store.GetDocument(r.Context(), id)
	if err != nil {
		http.Error(w, `{"error":"document not found"}`, http.StatusNotFound)
		return
	}

	http.ServeFile(w, r, doc.FilePath)
}

// handleRoutingRules returns all routing rules.
func (h *Handler) handleRoutingRules(w http.ResponseWriter, r *http.Request) {
	rules, err := h.store.GetAllRoutingRules(r.Context())
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"error":"%v"}`, err), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]any{"rules": rules})
}

// handleCorrection stores an officer's classification correction in Memorix.
func (h *Handler) handleCorrection(w http.ResponseWriter, r *http.Request) {
	if h.memorix == nil {
		http.Error(w, `{"error":"institutional memory not enabled"}`, http.StatusServiceUnavailable)
		return
	}

	id := chi.URLParam(r, "id")
	doc, err := h.store.GetDocument(r.Context(), id)
	if err != nil {
		http.Error(w, `{"error":"document not found"}`, http.StatusNotFound)
		return
	}

	var req struct {
		DocumentType  string `json:"document_type"`
		SecurityLevel string `json:"security_level"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, `{"error":"invalid request body"}`, http.StatusBadRequest)
		return
	}

	originalType := doc.DocumentType
	originalSecurity := doc.SecurityLevel

	// Update the document record
	if req.DocumentType != "" {
		doc.DocumentType = req.DocumentType
	}
	if req.SecurityLevel != "" {
		doc.SecurityLevel = req.SecurityLevel
	}

	// Re-route based on corrected type
	if req.DocumentType != "" && req.DocumentType != originalType {
		rule, err := h.store.GetRoutingRule(r.Context(), req.DocumentType)
		if err == nil {
			doc.AssignedDepartment = rule.TargetDepartment
		}
	}

	h.store.UpdateDocument(r.Context(), doc)

	// Store correction in Memorix for learning
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
		defer cancel()
		if err := h.memorix.StoreCorrection(ctx, doc.ID,
			originalType, doc.DocumentType,
			originalSecurity, doc.SecurityLevel,
			doc.ExtractedText); err != nil {
			log.Printf("DocRoute: memorix correction store failed: %v", err)
		} else {
			log.Printf("DocRoute: correction stored — %s→%s for doc %s", originalType, doc.DocumentType, doc.ID)
		}
	}()

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]any{
		"document":          doc,
		"correction_stored": true,
		"original_type":     originalType,
		"corrected_type":    doc.DocumentType,
	})
}

// handleSimilar returns similar past documents from Memorix.
func (h *Handler) handleSimilar(w http.ResponseWriter, r *http.Request) {
	if h.memorix == nil {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]any{"similar": []any{}, "total": 0})
		return
	}

	id := chi.URLParam(r, "id")
	doc, err := h.store.GetDocument(r.Context(), id)
	if err != nil {
		http.Error(w, `{"error":"document not found"}`, http.StatusNotFound)
		return
	}

	searchText := doc.ExtractedText
	if searchText == "" {
		searchText = doc.AISummary
	}
	if searchText == "" {
		searchText = doc.FileName
	}

	results, err := h.memorix.FindSimilarDocuments(r.Context(), searchText, 5)
	if err != nil {
		log.Printf("DocRoute: memorix similar search failed: %v", err)
		results = nil
	}

	// Filter out the current document itself
	filtered := make([]memorix.SearchResult, 0, len(results))
	for _, r := range results {
		if r.TopicKey != "doc:"+id {
			filtered = append(filtered, r)
		}
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]any{
		"similar": filtered,
		"total":   len(filtered),
	})
}
