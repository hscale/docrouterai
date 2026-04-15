package docroute

import "time"

// Document statuses:
//   - pending: just uploaded, not yet processed
//   - processing: AI pipeline is running
//   - waiting_review: paused at a human node, waiting for officer action
//   - approved: officer approved, workflow continuing or completed
//   - rejected: officer rejected
//   - escalated: officer escalated to higher authority
//   - completed: workflow finished successfully
//   - failed: pipeline error

// DocumentProcessing represents a document in the AI processing pipeline.
type DocumentProcessing struct {
	ID                 string           `json:"id"`
	WorkspaceID        string           `json:"workspace_id"`
	FileName           string           `json:"file_name"`
	FilePath           string           `json:"file_path"`
	FileType           string           `json:"file_type"`
	FileSize           int64            `json:"file_size"`
	DocumentType       string           `json:"document_type,omitempty"`
	SecurityLevel      string           `json:"security_level"`
	AIConfidence       float32          `json:"ai_confidence"`
	AISummary          string           `json:"ai_summary,omitempty"`
	AssignedDepartment string           `json:"assigned_department,omitempty"`
	ExtractedText      string           `json:"extracted_text,omitempty"`
	Status             string           `json:"status"`
	ProcessingSteps    []ProcessingStep `json:"processing_steps"`
	ErrorMessage       string            `json:"error_message,omitempty"`
	WorkflowExec       *WorkflowExecution `json:"workflow_execution,omitempty"`
	// Workflow action fields — set when an officer acts on the document
	CurrentNodeID      string           `json:"current_node_id,omitempty"`
	ActionType         string           `json:"action_type,omitempty"`   // approve, reject, escalate
	ActionBy           string           `json:"action_by,omitempty"`
	ActionAt           *time.Time       `json:"action_at,omitempty"`
	ActionNote         string           `json:"action_note,omitempty"`
	CreatedAt          time.Time         `json:"created_at"`
	UpdatedAt          time.Time         `json:"updated_at"`
	CompletedAt        *time.Time        `json:"completed_at,omitempty"`
}

// ProcessingStep records a single step in the AI pipeline.
type ProcessingStep struct {
	Name      string `json:"name"`      // ocr, classify, route, summarize
	Status    string `json:"status"`    // pending, processing, completed, failed, skipped
	StartedAt string `json:"started_at,omitempty"`
	EndedAt   string `json:"ended_at,omitempty"`
	Duration  string `json:"duration,omitempty"`
	Result    string `json:"result,omitempty"`
	Error     string `json:"error,omitempty"`
}

// ClassificationResult is the JSON structure returned by Qwen classification.
type ClassificationResult struct {
	Type          string  `json:"type"`
	SecurityLevel string  `json:"security_level"`
	Confidence    float64 `json:"confidence"`
}

// RoutingRule maps a document type to a target department.
type RoutingRule struct {
	ID               string `json:"id"`
	DocumentType     string `json:"document_type"`
	TargetDepartment string `json:"target_department"`
	SecurityLevel    string `json:"security_level"`
	Priority         int    `json:"priority"`
}

// --- Stats & Analytics ---

// DashboardStats holds aggregate metrics for the stats dashboard.
type DashboardStats struct {
	TotalDocuments    int              `json:"total_documents"`
	CompletedCount    int              `json:"completed_count"`
	FailedCount       int              `json:"failed_count"`
	ProcessingCount   int              `json:"processing_count"`
	AvgProcessingMs   int64            `json:"avg_processing_ms"`
	TotalCorrections  int              `json:"total_corrections"`
	MemorixMemories   int              `json:"memorix_memories"`
	ByType            map[string]int   `json:"by_type"`
	BySecurity        map[string]int   `json:"by_security"`
	ByDepartment      map[string]int   `json:"by_department"`
	ByStatus          map[string]int   `json:"by_status"`
	AvgConfidence     float64          `json:"avg_confidence"`
	RecentActivity    []ActivityEntry  `json:"recent_activity"`
}

// ActivityEntry represents a recent event in the system.
type ActivityEntry struct {
	Time       string `json:"time"`
	Action     string `json:"action"`
	DocumentID string `json:"document_id,omitempty"`
	Details    string `json:"details"`
}

// --- Memorix Knowledge Graph ---

// MemorixGraphNode represents a node in the knowledge graph.
type MemorixGraphNode struct {
	ID       string `json:"id"`
	Label    string `json:"label"`
	Type     string `json:"type"` // document, department, correction, doc_type
	Color    string `json:"color,omitempty"`
	Size     int    `json:"size,omitempty"`
	Metadata map[string]any `json:"metadata,omitempty"`
}

// MemorixGraphEdge represents an edge in the knowledge graph.
type MemorixGraphEdge struct {
	Source string `json:"source"`
	Target string `json:"target"`
	Label  string `json:"label"`
	Weight float32 `json:"weight,omitempty"`
}

// MemorixGraph is the full knowledge graph data.
type MemorixGraph struct {
	Nodes []MemorixGraphNode `json:"nodes"`
	Edges []MemorixGraphEdge `json:"edges"`
	Stats MemorixGraphStats  `json:"stats"`
}

// MemorixGraphStats holds summary stats for the graph.
type MemorixGraphStats struct {
	TotalMemories   int `json:"total_memories"`
	TotalCorrections int `json:"total_corrections"`
	TotalDocuments   int `json:"total_documents"`
	Clusters         int `json:"clusters"`
}

// --- Workflow Tracking ---

// WorkflowExecution tracks which workflow fired for a document.
type WorkflowExecution struct {
	WorkflowID   string         `json:"workflow_id,omitempty"`
	WorkflowName string         `json:"workflow_name,omitempty"`
	Nodes        []WorkflowNode `json:"nodes,omitempty"`
	Edges        []WorkflowEdge `json:"edges,omitempty"`
	CurrentNode  string         `json:"current_node,omitempty"`
	Status       string         `json:"status,omitempty"` // running, completed, failed
	// Action tracking (stored in JSON, no DDL needed)
	ActionHistory []WorkflowAction `json:"action_history,omitempty"`
}

// WorkflowAction records an officer's action on a workflow node.
type WorkflowAction struct {
	NodeID    string    `json:"node_id"`
	Action    string    `json:"action"`     // approve, reject, escalate
	Note      string    `json:"note,omitempty"`
	Timestamp time.Time `json:"timestamp"`
}

// WorkflowNode is a single node in the workflow execution graph.
type WorkflowNode struct {
	ID             string   `json:"id"`
	Type           string   `json:"type"`
	Label          string   `json:"label"`
	Status         string   `json:"status"` // pending, running, completed, failed, skipped, waiting
	Duration       string   `json:"duration,omitempty"`
	ActionRequired bool     `json:"action_required,omitempty"` // true for human nodes needing officer action
	ActionOptions  []string `json:"action_options,omitempty"`  // e.g. ["approve","reject","escalate"]
	Position       struct {
		X float64 `json:"x"`
		Y float64 `json:"y"`
	} `json:"position"`
}

// WorkflowEdge connects two workflow nodes.
type WorkflowEdge struct {
	ID     string `json:"id"`
	Source string `json:"source"`
	Target string `json:"target"`
	Label  string `json:"label,omitempty"` // edge label for condition branches
}

// ActionRequest is the payload for officer actions on a document.
type ActionRequest struct {
	Action string `json:"action"` // approve, reject, escalate
	Note   string `json:"note,omitempty"`
	NodeID string `json:"node_id,omitempty"` // which workflow node the action targets
}
