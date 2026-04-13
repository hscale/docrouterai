package docroute

import "time"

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
	ErrorMessage       string           `json:"error_message,omitempty"`
	CreatedAt          time.Time        `json:"created_at"`
	UpdatedAt          time.Time        `json:"updated_at"`
	CompletedAt        *time.Time       `json:"completed_at,omitempty"`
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
