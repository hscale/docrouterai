package ai

import (
	"context"
	"encoding/json"
	"fmt"

	"bpms/internal/docroute"
)

// ── DocRoute Query Documents ──────────────────────────────────────

// DocRouteQueryExecutor implements the docroute_query tool.
type DocRouteQueryExecutor struct {
	store *docroute.Store
}

func NewDocRouteQueryExecutor(store *docroute.Store) *DocRouteQueryExecutor {
	return &DocRouteQueryExecutor{store: store}
}

type docRouteQueryInput struct {
	Status        string `json:"status,omitempty"`
	SecurityLevel string `json:"security_level,omitempty"`
	DocumentType  string `json:"document_type,omitempty"`
}

func (e *DocRouteQueryExecutor) Execute(ctx context.Context, tc ToolContext, input json.RawMessage) (json.RawMessage, error) {
	var in docRouteQueryInput
	if err := json.Unmarshal(input, &in); err != nil {
		return nil, fmt.Errorf("invalid input: %w", err)
	}

	docs, err := e.store.ListDocuments(ctx, tc.WorkspaceID.String(), in.SecurityLevel, in.Status)
	if err != nil {
		return nil, fmt.Errorf("failed to query documents: %w", err)
	}

	// Filter by document_type client-side (store only supports security_level + status)
	if in.DocumentType != "" {
		filtered := make([]docroute.DocumentProcessing, 0)
		for _, d := range docs {
			if d.DocumentType == in.DocumentType {
				filtered = append(filtered, d)
			}
		}
		docs = filtered
	}

	// Return concise summaries, not full extracted text
	type docSummary struct {
		ID                 string  `json:"id"`
		FileName           string  `json:"file_name"`
		DocumentType       string  `json:"document_type"`
		SecurityLevel      string  `json:"security_level"`
		AIConfidence       float32 `json:"ai_confidence"`
		AISummary          string  `json:"ai_summary"`
		AssignedDepartment string  `json:"assigned_department"`
		Status             string  `json:"status"`
		CreatedAt          string  `json:"created_at"`
	}

	summaries := make([]docSummary, 0, len(docs))
	for _, d := range docs {
		summaries = append(summaries, docSummary{
			ID:                 d.ID,
			FileName:           d.FileName,
			DocumentType:       d.DocumentType,
			SecurityLevel:      d.SecurityLevel,
			AIConfidence:       d.AIConfidence,
			AISummary:          d.AISummary,
			AssignedDepartment: d.AssignedDepartment,
			Status:             d.Status,
			CreatedAt:          d.CreatedAt.Format("2006-01-02 15:04"),
		})
	}

	return json.Marshal(map[string]any{
		"documents":   summaries,
		"total_count": len(summaries),
	})
}

func DocRouteQueryDefinition() map[string]any {
	return map[string]any{
		"name":        "docroute_query",
		"description": "Query documents processed by DocRoute AI. Returns a list of classified documents with their type, security level, assigned department, and AI summary. Use for questions about documents, document counts, or document status.",
		"input_schema": map[string]any{
			"type": "object",
			"properties": map[string]any{
				"status": map[string]any{
					"type":        "string",
					"enum":        []string{"pending", "processing", "completed", "failed"},
					"description": "Filter by processing status",
				},
				"security_level": map[string]any{
					"type":        "string",
					"enum":        []string{"unclassified", "confidential", "secret", "top_secret"},
					"description": "Filter by security classification level",
				},
				"document_type": map[string]any{
					"type":        "string",
					"enum":        []string{"land_use_request", "citizen_complaint", "business_license", "construction_permit", "tax_inquiry", "legal_petition", "general_inquiry"},
					"description": "Filter by document type",
				},
			},
		},
	}
}

// ── DocRoute Get Document Detail ──────────────────────────────────

// DocRouteGetDocExecutor implements the docroute_get_document tool.
type DocRouteGetDocExecutor struct {
	store *docroute.Store
}

func NewDocRouteGetDocExecutor(store *docroute.Store) *DocRouteGetDocExecutor {
	return &DocRouteGetDocExecutor{store: store}
}

type docRouteGetDocInput struct {
	DocumentID string `json:"document_id"`
}

func (e *DocRouteGetDocExecutor) Execute(ctx context.Context, tc ToolContext, input json.RawMessage) (json.RawMessage, error) {
	var in docRouteGetDocInput
	if err := json.Unmarshal(input, &in); err != nil {
		return nil, fmt.Errorf("invalid input: %w", err)
	}
	if in.DocumentID == "" {
		return nil, fmt.Errorf("document_id is required")
	}

	doc, err := e.store.GetDocument(ctx, in.DocumentID)
	if err != nil {
		return nil, fmt.Errorf("document not found: %w", err)
	}

	return json.Marshal(map[string]any{
		"id":                  doc.ID,
		"file_name":           doc.FileName,
		"file_type":           doc.FileType,
		"file_size":           doc.FileSize,
		"document_type":       doc.DocumentType,
		"security_level":      doc.SecurityLevel,
		"ai_confidence":       doc.AIConfidence,
		"ai_summary":          doc.AISummary,
		"assigned_department":  doc.AssignedDepartment,
		"extracted_text":      doc.ExtractedText,
		"status":              doc.Status,
		"processing_steps":    doc.ProcessingSteps,
		"error_message":       doc.ErrorMessage,
		"workflow_execution":  doc.WorkflowExec,
		"created_at":          doc.CreatedAt.Format("2006-01-02 15:04:05"),
		"completed_at":        doc.CompletedAt,
	})
}

func DocRouteGetDocDefinition() map[string]any {
	return map[string]any{
		"name":        "docroute_get_document",
		"description": "Get full details of a specific document processed by DocRoute AI, including extracted text, processing steps, workflow execution, and AI analysis. Use when the user asks about a specific document.",
		"input_schema": map[string]any{
			"type": "object",
			"properties": map[string]any{
				"document_id": map[string]any{
					"type":        "string",
					"description": "UUID of the document to retrieve",
				},
			},
			"required": []string{"document_id"},
		},
	}
}

// ── DocRoute Stats ────────────────────────────────────────────────

// DocRouteStatsExecutor implements the docroute_stats tool.
type DocRouteStatsExecutor struct {
	store *docroute.Store
}

func NewDocRouteStatsExecutor(store *docroute.Store) *DocRouteStatsExecutor {
	return &DocRouteStatsExecutor{store: store}
}

func (e *DocRouteStatsExecutor) Execute(ctx context.Context, tc ToolContext, input json.RawMessage) (json.RawMessage, error) {
	stats, err := e.store.GetDashboardStats(ctx, tc.WorkspaceID.String())
	if err != nil {
		return nil, fmt.Errorf("failed to get stats: %w", err)
	}

	return json.Marshal(map[string]any{
		"total_documents":   stats.TotalDocuments,
		"completed":         stats.CompletedCount,
		"failed":            stats.FailedCount,
		"processing":        stats.ProcessingCount,
		"avg_confidence":    fmt.Sprintf("%.1f%%", stats.AvgConfidence*100),
		"avg_processing_ms": stats.AvgProcessingMs,
		"by_type":           stats.ByType,
		"by_security":       stats.BySecurity,
		"by_department":     stats.ByDepartment,
		"by_status":         stats.ByStatus,
		"total_corrections": stats.TotalCorrections,
		"memorix_memories":  stats.MemorixMemories,
		"recent_activity":   stats.RecentActivity,
	})
}

func DocRouteStatsDefinition() map[string]any {
	return map[string]any{
		"name":        "docroute_stats",
		"description": "Get DocRoute AI dashboard statistics: total documents, processing status, classification breakdown by type/department/security, accuracy, recent activity. Use when the user asks about document stats, overview, performance, or dashboard data.",
		"input_schema": map[string]any{
			"type":       "object",
			"properties": map[string]any{},
		},
	}
}

// ── DocRoute Routing Rules ────────────────────────────────────────

// DocRouteRulesExecutor implements the docroute_routing_rules tool.
type DocRouteRulesExecutor struct {
	store *docroute.Store
}

func NewDocRouteRulesExecutor(store *docroute.Store) *DocRouteRulesExecutor {
	return &DocRouteRulesExecutor{store: store}
}

func (e *DocRouteRulesExecutor) Execute(ctx context.Context, tc ToolContext, input json.RawMessage) (json.RawMessage, error) {
	rules, err := e.store.GetAllRoutingRules(ctx)
	if err != nil {
		return nil, fmt.Errorf("failed to get routing rules: %w", err)
	}

	type ruleSummary struct {
		DocumentType     string `json:"document_type"`
		TargetDepartment string `json:"target_department"`
		SecurityLevel    string `json:"security_level"`
		Priority         int    `json:"priority"`
	}
	summaries := make([]ruleSummary, 0, len(rules))
	for _, r := range rules {
		summaries = append(summaries, ruleSummary{
			DocumentType:     r.DocumentType,
			TargetDepartment: r.TargetDepartment,
			SecurityLevel:    r.SecurityLevel,
			Priority:         r.Priority,
		})
	}

	return json.Marshal(map[string]any{
		"rules": summaries,
		"total": len(summaries),
	})
}

func DocRouteRulesDefinition() map[string]any {
	return map[string]any{
		"name":        "docroute_routing_rules",
		"description": "Get all document routing rules that map document types to departments. Shows which department handles each document type and the security requirements. Use when the user asks about routing, department assignments, or classification rules.",
		"input_schema": map[string]any{
			"type":       "object",
			"properties": map[string]any{},
		},
	}
}
