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
	// Stats, memorix graph, workflows
	r.Get("/docroute/stats", h.handleStats)
	r.Get("/docroute/memorix-graph", h.handleMemorixGraph)
	r.Get("/docroute/workflows", h.handleWorkflows)
	r.Post("/docroute/reprocess-stuck", h.handleReprocessStuck)
	// Workflow actions — officer approve/reject/escalate
	r.Post("/docroute/documents/{id}/action", h.handleAction)
	r.Get("/docroute/pending-reviews", h.handlePendingReviews)
	r.Get("/docroute/events", h.handleSSE)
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

// handleStats returns aggregate statistics for the dashboard.
func (h *Handler) handleStats(w http.ResponseWriter, r *http.Request) {
	wsID := auth.WorkspaceIDFromCtx(r.Context())
	if wsID == "" {
		http.Error(w, `{"error":"workspace context required"}`, http.StatusUnauthorized)
		return
	}

	stats, err := h.store.GetDashboardStats(r.Context(), wsID)
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"error":"%v"}`, err), http.StatusInternalServerError)
		return
	}

	// Add Memorix memory count if available
	if h.memorix != nil {
		resp, err := h.memorix.Search(r.Context(), "document", 100, nil)
		if err == nil {
			stats.MemorixMemories = resp.Total
		}
		corrResp, err := h.memorix.Search(r.Context(), "correction", 100, []string{"correction"})
		if err == nil {
			stats.TotalCorrections = corrResp.Total
		}
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(stats)
}

// handleMemorixGraph returns knowledge graph data from Memorix for visualization.
func (h *Handler) handleMemorixGraph(w http.ResponseWriter, r *http.Request) {
	graph := &MemorixGraph{
		Nodes: []MemorixGraphNode{},
		Edges: []MemorixGraphEdge{},
	}

	if h.memorix == nil {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(graph)
		return
	}

	// Department nodes (fixed)
	departments := map[string]string{
		"land_use_request":    "Phòng TN&MT",
		"citizen_complaint":   "Thanh tra",
		"business_license":    "Phòng ĐKKD",
		"construction_permit": "Phòng Xây dựng",
		"tax_inquiry":         "Chi cục Thuế",
		"legal_petition":      "Phòng Tư pháp",
		"general_inquiry":     "VP UBND",
	}
	deptColors := map[string]string{
		"Phòng TN&MT": "#22c55e", "Thanh tra": "#ef4444", "Phòng ĐKKD": "#3b82f6",
		"Phòng Xây dựng": "#f59e0b", "Chi cục Thuế": "#8b5cf6", "Phòng Tư pháp": "#ec4899",
		"VP UBND": "#6366f1",
	}

	for _, dept := range departments {
		graph.Nodes = append(graph.Nodes, MemorixGraphNode{
			ID: "dept:" + dept, Label: dept, Type: "department",
			Color: deptColors[dept], Size: 30,
		})
	}

	// Doc type nodes
	typeColors := map[string]string{
		"land_use_request": "#22c55e", "citizen_complaint": "#ef4444",
		"business_license": "#3b82f6", "construction_permit": "#f59e0b",
		"tax_inquiry": "#8b5cf6", "legal_petition": "#ec4899", "general_inquiry": "#6366f1",
	}
	typeLabels := map[string]string{
		"land_use_request": "Đất đai", "citizen_complaint": "Khiếu nại",
		"business_license": "Giấy phép KD", "construction_permit": "Xây dựng",
		"tax_inquiry": "Thuế", "legal_petition": "Kiến nghị", "general_inquiry": "Hồ sơ chung",
	}

	for docType, label := range typeLabels {
		graph.Nodes = append(graph.Nodes, MemorixGraphNode{
			ID: "type:" + docType, Label: label, Type: "doc_type",
			Color: typeColors[docType], Size: 24,
		})
		// Connect type to department
		if dept, ok := departments[docType]; ok {
			graph.Edges = append(graph.Edges, MemorixGraphEdge{
				Source: "type:" + docType, Target: "dept:" + dept,
				Label: "routed_to", Weight: 1.0,
			})
		}
	}

	// Document memories from Memorix
	docResp, err := h.memorix.Search(r.Context(), "government document Vietnamese", 50, []string{"document"})
	if err == nil {
		graph.Stats.TotalDocuments = docResp.Total
		for _, mem := range docResp.Results {
			nodeID := "mem:" + mem.MemoryID
			graph.Nodes = append(graph.Nodes, MemorixGraphNode{
				ID: nodeID, Label: mem.Title, Type: "document",
				Size: 16, Metadata: map[string]any{
					"score": mem.Score, "created_at": mem.CreatedAt,
				},
			})
			// Connect to doc type
			for _, tag := range mem.Tags {
				if _, ok := typeLabels[tag]; ok {
					graph.Edges = append(graph.Edges, MemorixGraphEdge{
						Source: nodeID, Target: "type:" + tag,
						Label: "classified_as", Weight: mem.Score,
					})
				}
			}
			graph.Stats.TotalMemories++
		}
	}

	// Correction memories
	corrResp, err := h.memorix.Search(r.Context(), "correction classification", 20, []string{"correction"})
	if err == nil {
		for _, mem := range corrResp.Results {
			nodeID := "corr:" + mem.MemoryID
			graph.Nodes = append(graph.Nodes, MemorixGraphNode{
				ID: nodeID, Label: mem.Title, Type: "correction",
				Color: "#f59e0b", Size: 18,
			})
			// Connect to relevant doc type
			for _, tag := range mem.Tags {
				if _, ok := typeLabels[tag]; ok {
					graph.Edges = append(graph.Edges, MemorixGraphEdge{
						Source: nodeID, Target: "type:" + tag,
						Label: "corrected_to", Weight: mem.Confidence,
					})
				}
			}
			graph.Stats.TotalCorrections++
		}
	}

	graph.Stats.Clusters = len(departments)

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(graph)
}

// handleWorkflows returns active workflow definitions.
func (h *Handler) handleWorkflows(w http.ResponseWriter, r *http.Request) {
	wsID := auth.WorkspaceIDFromCtx(r.Context())
	if wsID == "" {
		http.Error(w, `{"error":"workspace context required"}`, http.StatusUnauthorized)
		return
	}

	defs, err := h.store.GetWorkflowDefinitions(r.Context(), wsID)
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"error":"%v"}`, err), http.StatusInternalServerError)
		return
	}
	if defs == nil {
		defs = []map[string]any{}
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]any{
		"workflows": defs,
		"total":     len(defs),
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

// handleReprocessStuck finds documents stuck in "processing" and resumes them.
func (h *Handler) handleReprocessStuck(w http.ResponseWriter, r *http.Request) {
	docs, err := h.store.ListStuckDocuments(r.Context())
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"error":"%v"}`, err), http.StatusInternalServerError)
		return
	}

	// Respond immediately with count, process in background
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]any{
		"message":  fmt.Sprintf("Reprocessing %d stuck documents", len(docs)),
		"count":    len(docs),
		"document_ids": func() []string {
			ids := make([]string, len(docs))
			for i, d := range docs {
				ids[i] = d.ID
			}
			return ids
		}(),
	})

	// Process each stuck document in the background with rate limiting
	for _, doc := range docs {
		doc := doc // capture
		go func() {
			ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
			defer cancel()
			if err := h.pipeline.ResumeDocument(ctx, &doc); err != nil {
				log.Printf("DocRoute: reprocess failed for %s: %v", doc.ID, err)
			}
			// Small delay between docs to avoid rate limiting
			time.Sleep(2 * time.Second)
		}()
		time.Sleep(500 * time.Millisecond) // stagger goroutine launches
	}
}

// handleAction processes an officer's action (approve/reject/escalate) on a document.
func (h *Handler) handleAction(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	doc, err := h.store.GetDocument(r.Context(), id)
	if err != nil {
		http.Error(w, `{"error":"document not found"}`, http.StatusNotFound)
		return
	}

	if doc.Status != "waiting_review" {
		http.Error(w, fmt.Sprintf(`{"error":"document is not waiting for review (status=%s)"}`, doc.Status), http.StatusBadRequest)
		return
	}

	var req ActionRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, `{"error":"invalid request body"}`, http.StatusBadRequest)
		return
	}

	validActions := map[string]bool{"approve": true, "reject": true, "escalate": true}
	if !validActions[req.Action] {
		http.Error(w, `{"error":"action must be approve, reject, or escalate"}`, http.StatusBadRequest)
		return
	}

	// Find the waiting node if not specified
	if req.NodeID == "" && doc.WorkflowExec != nil {
		for _, n := range doc.WorkflowExec.Nodes {
			if n.Status == "waiting" {
				req.NodeID = n.ID
				break
			}
		}
	}

	// Record the action in workflow history
	if doc.WorkflowExec != nil {
		doc.WorkflowExec.ActionHistory = append(doc.WorkflowExec.ActionHistory, WorkflowAction{
			NodeID:    req.NodeID,
			Action:    req.Action,
			Note:      req.Note,
			Timestamp: time.Now(),
		})
	}

	// Complete the corresponding inbox task
	if req.NodeID != "" {
		if err := h.store.CompleteHumanTask(r.Context(), doc.WorkspaceID, doc.ID, req.NodeID, req.Action, req.Note); err != nil {
			log.Printf("DocRoute: WARNING failed to complete inbox task for %s/%s: %v", doc.ID, req.NodeID, err)
		}
	}

	// Resume the pipeline in background
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Minute)
		defer cancel()
		if err := h.pipeline.ResumeAfterAction(ctx, doc, req); err != nil {
			log.Printf("DocRoute: resume after action failed for %s: %v", doc.ID, err)
		}
	}()

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]any{
		"document":     doc,
		"action":       req.Action,
		"node_id":      req.NodeID,
		"message":      fmt.Sprintf("Action '%s' applied, workflow resuming", req.Action),
	})
}

// handlePendingReviews returns documents waiting for officer review.
func (h *Handler) handlePendingReviews(w http.ResponseWriter, r *http.Request) {
	wsID := auth.WorkspaceIDFromCtx(r.Context())
	if wsID == "" {
		http.Error(w, `{"error":"workspace context required"}`, http.StatusUnauthorized)
		return
	}

	docs, err := h.store.ListDocuments(r.Context(), wsID, "", "waiting_review")
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"error":"%v"}`, err), http.StatusInternalServerError)
		return
	}
	if docs == nil {
		docs = []DocumentProcessing{}
	}

	// Build a summary of pending tasks
	type PendingTask struct {
		DocumentID   string `json:"document_id"`
		FileName     string `json:"file_name"`
		DocumentType string `json:"document_type"`
		Department   string `json:"assigned_department"`
		WaitingAt    string `json:"waiting_at"`     // node label
		WaitingNode  string `json:"waiting_node"`   // node ID
		Options      []string `json:"action_options"`
		CreatedAt    string `json:"created_at"`
		WaitDuration string `json:"wait_duration"`
	}

	var tasks []PendingTask
	for _, doc := range docs {
		task := PendingTask{
			DocumentID:   doc.ID,
			FileName:     doc.FileName,
			DocumentType: doc.DocumentType,
			Department:   doc.AssignedDepartment,
			CreatedAt:    doc.CreatedAt.Format(time.RFC3339),
			WaitDuration: time.Since(doc.UpdatedAt).Round(time.Second).String(),
		}

		// Find the waiting node(s)
		if doc.WorkflowExec != nil {
			for _, n := range doc.WorkflowExec.Nodes {
				if n.Status == "waiting" {
					task.WaitingAt = n.Label
					task.WaitingNode = n.ID
					task.Options = n.ActionOptions
					break
				}
			}
		}

		tasks = append(tasks, task)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]any{
		"pending_tasks": tasks,
		"total":         len(tasks),
	})
}

// handleSSE streams Server-Sent Events for real-time workflow updates.
func (h *Handler) handleSSE(w http.ResponseWriter, r *http.Request) {
	flusher, ok := w.(http.Flusher)
	if !ok {
		http.Error(w, `{"error":"streaming not supported"}`, http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")
	w.Header().Set("Access-Control-Allow-Origin", "*")

	wsID := auth.WorkspaceIDFromCtx(r.Context())

	// Send initial state
	docs, _ := h.store.ListDocuments(r.Context(), wsID, "", "")
	if docs == nil {
		docs = []DocumentProcessing{}
	}
	initialData, _ := json.Marshal(map[string]any{
		"type":      "initial",
		"documents": docs,
		"total":     len(docs),
	})
	fmt.Fprintf(w, "data: %s\n\n", initialData)
	flusher.Flush()

	// Poll for changes every 2 seconds
	ticker := time.NewTicker(2 * time.Second)
	defer ticker.Stop()

	lastStatus := make(map[string]string)
	for _, doc := range docs {
		lastStatus[doc.ID] = doc.Status
		if doc.WorkflowExec != nil {
			lastStatus[doc.ID] += ":" + doc.WorkflowExec.CurrentNode
		}
	}

	for {
		select {
		case <-r.Context().Done():
			return
		case <-ticker.C:
			docs, err := h.store.ListDocuments(r.Context(), wsID, "", "")
			if err != nil {
				continue
			}
			if docs == nil {
				docs = []DocumentProcessing{}
			}

			// Detect changes
			var changed []DocumentProcessing
			for _, doc := range docs {
				currentKey := doc.Status
				if doc.WorkflowExec != nil {
					currentKey += ":" + doc.WorkflowExec.CurrentNode
					// Also include node statuses for fine-grained detection
					for _, n := range doc.WorkflowExec.Nodes {
						currentKey += ":" + n.Status
					}
				}
				if prev, ok := lastStatus[doc.ID]; !ok || prev != currentKey {
					changed = append(changed, doc)
					lastStatus[doc.ID] = currentKey
				}
			}

			if len(changed) > 0 {
				updateData, _ := json.Marshal(map[string]any{
					"type":      "update",
					"documents": changed,
					"total":     len(docs),
				})
				fmt.Fprintf(w, "data: %s\n\n", updateData)
				flusher.Flush()
			}

			// Send heartbeat every cycle to keep connection alive
			fmt.Fprintf(w, ": heartbeat\n\n")
			flusher.Flush()
		}
	}
}
