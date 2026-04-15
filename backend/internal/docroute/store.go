package docroute

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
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
	var wfJSON []byte
	if doc.WorkflowExec != nil {
		wfJSON, _ = json.Marshal(doc.WorkflowExec)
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
			completed_at = $11,
			workflow_execution = $12
		WHERE id = $1
	`, doc.ID, doc.DocumentType, doc.SecurityLevel, doc.AIConfidence,
		doc.AISummary, doc.AssignedDepartment, doc.ExtractedText,
		doc.Status, stepsJSON, doc.ErrorMessage, doc.CompletedAt, wfJSON)
	return err
}

// GetDocument retrieves a document processing record by ID.
func (s *Store) GetDocument(ctx context.Context, id string) (*DocumentProcessing, error) {
	doc := &DocumentProcessing{}
	var stepsJSON, wfJSON []byte
	err := s.pool.QueryRow(ctx, `
		SELECT id, workspace_id, file_name, file_path, file_type, file_size,
			COALESCE(document_type, ''), security_level, ai_confidence,
			COALESCE(ai_summary, ''), COALESCE(assigned_department, ''),
			COALESCE(extracted_text, ''), status, processing_steps,
			COALESCE(error_message, ''), created_at, updated_at, completed_at,
			workflow_execution
		FROM metadata.document_processing WHERE id = $1
	`, id).Scan(
		&doc.ID, &doc.WorkspaceID, &doc.FileName, &doc.FilePath, &doc.FileType, &doc.FileSize,
		&doc.DocumentType, &doc.SecurityLevel, &doc.AIConfidence,
		&doc.AISummary, &doc.AssignedDepartment,
		&doc.ExtractedText, &doc.Status, &stepsJSON,
		&doc.ErrorMessage, &doc.CreatedAt, &doc.UpdatedAt, &doc.CompletedAt,
		&wfJSON,
	)
	if err != nil {
		return nil, fmt.Errorf("get document %s: %w", id, err)
	}
	json.Unmarshal(stepsJSON, &doc.ProcessingSteps)
	if len(wfJSON) > 0 {
		var wf WorkflowExecution
		if json.Unmarshal(wfJSON, &wf) == nil {
			doc.WorkflowExec = &wf
		}
	}
	return doc, nil
}

// ListDocuments retrieves documents for a workspace, optionally filtered.
func (s *Store) ListDocuments(ctx context.Context, workspaceID, securityLevel, status string) ([]DocumentProcessing, error) {
	query := `
		SELECT id, workspace_id, file_name, file_path, file_type, file_size,
			COALESCE(document_type, ''), security_level, ai_confidence,
			COALESCE(ai_summary, ''), COALESCE(assigned_department, ''),
			COALESCE(extracted_text, ''), status, processing_steps,
			COALESCE(error_message, ''), created_at, updated_at, completed_at,
			workflow_execution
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
		var stepsJSON, wfJSON []byte
		if err := rows.Scan(
			&doc.ID, &doc.WorkspaceID, &doc.FileName, &doc.FilePath, &doc.FileType, &doc.FileSize,
			&doc.DocumentType, &doc.SecurityLevel, &doc.AIConfidence,
			&doc.AISummary, &doc.AssignedDepartment,
			&doc.ExtractedText, &doc.Status, &stepsJSON,
			&doc.ErrorMessage, &doc.CreatedAt, &doc.UpdatedAt, &doc.CompletedAt,
			&wfJSON,
		); err != nil {
			return nil, err
		}
		json.Unmarshal(stepsJSON, &doc.ProcessingSteps)
		if len(wfJSON) > 0 {
			var wf WorkflowExecution
			if json.Unmarshal(wfJSON, &wf) == nil {
				doc.WorkflowExec = &wf
			}
		}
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

// ListStuckDocuments returns documents stuck in "processing" status (for recovery).
func (s *Store) ListStuckDocuments(ctx context.Context) ([]DocumentProcessing, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id, workspace_id, file_name, file_path, file_type, file_size,
			COALESCE(document_type, ''), security_level, ai_confidence,
			COALESCE(ai_summary, ''), COALESCE(assigned_department, ''),
			COALESCE(extracted_text, ''), status, processing_steps,
			COALESCE(error_message, ''), created_at, updated_at, completed_at,
			workflow_execution
		FROM metadata.document_processing
		WHERE status = 'processing'
		ORDER BY created_at ASC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var docs []DocumentProcessing
	for rows.Next() {
		var doc DocumentProcessing
		var stepsJSON, wfJSON []byte
		if err := rows.Scan(
			&doc.ID, &doc.WorkspaceID, &doc.FileName, &doc.FilePath, &doc.FileType, &doc.FileSize,
			&doc.DocumentType, &doc.SecurityLevel, &doc.AIConfidence,
			&doc.AISummary, &doc.AssignedDepartment,
			&doc.ExtractedText, &doc.Status, &stepsJSON,
			&doc.ErrorMessage, &doc.CreatedAt, &doc.UpdatedAt, &doc.CompletedAt,
			&wfJSON,
		); err != nil {
			return nil, err
		}
		if len(stepsJSON) > 0 {
			json.Unmarshal(stepsJSON, &doc.ProcessingSteps)
		}
		if len(wfJSON) > 0 {
			var wf WorkflowExecution
			if json.Unmarshal(wfJSON, &wf) == nil {
				doc.WorkflowExec = &wf
			}
		}
		docs = append(docs, doc)
	}
	return docs, nil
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

// GetDashboardStats returns aggregate statistics for the dashboard.
func (s *Store) GetDashboardStats(ctx context.Context, workspaceID string) (*DashboardStats, error) {
	stats := &DashboardStats{
		ByType:       make(map[string]int),
		BySecurity:   make(map[string]int),
		ByDepartment: make(map[string]int),
		ByStatus:     make(map[string]int),
	}

	// Aggregate counts
	rows, err := s.pool.Query(ctx, `
		SELECT
			COALESCE(document_type, 'unknown'),
			COALESCE(security_level, 'unclassified'),
			COALESCE(assigned_department, 'Unassigned'),
			status,
			ai_confidence,
			created_at, completed_at
		FROM metadata.document_processing
		WHERE workspace_id = $1
	`, workspaceID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var totalConfidence float64
	var confCount int
	var totalProcessingMs int64
	var processedCount int

	for rows.Next() {
		var docType, secLevel, dept, status string
		var confidence float32
		var createdAt time.Time
		var completedAt *time.Time

		if err := rows.Scan(&docType, &secLevel, &dept, &status, &confidence, &createdAt, &completedAt); err != nil {
			continue
		}

		stats.TotalDocuments++
		stats.ByType[docType]++
		stats.BySecurity[secLevel]++
		stats.ByDepartment[dept]++
		stats.ByStatus[status]++

		if confidence > 0 {
			totalConfidence += float64(confidence)
			confCount++
		}

		switch status {
		case "completed":
			stats.CompletedCount++
			if completedAt != nil {
				ms := completedAt.Sub(createdAt).Milliseconds()
				totalProcessingMs += ms
				processedCount++
			}
		case "failed":
			stats.FailedCount++
		case "processing", "pending":
			stats.ProcessingCount++
		}
	}

	if confCount > 0 {
		stats.AvgConfidence = totalConfidence / float64(confCount)
	}
	if processedCount > 0 {
		stats.AvgProcessingMs = totalProcessingMs / int64(processedCount)
	}

	// Recent activity (last 10 documents)
	actRows, err := s.pool.Query(ctx, `
		SELECT id, COALESCE(document_type, ''), status, file_name, created_at
		FROM metadata.document_processing
		WHERE workspace_id = $1
		ORDER BY created_at DESC LIMIT 10
	`, workspaceID)
	if err == nil {
		defer actRows.Close()
		for actRows.Next() {
			var id, docType, status, fileName string
			var created time.Time
			if err := actRows.Scan(&id, &docType, &status, &fileName, &created); err != nil {
				continue
			}
			action := "uploaded"
			if status == "completed" {
				action = "processed"
			} else if status == "failed" {
				action = "failed"
			}
			stats.RecentActivity = append(stats.RecentActivity, ActivityEntry{
				Time:       created.Format(time.RFC3339),
				Action:     action,
				DocumentID: id,
				Details:    fmt.Sprintf("%s → %s", fileName, docType),
			})
		}
	}

	return stats, nil
}

// GetWorkflowDefinitions returns all workflow definitions for a workspace.
func (s *Store) GetWorkflowDefinitions(ctx context.Context, workspaceID string) ([]map[string]any, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id, name, description, status, trigger_type, definition
		FROM metadata.workflow_definition
		WHERE workspace_id = $1 AND status = 'active'
		ORDER BY name
	`, workspaceID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var defs []map[string]any
	for rows.Next() {
		var id, name, desc, status, triggerType string
		var definition []byte
		if err := rows.Scan(&id, &name, &desc, &status, &triggerType, &definition); err != nil {
			continue
		}
		var defJSON map[string]any
		json.Unmarshal(definition, &defJSON)
		defs = append(defs, map[string]any{
			"id":           id,
			"name":         name,
			"description":  desc,
			"status":       status,
			"trigger_type": triggerType,
			"definition":   defJSON,
		})
	}
	return defs, nil
}

// FindMatchingWorkflow finds the workflow definition that matches a document type.
func (s *Store) FindMatchingWorkflow(ctx context.Context, workspaceID, documentType string) (map[string]any, error) {
	var id, name, desc, triggerType string
	var definition []byte
	err := s.pool.QueryRow(ctx, `
		SELECT id, name, description, trigger_type, definition
		FROM metadata.workflow_definition
		WHERE workspace_id = $1
		  AND status = 'active'
		  AND (trigger_config->>'documentType' = $2 OR trigger_config->>'documentType' IS NULL)
		ORDER BY
		  CASE WHEN trigger_config->>'documentType' = $2 THEN 0 ELSE 1 END
		LIMIT 1
	`, workspaceID, documentType).Scan(&id, &name, &desc, &triggerType, &definition)
	if err != nil {
		return nil, err
	}
	var defJSON map[string]any
	json.Unmarshal(definition, &defJSON)
	return map[string]any{
		"id":           id,
		"name":         name,
		"description":  desc,
		"trigger_type": triggerType,
		"definition":   defJSON,
	}, nil
}

// NowISO returns current time in ISO format.
func NowISO() string {
	return time.Now().UTC().Format(time.RFC3339)
}

// Pool exposes the underlying pgxpool for direct queries (e.g. task creation).
func (s *Store) Pool() *pgxpool.Pool {
	return s.pool
}

// CreateHumanTask inserts a workflow_human_task + task_assignment so the task
// appears in the officer's unified inbox at /tasks.
func (s *Store) CreateHumanTask(ctx context.Context, wsID, docID, nodeID, nodeLabel, docType, fileName string) (string, error) {
	taskUUID := uuid.New()

	title := fmt.Sprintf("Xét duyệt: %s", nodeLabel)
	description := fmt.Sprintf("Tài liệu %s (%s) cần được xét duyệt tại bước \"%s\"", fileName, docType, nodeLabel)

	wsUUID, _ := uuid.Parse(wsID)
	docUUID, _ := uuid.Parse(docID)

	// Find the admin/owner user to assign the task to.
	// The myTasks resolver matches assignee_id against the JWT sub (core.user.id).
	wsSchemaName := fmt.Sprintf("workspace_%s", strings.ReplaceAll(wsID, "-", "")[:16])
	var assigneeUserID uuid.UUID
	err := s.pool.QueryRow(ctx, fmt.Sprintf(`
		SELECT u.id FROM core.user u
		JOIN %s.member m ON m.email = u.email
		WHERE m.role IN ('owner','admin')
		ORDER BY m.created_at ASC LIMIT 1
	`, wsSchemaName)).Scan(&assigneeUserID)
	if err != nil {
		// Fallback: use workspace ID (won't match any user, but task still exists)
		assigneeUserID = wsUUID
	}

	// Insert workflow_human_task
	_, err = s.pool.Exec(ctx, `
		INSERT INTO metadata.workflow_human_task
			(id, workspace_id, node_id, task_type, title, description, assignee_id, record_id, object_name, status)
		VALUES ($1, $2, $3, 'approval', $4, $5, $6, $7, 'document_processing', 'pending')
	`, taskUUID, wsUUID, nodeID, title, description, assigneeUserID, docUUID)
	if err != nil {
		return taskUUID.String(), fmt.Errorf("create workflow_human_task: %w", err)
	}

	// Insert task_assignment for unified inbox
	_, err = s.pool.Exec(ctx, `
		INSERT INTO metadata.task_assignment
			(workspace_id, assignee_id, source_type, source_id, title, description,
			 record_id, object_name, module_name, priority, status)
		VALUES ($1, $2, 'workflow_human_task', $3, $4, $5,
			$6, 'document_processing', 'docroute', 'normal', 'pending')
	`, wsUUID, assigneeUserID, taskUUID, title, description, docUUID)
	if err != nil {
		return taskUUID.String(), fmt.Errorf("create task_assignment: %w", err)
	}

	return taskUUID.String(), nil
}

// CompleteHumanTask updates workflow_human_task and task_assignment when an officer acts.
func (s *Store) CompleteHumanTask(ctx context.Context, wsID, docID, nodeID, action, note string) error {
	wsUUID, _ := uuid.Parse(wsID)
	docUUID, _ := uuid.Parse(docID)

	status := "approved"
	if action == "reject" {
		status = "rejected"
	}

	decisionJSON := fmt.Sprintf(`{"action":"%s","comment":"%s","timestamp":"%s"}`,
		action, note, time.Now().UTC().Format(time.RFC3339))

	// Find and update workflow_human_task by record_id + node_id
	var taskUUID uuid.UUID
	err := s.pool.QueryRow(ctx, `
		UPDATE metadata.workflow_human_task
		SET status = $3, decision = $4::jsonb, completed_at = now()
		WHERE workspace_id = $1 AND record_id = $2 AND node_id = $5 AND status = 'pending'
		RETURNING id
	`, wsUUID, docUUID, status, decisionJSON, nodeID).Scan(&taskUUID)
	if err != nil {
		return fmt.Errorf("complete workflow_human_task: %w", err)
	}

	// Update task_assignment
	_, err = s.pool.Exec(ctx, `
		UPDATE metadata.task_assignment
		SET status = 'completed', completed_at = now()
		WHERE source_id = $1 AND workspace_id = $2
	`, taskUUID, wsUUID)
	if err != nil {
		return fmt.Errorf("complete task_assignment: %w", err)
	}

	return nil
}
