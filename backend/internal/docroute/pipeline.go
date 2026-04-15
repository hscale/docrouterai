package docroute

import (
	"context"
	"encoding/base64"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strings"
	"time"

	"bpms/internal/dashscope"
	"bpms/internal/memorix"
)

// Pipeline orchestrates the AI document processing steps.
type Pipeline struct {
	client  *dashscope.Client
	store   *Store
	memorix *memorix.Client // nil = Memorix disabled
}

// NewPipeline creates a new document processing pipeline.
func NewPipeline(client *dashscope.Client, store *Store) *Pipeline {
	return &Pipeline{client: client, store: store}
}

// SetMemorix enables institutional memory integration.
func (p *Pipeline) SetMemorix(m *memorix.Client) {
	p.memorix = m
}

// Process runs the workflow-driven pipeline on a document.
// Unlike a linear pipeline, this:
//   - Selects a workflow template based on document type (after classification)
//   - Executes AI nodes automatically
//   - PAUSES at human nodes (sets status=waiting_review)
//   - Evaluates condition nodes for branching
//   - Can be resumed via ResumeAfterAction() when an officer acts
func (p *Pipeline) Process(ctx context.Context, doc *DocumentProcessing) error {
	doc.Status = "processing"
	doc.ProcessingSteps = []ProcessingStep{
		{Name: "ocr", Status: "pending"},
		{Name: "classify", Status: "pending"},
		{Name: "route", Status: "pending"},
		{Name: "summarize", Status: "pending"},
	}

	// Start with a generic workflow; it will be replaced after classification
	tmpl := defaultWorkflow()
	doc.WorkflowExec = buildWorkflowExecution(tmpl)
	p.store.UpdateDocument(ctx, doc)

	// Step 1: OCR (always first)
	p.setNodeStatus(doc, "ocr", "running")
	p.store.UpdateDocument(ctx, doc)
	text, err := p.stepOCR(ctx, doc)
	if err != nil {
		p.setNodeStatus(doc, "ocr", "failed")
		return p.failPipeline(ctx, doc, 0, "OCR failed", err)
	}
	doc.ExtractedText = text
	p.completeStep(doc, 0, fmt.Sprintf("Extracted %d characters", len(text)))
	p.setNodeStatus(doc, "ocr", "completed")

	// Step 2: Classification (always second)
	p.setNodeStatus(doc, "classify", "running")
	p.store.UpdateDocument(ctx, doc)
	classification, err := p.stepClassify(ctx, doc)
	if err != nil {
		p.setNodeStatus(doc, "classify", "failed")
		return p.failPipeline(ctx, doc, 1, "Classification failed", err)
	}
	doc.DocumentType = classification.Type
	doc.SecurityLevel = classification.SecurityLevel
	doc.AIConfidence = float32(classification.Confidence)
	p.completeStep(doc, 1, fmt.Sprintf("Type: %s, Security: %s, Confidence: %.0f%%",
		classification.Type, classification.SecurityLevel, classification.Confidence*100))
	p.setNodeStatus(doc, "classify", "completed")

	// NOW select the real workflow template based on document type
	tmpl = getWorkflowTemplate(doc.DocumentType)
	doc.WorkflowExec = buildWorkflowExecution(tmpl)
	// Mark trigger, OCR, and classify as already completed
	p.setNodeStatus(doc, "trigger", "completed")
	p.setNodeStatus(doc, "ocr", "completed")
	p.setNodeStatus(doc, "classify", "completed")
	p.store.UpdateDocument(ctx, doc)

	// Continue executing from the node after classify
	return p.executeFromNode(ctx, doc, tmpl, "classify")
}

// executeFromNode continues workflow execution from after the given node.
// It walks outgoing edges and executes subsequent nodes, handling:
//   - AI action nodes (auto-execute)
//   - Human nodes (pause and wait)
//   - Condition nodes (evaluate and branch)
//   - Parallel gateways (execute all branches)
//   - Done/notify nodes (mark complete)
func (p *Pipeline) executeFromNode(ctx context.Context, doc *DocumentProcessing, tmpl *WorkflowTemplate, fromNodeID string) error {
	outEdges := tmpl.outgoingEdges(fromNodeID)
	if len(outEdges) == 0 {
		return p.completeWorkflow(ctx, doc)
	}

	nodeIndex := tmpl.nodesByID()

	for _, edge := range outEdges {
		targetIdx, ok := nodeIndex[edge.Target]
		if !ok {
			continue
		}
		targetNode := &tmpl.Nodes[targetIdx]

		if err := p.executeNode(ctx, doc, tmpl, targetNode); err != nil {
			return err
		}
	}

	return nil
}

// executeNode runs a single workflow node and then continues to its successors.
func (p *Pipeline) executeNode(ctx context.Context, doc *DocumentProcessing, tmpl *WorkflowTemplate, node *WorkflowNode) error {
	// Skip already-processed nodes
	existingNode := p.findNode(doc, node.ID)
	if existingNode != nil && (existingNode.Status == "completed" || existingNode.Status == "skipped") {
		return nil
	}

	switch {
	case node.Type == "condition":
		return p.executeConditionNode(ctx, doc, tmpl, node)

	case node.Type == "parallel_gateway":
		return p.executeParallelGateway(ctx, doc, tmpl, node)

	case strings.HasPrefix(node.Type, "human."):
		return p.executeHumanNode(ctx, doc, tmpl, node)

	case node.Type == "docroute.ocrExtract":
		// Already done in Process()
		p.setNodeStatus(doc, node.ID, "completed")
		p.store.UpdateDocument(ctx, doc)
		return p.executeFromNode(ctx, doc, tmpl, node.ID)

	case node.Type == "docroute.classify":
		// Already done in Process()
		p.setNodeStatus(doc, node.ID, "completed")
		p.store.UpdateDocument(ctx, doc)
		return p.executeFromNode(ctx, doc, tmpl, node.ID)

	case node.Type == "docroute.autoRoute":
		return p.executeRouteNode(ctx, doc, tmpl, node)

	case node.Type == "docroute.summarize":
		return p.executeSummarizeNode(ctx, doc, tmpl, node)

	case node.Type == "docroute.memorixStore":
		return p.executeMemorixNode(ctx, doc, tmpl, node)

	case node.Type == "notify":
		p.setNodeStatus(doc, node.ID, "completed")
		p.store.UpdateDocument(ctx, doc)
		return p.executeFromNode(ctx, doc, tmpl, node.ID)

	case node.Type == "done":
		p.setNodeStatus(doc, node.ID, "completed")
		return p.completeWorkflow(ctx, doc)

	default:
		// Unknown node type — skip
		p.setNodeStatus(doc, node.ID, "skipped")
		p.store.UpdateDocument(ctx, doc)
		return p.executeFromNode(ctx, doc, tmpl, node.ID)
	}
}

// executeConditionNode evaluates a condition and follows the correct branch.
func (p *Pipeline) executeConditionNode(ctx context.Context, doc *DocumentProcessing, tmpl *WorkflowTemplate, node *WorkflowNode) error {
	outEdges := tmpl.outgoingEdges(node.ID)
	nodeIndex := tmpl.nodesByID()

	// Evaluate the condition based on the node ID
	taken := p.evaluateCondition(doc, node.ID)

	p.setNodeStatus(doc, node.ID, "completed")
	p.store.UpdateDocument(ctx, doc)

	// Follow the taken branch, skip the other
	for _, edge := range outEdges {
		isTakenBranch := false
		if taken && (edge.Label == "Duyệt" || edge.Label == "Có (>80%)" || edge.Label == "") {
			isTakenBranch = true
		}
		if !taken && (edge.Label == "Từ chối" || edge.Label == "Không (<=80%)" || edge.Label == "") {
			isTakenBranch = true
		}
		// If only one edge, always follow
		if len(outEdges) == 1 {
			isTakenBranch = true
		}

		targetIdx, ok := nodeIndex[edge.Target]
		if !ok {
			continue
		}

		if isTakenBranch {
			if err := p.executeNode(ctx, doc, tmpl, &tmpl.Nodes[targetIdx]); err != nil {
				return err
			}
		} else {
			// Skip this branch and all descendants
			p.skipBranch(doc, tmpl, edge.Target)
			p.store.UpdateDocument(ctx, doc)
		}
	}
	return nil
}

// executeParallelGateway handles parallel fork/join nodes.
// For construction_permit: forks to 3 parallel human reviews, then joins.
func (p *Pipeline) executeParallelGateway(ctx context.Context, doc *DocumentProcessing, tmpl *WorkflowTemplate, node *WorkflowNode) error {
	p.setNodeStatus(doc, node.ID, "completed")
	p.store.UpdateDocument(ctx, doc)

	outEdges := tmpl.outgoingEdges(node.ID)
	if len(outEdges) == 0 {
		return p.completeWorkflow(ctx, doc)
	}

	nodeIndex := tmpl.nodesByID()

	// Check if this is a JOIN (all incoming edges must be from completed nodes)
	inEdges := tmpl.incomingEdges(node.ID)
	if len(inEdges) > 1 {
		// This is a JOIN — check if all incoming sources are completed
		for _, inEdge := range inEdges {
			srcNode := p.findNode(doc, inEdge.Source)
			if srcNode == nil || (srcNode.Status != "completed" && srcNode.Status != "skipped") {
				// Not all inputs ready — this join will be triggered when the last branch completes
				return nil
			}
		}
		// All inputs ready, continue to next nodes
		for _, edge := range outEdges {
			targetIdx, ok := nodeIndex[edge.Target]
			if !ok {
				continue
			}
			if err := p.executeNode(ctx, doc, tmpl, &tmpl.Nodes[targetIdx]); err != nil {
				return err
			}
		}
		return nil
	}

	// This is a FORK — set all branch targets to appropriate status
	// For human nodes in parallel, they all become "waiting" simultaneously
	allHuman := true
	for _, edge := range outEdges {
		targetIdx, ok := nodeIndex[edge.Target]
		if !ok {
			continue
		}
		target := &tmpl.Nodes[targetIdx]
		if !strings.HasPrefix(target.Type, "human.") {
			allHuman = false
		}
	}

	if allHuman {
		// Parallel human reviews — set all to waiting simultaneously
		for _, edge := range outEdges {
			p.setNodeStatusWithAction(doc, edge.Target, "waiting", true)
		}
		doc.Status = "waiting_review"
		doc.CurrentNodeID = node.ID // track the parallel gateway as current

		if err := p.store.UpdateDocument(ctx, doc); err != nil {
			log.Printf("DocRoute: ERROR persisting parallel waiting_review for %s: %v", doc.ID, err)
			return fmt.Errorf("persist parallel waiting_review: %w", err)
		}

		// Create inbox tasks for each parallel reviewer
		for _, edge := range outEdges {
			targetIdx, ok := nodeIndex[edge.Target]
			if !ok {
				continue
			}
			target := &tmpl.Nodes[targetIdx]
			if _, err := p.store.CreateHumanTask(ctx, doc.WorkspaceID, doc.ID, target.ID, target.Label, doc.DocumentType, doc.FileName); err != nil {
				log.Printf("DocRoute: WARNING failed to create inbox task for %s/%s: %v", doc.ID, target.ID, err)
			}
		}

		log.Printf("DocRoute: parallel human reviews started for %s — %d reviewers — status=%s", doc.ID, len(outEdges), doc.Status)
		return nil // paused, waiting for all parallel reviews
	}

	// Non-human parallel — execute all branches
	for _, edge := range outEdges {
		targetIdx, ok := nodeIndex[edge.Target]
		if !ok {
			continue
		}
		if err := p.executeNode(ctx, doc, tmpl, &tmpl.Nodes[targetIdx]); err != nil {
			return err
		}
	}
	return nil
}

// executeHumanNode pauses the workflow at a human review node.
func (p *Pipeline) executeHumanNode(ctx context.Context, doc *DocumentProcessing, tmpl *WorkflowTemplate, node *WorkflowNode) error {
	p.setNodeStatusWithAction(doc, node.ID, "waiting", true)
	doc.Status = "waiting_review"
	doc.CurrentNodeID = node.ID
	doc.WorkflowExec.CurrentNode = node.ID

	if err := p.store.UpdateDocument(ctx, doc); err != nil {
		log.Printf("DocRoute: ERROR persisting waiting_review for %s: %v", doc.ID, err)
		return fmt.Errorf("persist waiting_review: %w", err)
	}

	// Create task in unified inbox so it appears at /tasks?type=workflow_approval
	if _, err := p.store.CreateHumanTask(ctx, doc.WorkspaceID, doc.ID, node.ID, node.Label, doc.DocumentType, doc.FileName); err != nil {
		log.Printf("DocRoute: WARNING failed to create inbox task for %s: %v", doc.ID, err)
	}

	log.Printf("DocRoute: workflow paused at human node %q (%s) for document %s — status=%s",
		node.Label, node.ID, doc.ID, doc.Status)
	return nil // paused — will resume via ResumeAfterAction
}

// executeRouteNode runs the auto-routing step.
func (p *Pipeline) executeRouteNode(ctx context.Context, doc *DocumentProcessing, tmpl *WorkflowTemplate, node *WorkflowNode) error {
	p.setNodeStatus(doc, node.ID, "running")
	if err := p.store.UpdateDocument(ctx, doc); err != nil {
		log.Printf("DocRoute: ERROR route running persist for %s: %v", doc.ID, err)
	}

	department, err := p.stepRoute(ctx, doc)
	if err != nil {
		department = "Văn phòng UBND"
		p.completeStep(doc, 2, "Default route: "+department)
	} else {
		p.completeStep(doc, 2, "Routed to: "+department)
	}
	doc.AssignedDepartment = department
	p.setNodeStatus(doc, node.ID, "completed")
	if err := p.store.UpdateDocument(ctx, doc); err != nil {
		log.Printf("DocRoute: ERROR route completed persist for %s: %v", doc.ID, err)
	}

	return p.executeFromNode(ctx, doc, tmpl, node.ID)
}

// executeSummarizeNode runs the AI summarization step.
func (p *Pipeline) executeSummarizeNode(ctx context.Context, doc *DocumentProcessing, tmpl *WorkflowTemplate, node *WorkflowNode) error {
	p.setNodeStatus(doc, node.ID, "running")
	p.store.UpdateDocument(ctx, doc)

	summary, err := p.stepSummarize(ctx, doc)
	if err != nil {
		p.failStep(doc, 3, err)
		p.setNodeStatus(doc, node.ID, "failed")
		log.Printf("DocRoute: summarization failed for %s: %v", doc.ID, err)
	} else {
		doc.AISummary = summary
		p.completeStep(doc, 3, "Summary generated")
		p.setNodeStatus(doc, node.ID, "completed")
	}
	p.store.UpdateDocument(ctx, doc)
	return p.executeFromNode(ctx, doc, tmpl, node.ID)
}

// executeMemorixNode stores the document in institutional memory.
func (p *Pipeline) executeMemorixNode(ctx context.Context, doc *DocumentProcessing, tmpl *WorkflowTemplate, node *WorkflowNode) error {
	p.setNodeStatus(doc, node.ID, "running")
	p.store.UpdateDocument(ctx, doc)

	if p.memorix != nil {
		if err := p.memorix.StoreDocumentMemory(ctx, doc.ID, doc.DocumentType, doc.AssignedDepartment, doc.AISummary, doc.ExtractedText); err != nil {
			log.Printf("DocRoute: memorix store failed for %s: %v", doc.ID, err)
			p.setNodeStatus(doc, node.ID, "failed")
		} else {
			p.setNodeStatus(doc, node.ID, "completed")
		}
	} else {
		p.setNodeStatus(doc, node.ID, "skipped")
	}
	p.store.UpdateDocument(ctx, doc)
	return p.executeFromNode(ctx, doc, tmpl, node.ID)
}

// ResumeAfterAction resumes a workflow after an officer action (approve/reject/escalate).
func (p *Pipeline) ResumeAfterAction(ctx context.Context, doc *DocumentProcessing, action ActionRequest) error {
	if doc.Status != "waiting_review" {
		return fmt.Errorf("document %s is not waiting for review (status=%s)", doc.ID, doc.Status)
	}
	if doc.WorkflowExec == nil {
		return fmt.Errorf("document %s has no workflow execution", doc.ID)
	}

	// Record the action
	now := time.Now()
	doc.ActionType = action.Action
	doc.ActionBy = action.Note // using note field for "who" for simplicity
	doc.ActionAt = &now
	doc.ActionNote = action.Note

	tmpl := getWorkflowTemplate(doc.DocumentType)

	// Handle parallel reviews (construction_permit)
	if action.NodeID != "" {
		return p.resumeParallelOrSingle(ctx, doc, tmpl, action)
	}

	// Find the current waiting node
	currentNodeID := doc.CurrentNodeID
	if currentNodeID == "" {
		currentNodeID = doc.WorkflowExec.CurrentNode
	}
	if currentNodeID == "" {
		// Find first waiting node
		for _, n := range doc.WorkflowExec.Nodes {
			if n.Status == "waiting" {
				currentNodeID = n.ID
				break
			}
		}
	}
	action.NodeID = currentNodeID

	return p.resumeParallelOrSingle(ctx, doc, tmpl, action)
}

func (p *Pipeline) resumeParallelOrSingle(ctx context.Context, doc *DocumentProcessing, tmpl *WorkflowTemplate, action ActionRequest) error {
	// Mark the actioned node as completed (or rejected)
	if action.Action == "reject" {
		p.setNodeStatus(doc, action.NodeID, "failed")
	} else {
		p.setNodeStatus(doc, action.NodeID, "completed")
	}

	// Check if there are still other waiting nodes (parallel reviews)
	hasWaiting := false
	for _, n := range doc.WorkflowExec.Nodes {
		if n.Status == "waiting" {
			hasWaiting = true
			break
		}
	}

	if hasWaiting {
		// Still waiting for other parallel reviews
		p.store.UpdateDocument(ctx, doc)
		log.Printf("DocRoute: node %s actioned (%s), still waiting for other parallel reviews on doc %s",
			action.NodeID, action.Action, doc.ID)
		return nil
	}

	// All waiting nodes resolved — find the next node to execute
	doc.Status = "processing"
	if action.Action == "approve" {
		doc.Status = "processing"
	}
	p.store.UpdateDocument(ctx, doc)

	// Find the successor of the actioned node
	// For parallel: the join gateway is the successor of all parallel nodes
	outEdges := tmpl.outgoingEdges(action.NodeID)
	if len(outEdges) > 0 {
		// Continue from the actioned node's successor
		return p.executeFromNode(ctx, doc, tmpl, action.NodeID)
	}

	// For parallel join: find the join node that this feeds into
	// The actioned node is one of the parallel branches — find the join
	for _, edge := range tmpl.Edges {
		if edge.Source == action.NodeID {
			nodeIndex := tmpl.nodesByID()
			if idx, ok := nodeIndex[edge.Target]; ok {
				return p.executeNode(ctx, doc, tmpl, &tmpl.Nodes[idx])
			}
		}
	}

	return p.completeWorkflow(ctx, doc)
}

// evaluateCondition evaluates a condition node based on document state.
func (p *Pipeline) evaluateCondition(doc *DocumentProcessing, nodeID string) bool {
	switch nodeID {
	case "cond-confidence":
		// Confidence > 80%?
		return doc.AIConfidence > 0.8
	case "cond-decision", "cond-final":
		// Was the previous human action an approval?
		return doc.ActionType == "approve"
	default:
		return true
	}
}

// completeWorkflow marks the workflow as finished.
func (p *Pipeline) completeWorkflow(ctx context.Context, doc *DocumentProcessing) error {
	now := time.Now()
	if doc.ActionType == "reject" {
		doc.Status = "rejected"
	} else {
		doc.Status = "completed"
	}
	doc.CompletedAt = &now

	if doc.WorkflowExec != nil {
		doc.WorkflowExec.Status = "completed"
		doc.WorkflowExec.CurrentNode = ""
		// Mark any remaining pending nodes as skipped
		for i, n := range doc.WorkflowExec.Nodes {
			if n.Status == "pending" || n.Status == "running" {
				doc.WorkflowExec.Nodes[i].Status = "skipped"
			}
		}
	}

	p.store.UpdateDocument(ctx, doc)
	log.Printf("DocRoute: workflow completed for document %s → type=%s dept=%s status=%s",
		doc.ID, doc.DocumentType, doc.AssignedDepartment, doc.Status)
	return nil
}

// skipBranch marks a node and all its downstream descendants as skipped.
func (p *Pipeline) skipBranch(doc *DocumentProcessing, tmpl *WorkflowTemplate, nodeID string) {
	p.setNodeStatus(doc, nodeID, "skipped")
	for _, edge := range tmpl.outgoingEdges(nodeID) {
		p.skipBranch(doc, tmpl, edge.Target)
	}
}

// ResumeDocument picks up a stuck document from the last incomplete step.
func (p *Pipeline) ResumeDocument(ctx context.Context, doc *DocumentProcessing) error {
	if doc.Status == "waiting_review" {
		// Don't resume waiting documents — they need an officer action
		return nil
	}

	hasText := doc.ExtractedText != ""
	if !hasText {
		return p.Process(ctx, doc)
	}

	// If the document has been classified, use the workflow template to resume
	if doc.DocumentType != "" {
		tmpl := getWorkflowTemplate(doc.DocumentType)
		doc.Status = "processing"

		// Find the last completed node and resume from there
		lastCompleted := ""
		if doc.WorkflowExec != nil {
			for _, n := range doc.WorkflowExec.Nodes {
				if n.Status == "completed" {
					lastCompleted = n.ID
				}
			}
		}

		if lastCompleted != "" {
			return p.executeFromNode(ctx, doc, tmpl, lastCompleted)
		}
	}

	// Fallback: restart
	return p.Process(ctx, doc)
}

// --- Workflow node helpers ---

// setNodeStatus updates a node's status in the workflow execution.
func (p *Pipeline) setNodeStatus(doc *DocumentProcessing, nodeID, status string) {
	if doc.WorkflowExec == nil {
		return
	}
	for i, n := range doc.WorkflowExec.Nodes {
		if n.ID == nodeID {
			doc.WorkflowExec.Nodes[i].Status = status
			if status == "running" || status == "waiting" {
				doc.WorkflowExec.CurrentNode = nodeID
			}
			return
		}
	}
}

// setNodeStatusWithAction sets a node's status and action_required flag.
func (p *Pipeline) setNodeStatusWithAction(doc *DocumentProcessing, nodeID, status string, actionRequired bool) {
	if doc.WorkflowExec == nil {
		return
	}
	for i, n := range doc.WorkflowExec.Nodes {
		if n.ID == nodeID {
			doc.WorkflowExec.Nodes[i].Status = status
			doc.WorkflowExec.Nodes[i].ActionRequired = actionRequired
			if status == "waiting" {
				doc.WorkflowExec.CurrentNode = nodeID
			}
			return
		}
	}
}

// findNode finds a node in the document's workflow execution by ID.
func (p *Pipeline) findNode(doc *DocumentProcessing, nodeID string) *WorkflowNode {
	if doc.WorkflowExec == nil {
		return nil
	}
	for i, n := range doc.WorkflowExec.Nodes {
		if n.ID == nodeID {
			return &doc.WorkflowExec.Nodes[i]
		}
	}
	return nil
}

// buildWorkflowExecution creates a WorkflowExecution from a template.
func buildWorkflowExecution(tmpl *WorkflowTemplate) *WorkflowExecution {
	nodes := make([]WorkflowNode, len(tmpl.Nodes))
	copy(nodes, tmpl.Nodes)
	edges := make([]WorkflowEdge, len(tmpl.Edges))
	copy(edges, tmpl.Edges)
	return &WorkflowExecution{
		WorkflowName: tmpl.Name,
		Status:       "running",
		Nodes:        nodes,
		Edges:        edges,
		CurrentNode:  "",
	}
}

// --- Pipeline step helpers (unchanged) ---

func (p *Pipeline) failPipeline(ctx context.Context, doc *DocumentProcessing, stepIdx int, msg string, err error) error {
	p.failStep(doc, stepIdx, err)
	doc.Status = "failed"
	doc.ErrorMessage = fmt.Sprintf("%s: %v", msg, err)
	if doc.WorkflowExec != nil {
		doc.WorkflowExec.Status = "failed"
	}
	p.store.UpdateDocument(ctx, doc)
	return err
}

func (p *Pipeline) stepOCR(ctx context.Context, doc *DocumentProcessing) (string, error) {
	p.startStep(doc, 0)

	ext := strings.ToLower(filepath.Ext(doc.FileName))

	if ext == ".jpg" || ext == ".jpeg" || ext == ".png" || ext == ".webp" {
		imageData, err := os.ReadFile(doc.FilePath)
		if err != nil {
			return "", fmt.Errorf("read image file: %w", err)
		}

		mimeType := "image/jpeg"
		if ext == ".png" {
			mimeType = "image/png"
		} else if ext == ".webp" {
			mimeType = "image/webp"
		}

		b64 := base64.StdEncoding.EncodeToString(imageData)

		text, _, err := p.client.VisionCompletion(ctx,
			dashscope.ModelQwen35Plus,
			"You are an OCR system. Extract ALL text content from this document image. Preserve formatting and structure. The document may be in Vietnamese or English.",
			"Read this document image and extract all text content. Preserve the original formatting, paragraphs, and structure.",
			b64, mimeType,
		)
		if err != nil {
			return "", fmt.Errorf("qwen OCR: %w", err)
		}
		return text, nil
	}

	if ext == ".pdf" {
		pdfData, err := os.ReadFile(doc.FilePath)
		if err != nil {
			return "", fmt.Errorf("read PDF file: %w", err)
		}

		b64 := base64.StdEncoding.EncodeToString(pdfData)

		text, _, err := p.client.VisionCompletion(ctx,
			dashscope.ModelQwen35Plus,
			"You are a document text extraction system. Extract ALL text content from this PDF document. Preserve formatting and structure. The document may be in Vietnamese or English.",
			"Extract all text content from this PDF document. Preserve the original formatting.",
			b64, "application/pdf",
		)
		if err != nil {
			doc.ProcessingSteps[0].Status = "skipped"
			doc.ProcessingSteps[0].Result = "PDF OCR not available, proceeding with filename context"
			return "Document: " + doc.FileName, nil
		}
		return text, nil
	}

	if ext == ".txt" {
		textData, err := os.ReadFile(doc.FilePath)
		if err != nil {
			return "", fmt.Errorf("read text file: %w", err)
		}
		return string(textData), nil
	}

	return "Document: " + doc.FileName, nil
}

func (p *Pipeline) stepClassify(ctx context.Context, doc *DocumentProcessing) (*ClassificationResult, error) {
	p.startStep(doc, 1)

	systemPrompt := `You are a Vietnamese government document classifier. Analyze the document text and classify it.

Return ONLY a JSON object with these fields:
- "type": one of: citizen_complaint, land_use_request, business_license, construction_permit, tax_inquiry, legal_petition, general_inquiry
- "security_level": one of: unclassified, confidential, secret, top_secret
- "confidence": a number between 0.0 and 1.0

Classification guide:
- citizen_complaint (khiếu nại): complaints from citizens about government services
- land_use_request (đất đai): land use rights, certificates, disputes
- business_license (giấy phép kinh doanh): business registration, licenses
- construction_permit (xây dựng): building permits, construction approval
- tax_inquiry (thuế): tax questions, payments, disputes
- legal_petition (kiến nghị): legal petitions, formal requests to change policy
- general_inquiry (hồ sơ chung): general administrative inquiries

Security guide:
- unclassified: public information, general notices
- confidential: citizen personal data, internal memos, complaints
- secret: legal proceedings, investigations, sensitive personnel matters
- top_secret: national security, classified government operations`

	correctionContext := ""
	if p.memorix != nil {
		corrections, err := p.memorix.FindCorrections(ctx, doc.ExtractedText)
		if err == nil && len(corrections) > 0 {
			var hints []string
			for _, c := range corrections {
				if c.Score > 0.3 {
					hints = append(hints, c.Text)
				}
			}
			if len(hints) > 0 {
				correctionContext = "\n\nIMPORTANT — Past officer corrections for similar documents (use these to improve accuracy):\n"
				for i, h := range hints {
					if i >= 3 {
						break
					}
					correctionContext += fmt.Sprintf("- %s\n", truncateText(h, 300))
				}
			}
		}
	}

	userPrompt := fmt.Sprintf("Classify this document:\n\n%s%s", truncateText(doc.ExtractedText, 3500), correctionContext)

	text, _, err := p.client.TextCompletion(ctx, dashscope.ModelQwen35Plus, systemPrompt, userPrompt)
	if err != nil {
		return nil, fmt.Errorf("qwen classification: %w", err)
	}

	result, err := dashscope.ParseJSON[ClassificationResult](text)
	if err != nil {
		return nil, fmt.Errorf("parse classification: %w", err)
	}

	validTypes := map[string]bool{
		"citizen_complaint": true, "land_use_request": true, "business_license": true,
		"construction_permit": true, "tax_inquiry": true, "legal_petition": true, "general_inquiry": true,
	}
	if !validTypes[result.Type] {
		result.Type = "general_inquiry"
		result.Confidence = 0.5
	}

	validLevels := map[string]bool{
		"unclassified": true, "confidential": true, "secret": true, "top_secret": true,
	}
	if !validLevels[result.SecurityLevel] {
		result.SecurityLevel = "confidential"
	}

	return &result, nil
}

func (p *Pipeline) stepRoute(ctx context.Context, doc *DocumentProcessing) (string, error) {
	p.startStep(doc, 2)

	rule, err := p.store.GetRoutingRule(ctx, doc.DocumentType)
	if err != nil {
		return "", err
	}
	return rule.TargetDepartment, nil
}

func (p *Pipeline) stepSummarize(ctx context.Context, doc *DocumentProcessing) (string, error) {
	p.startStep(doc, 3)

	systemPrompt := `You are a Vietnamese government document summarizer. Create a structured summary for the receiving department officer.

Format the summary in Vietnamese with these sections:
1. Người gửi (Sender): name, ID number, address
2. Loại yêu cầu (Request type): brief description
3. Nội dung chính (Key facts): bullet points of important details
4. Thời hạn (Deadline): if mentioned
5. Hành động cần thiết (Required actions): what the department needs to do
6. Quy định liên quan (Related regulations): if mentioned

Be concise but thorough. Write in Vietnamese.`

	userPrompt := fmt.Sprintf("Summarize this %s document for the %s department:\n\n%s",
		doc.DocumentType, doc.AssignedDepartment, truncateText(doc.ExtractedText, 4000))

	summary, _, err := p.client.TextCompletion(ctx, dashscope.ModelQwen35Plus, systemPrompt, userPrompt)
	if err != nil {
		return "", fmt.Errorf("qwen summarization: %w", err)
	}
	return summary, nil
}

// --- Step tracking helpers ---

func (p *Pipeline) startStep(doc *DocumentProcessing, idx int) {
	if idx < len(doc.ProcessingSteps) {
		doc.ProcessingSteps[idx].Status = "processing"
		doc.ProcessingSteps[idx].StartedAt = NowISO()
	}
}

func (p *Pipeline) completeStep(doc *DocumentProcessing, idx int, result string) {
	if idx < len(doc.ProcessingSteps) {
		now := NowISO()
		doc.ProcessingSteps[idx].Status = "completed"
		doc.ProcessingSteps[idx].EndedAt = now
		doc.ProcessingSteps[idx].Result = result
		if doc.ProcessingSteps[idx].StartedAt != "" {
			start, _ := time.Parse(time.RFC3339, doc.ProcessingSteps[idx].StartedAt)
			end, _ := time.Parse(time.RFC3339, now)
			doc.ProcessingSteps[idx].Duration = end.Sub(start).Round(time.Millisecond).String()
		}
	}
}

func (p *Pipeline) failStep(doc *DocumentProcessing, idx int, err error) {
	if idx < len(doc.ProcessingSteps) {
		doc.ProcessingSteps[idx].Status = "failed"
		doc.ProcessingSteps[idx].EndedAt = NowISO()
		doc.ProcessingSteps[idx].Error = err.Error()
	}
}

func truncateText(s string, maxLen int) string {
	if len(s) <= maxLen {
		return s
	}
	return s[:maxLen] + "..."
}
