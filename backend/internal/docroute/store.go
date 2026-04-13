package docroute

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// Store handles persistence for document processing records and routing rules.
type Store struct {
	pool *pgxpool.Pool
}

// NewStore creates a new document processing store.
func NewStore(pool *pgxpool.Pool) *Store {
	return &Store{pool: pool}
}

// CreateDocument inserts a new document processing record.
func (s *Store) CreateDocument(ctx context.Context, doc *DocumentProcessing) error {
	stepsJSON, err := json.Marshal(doc.ProcessingSteps)
	if err != nil {
		stepsJSON = []byte("[]")
	}
	return s.pool.QueryRow(ctx, `
		INSERT INTO metadata.document_processing
			(workspace_id, file_name, file_path, file_type, file_size, status, processing_steps)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		RETURNING id, created_at, updated_at
	`, doc.WorkspaceID, doc.FileName, doc.FilePath, doc.FileType, doc.FileSize, doc.Status, stepsJSON,
	).Scan(&doc.ID, &doc.CreatedAt, &doc.UpdatedAt)
}

// UpdateDocument updates a document processing record with AI results.
func (s *Store) UpdateDocument(ctx context.Context, doc *DocumentProcessing) error {
	stepsJSON, err := json.Marshal(doc.ProcessingSteps)
	if err != nil {
		stepsJSON = []byte("[]")
	}
	_, err = s.pool.Exec(ctx, `
		UPDATE metadata.document_processing SET
			document_type = $2,
			security_level = $3,
			ai_confidence = $4,
			ai_summary = $5,
			assigned_department = $6,
			extracted_text = $7,
			status = $8,
			processing_steps = $9,
			error_message = $10,
			updated_at = now(),
			completed_at = $11
		WHERE id = $1
	`, doc.ID, doc.DocumentType, doc.SecurityLevel, doc.AIConfidence,
		doc.AISummary, doc.AssignedDepartment, doc.ExtractedText,
		doc.Status, stepsJSON, doc.ErrorMessage, doc.CompletedAt)
	return err
}

// GetDocument retrieves a document processing record by ID.
func (s *Store) GetDocument(ctx context.Context, id string) (*DocumentProcessing, error) {
	doc := &DocumentProcessing{}
	var stepsJSON []byte
	err := s.pool.QueryRow(ctx, `
		SELECT id, workspace_id, file_name, file_path, file_type, file_size,
			COALESCE(document_type, ''), security_level, ai_confidence,
			COALESCE(ai_summary, ''), COALESCE(assigned_department, ''),
			COALESCE(extracted_text, ''), status, processing_steps,
			COALESCE(error_message, ''), created_at, updated_at, completed_at
		FROM metadata.document_processing WHERE id = $1
	`, id).Scan(
		&doc.ID, &doc.WorkspaceID, &doc.FileName, &doc.FilePath, &doc.FileType, &doc.FileSize,
		&doc.DocumentType, &doc.SecurityLevel, &doc.AIConfidence,
		&doc.AISummary, &doc.AssignedDepartment,
		&doc.ExtractedText, &doc.Status, &stepsJSON,
		&doc.ErrorMessage, &doc.CreatedAt, &doc.UpdatedAt, &doc.CompletedAt,
	)
	if err != nil {
		return nil, fmt.Errorf("get document %s: %w", id, err)
	}
	json.Unmarshal(stepsJSON, &doc.ProcessingSteps)
	return doc, nil
}

// ListDocuments retrieves documents for a workspace, optionally filtered.
func (s *Store) ListDocuments(ctx context.Context, workspaceID, securityLevel, status string) ([]DocumentProcessing, error) {
	query := `
		SELECT id, workspace_id, file_name, file_path, file_type, file_size,
			COALESCE(document_type, ''), security_level, ai_confidence,
			COALESCE(ai_summary, ''), COALESCE(assigned_department, ''),
			COALESCE(extracted_text, ''), status, processing_steps,
			COALESCE(error_message, ''), created_at, updated_at, completed_at
		FROM metadata.document_processing
		WHERE workspace_id = $1
	`
	args := []any{workspaceID}
	argIdx := 2

	if securityLevel != "" {
		query += fmt.Sprintf(" AND security_level = $%d", argIdx)
		args = append(args, securityLevel)
		argIdx++
	}
	if status != "" {
		query += fmt.Sprintf(" AND status = $%d", argIdx)
		args = append(args, status)
	}
	query += " ORDER BY created_at DESC LIMIT 100"

	rows, err := s.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var docs []DocumentProcessing
	for rows.Next() {
		var doc DocumentProcessing
		var stepsJSON []byte
		if err := rows.Scan(
			&doc.ID, &doc.WorkspaceID, &doc.FileName, &doc.FilePath, &doc.FileType, &doc.FileSize,
			&doc.DocumentType, &doc.SecurityLevel, &doc.AIConfidence,
			&doc.AISummary, &doc.AssignedDepartment,
			&doc.ExtractedText, &doc.Status, &stepsJSON,
			&doc.ErrorMessage, &doc.CreatedAt, &doc.UpdatedAt, &doc.CompletedAt,
		); err != nil {
			return nil, err
		}
		json.Unmarshal(stepsJSON, &doc.ProcessingSteps)
		docs = append(docs, doc)
	}
	return docs, nil
}

// GetRoutingRule finds the highest-priority routing rule for a document type.
func (s *Store) GetRoutingRule(ctx context.Context, documentType string) (*RoutingRule, error) {
	rule := &RoutingRule{}
	err := s.pool.QueryRow(ctx, `
		SELECT id, document_type, target_department, security_level, priority
		FROM metadata.routing_rules
		WHERE document_type = $1
		ORDER BY priority DESC
		LIMIT 1
	`, documentType).Scan(&rule.ID, &rule.DocumentType, &rule.TargetDepartment, &rule.SecurityLevel, &rule.Priority)
	if err != nil {
		return nil, fmt.Errorf("no routing rule for %s: %w", documentType, err)
	}
	return rule, nil
}

// GetAllRoutingRules returns all routing rules.
func (s *Store) GetAllRoutingRules(ctx context.Context) ([]RoutingRule, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id, document_type, target_department, security_level, priority
		FROM metadata.routing_rules ORDER BY document_type, priority DESC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var rules []RoutingRule
	for rows.Next() {
		var r RoutingRule
		if err := rows.Scan(&r.ID, &r.DocumentType, &r.TargetDepartment, &r.SecurityLevel, &r.Priority); err != nil {
			return nil, err
		}
		rules = append(rules, r)
	}
	return rules, nil
}

// MaxSecurityLevelForRole returns the security levels visible to a given role.
func MaxSecurityLevelForRole(role string) []string {
	switch role {
	case "admin":
		return []string{"unclassified", "confidential", "secret", "top_secret"}
	case "editor":
		return []string{"unclassified", "confidential", "secret"}
	case "member":
		return []string{"unclassified", "confidential"}
	default:
		return []string{"unclassified"}
	}
}

// NowISO returns current time in ISO format.
func NowISO() string {
	return time.Now().UTC().Format(time.RFC3339)
}
