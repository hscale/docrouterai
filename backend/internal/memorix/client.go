package memorix

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"
)

// Client communicates with the Memorix REST API.
type Client struct {
	baseURL string
	tenant  string
	project string
	agent   string
	http    *http.Client
}

// NewClient creates a Memorix client scoped to a tenant/project/agent.
func NewClient(baseURL, tenant, project, agent string) *Client {
	return &Client{
		baseURL: baseURL,
		tenant:  tenant,
		project: project,
		agent:   agent,
		http:    &http.Client{Timeout: 10 * time.Second},
	}
}

// --- Request / Response types ---

type StoreRequest struct {
	Tenant     string   `json:"tenant,omitempty"`
	Project    string   `json:"project,omitempty"`
	Agent      string   `json:"agent,omitempty"`
	Text       string   `json:"text"`
	TopicKey   string   `json:"topic_key,omitempty"`
	Tags       []string `json:"tags,omitempty"`
	MemoryType string   `json:"memory_type,omitempty"`
	Title      string   `json:"title,omitempty"`
	Confidence float32  `json:"confidence,omitempty"`
}

type StoreResponse struct {
	MemoryID    string `json:"memory_id"`
	EmbeddingID string `json:"embedding_id"`
}

type SearchRequest struct {
	Tenant     string   `json:"tenant,omitempty"`
	Project    string   `json:"project,omitempty"`
	Agent      string   `json:"agent,omitempty"`
	Query      string   `json:"query"`
	TopK       int      `json:"top_k,omitempty"`
	Tags       []string `json:"tags,omitempty"`
	MemoryType string   `json:"memory_type,omitempty"`
}

type SearchResponse struct {
	Results []SearchResult `json:"results"`
	Total   int            `json:"total"`
}

type SearchResult struct {
	MemoryID   string   `json:"memory_id"`
	Text       string   `json:"text"`
	Score      float32  `json:"score"`
	Confidence float32  `json:"confidence"`
	CreatedAt  string   `json:"created_at"`
	Tags       []string `json:"tags"`
	Title      string   `json:"title"`
	MemoryType string   `json:"memory_type"`
	TopicKey   string   `json:"topic_key"`
}

// --- Core methods ---

// Store saves a memory in Memorix.
func (c *Client) Store(ctx context.Context, req *StoreRequest) (*StoreResponse, error) {
	req.Tenant = c.tenant
	req.Project = c.project
	req.Agent = c.agent
	return doPost[StoreResponse](ctx, c, "/memory", req)
}

// Search finds semantically similar memories.
func (c *Client) Search(ctx context.Context, query string, topK int, tags []string) (*SearchResponse, error) {
	req := &SearchRequest{
		Tenant:  c.tenant,
		Project: c.project,
		Agent:   c.agent,
		Query:   query,
		TopK:    topK,
		Tags:    tags,
	}
	return doPost[SearchResponse](ctx, c, "/search", req)
}

// --- Convenience methods for DocRoute ---

// StoreDocumentMemory stores a processed document as a memory for future similarity search.
func (c *Client) StoreDocumentMemory(ctx context.Context, docID, docType, department, summary, extractedText string) error {
	text := fmt.Sprintf("Document type: %s\nDepartment: %s\nSummary: %s\nContent: %s",
		docType, department, summary, truncate(extractedText, 2000))

	_, err := c.Store(ctx, &StoreRequest{
		Text:       text,
		TopicKey:   "doc:" + docID,
		Tags:       []string{"document", docType},
		MemoryType: "document",
		Title:      fmt.Sprintf("%s → %s", docType, department),
	})
	return err
}

// StoreCorrection stores an officer's classification correction as a learning memory.
func (c *Client) StoreCorrection(ctx context.Context, docID, originalType, correctedType, originalSecurity, correctedSecurity, extractedText string) error {
	text := fmt.Sprintf(
		"CORRECTION: Document was classified as '%s' (security: %s) but officer corrected to '%s' (security: %s).\nDocument content: %s",
		originalType, originalSecurity, correctedType, correctedSecurity, truncate(extractedText, 1500))

	_, err := c.Store(ctx, &StoreRequest{
		Text:       text,
		TopicKey:   "correction:" + docID,
		Tags:       []string{"correction", correctedType},
		MemoryType: "correction",
		Title:      fmt.Sprintf("Correction: %s → %s", originalType, correctedType),
		Confidence: 1.0,
	})
	return err
}

// FindSimilarDocuments searches for documents with similar content.
func (c *Client) FindSimilarDocuments(ctx context.Context, text string, topK int) ([]SearchResult, error) {
	resp, err := c.Search(ctx, truncate(text, 500), topK, []string{"document"})
	if err != nil {
		return nil, err
	}
	return resp.Results, nil
}

// FindCorrections searches for past corrections relevant to this document content.
func (c *Client) FindCorrections(ctx context.Context, text string) ([]SearchResult, error) {
	resp, err := c.Search(ctx, truncate(text, 500), 5, []string{"correction"})
	if err != nil {
		return nil, err
	}
	return resp.Results, nil
}

// --- helpers ---

func doPost[T any](ctx context.Context, c *Client, path string, body any) (*T, error) {
	jsonBody, err := json.Marshal(body)
	if err != nil {
		return nil, fmt.Errorf("memorix: marshal: %w", err)
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.baseURL+path, bytes.NewReader(jsonBody))
	if err != nil {
		return nil, fmt.Errorf("memorix: create request: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.http.Do(req)
	if err != nil {
		return nil, fmt.Errorf("memorix: request failed: %w", err)
	}
	defer resp.Body.Close()

	respBody, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("memorix: read response: %w", err)
	}

	if resp.StatusCode >= 400 {
		return nil, fmt.Errorf("memorix: %d: %s", resp.StatusCode, string(respBody))
	}

	var result T
	if err := json.Unmarshal(respBody, &result); err != nil {
		return nil, fmt.Errorf("memorix: unmarshal: %w", err)
	}
	return &result, nil
}

func truncate(s string, maxLen int) string {
	if len(s) <= maxLen {
		return s
	}
	return s[:maxLen]
}
