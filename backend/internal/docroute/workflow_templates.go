package docroute

// WorkflowTemplate defines a reusable workflow graph for a document type.
type WorkflowTemplate struct {
	Name  string
	Nodes []WorkflowNode
	Edges []WorkflowEdge
}

// getWorkflowTemplate returns the workflow template for a given document type.
// Each template defines a real workflow with AI nodes, human review nodes,
// condition nodes, and branching paths.
func getWorkflowTemplate(documentType string) *WorkflowTemplate {
	switch documentType {
	case "citizen_complaint":
		return citizenComplaintWorkflow()
	case "construction_permit":
		return constructionPermitWorkflow()
	default:
		return defaultWorkflow()
	}
}

// citizenComplaintWorkflow:
//
//	Trigger → OCR → Classify → [Confidence > 80%?]
//	  ├─ Yes → Auto Route → Officer Review ⏸ → [Approve|Reject]
//	  │                                          ├─ Approve → Summarize → Memorix → Notify → Done
//	  │                                          └─ Reject → Return Doc → Done
//	  └─ No  → Manual Review ⏸ → Auto Route → Summarize → Done
func citizenComplaintWorkflow() *WorkflowTemplate {
	return &WorkflowTemplate{
		Name: "Quy trình Khiếu nại Công dân",
		Nodes: []WorkflowNode{
			{ID: "trigger", Type: "docroute.documentUploaded", Label: "Nhận tài liệu", Status: "pending",
				Position: pos(50, 200)},
			{ID: "ocr", Type: "docroute.ocrExtract", Label: "Qwen OCR", Status: "pending",
				Position: pos(230, 200)},
			{ID: "classify", Type: "docroute.classify", Label: "Phân loại AI", Status: "pending",
				Position: pos(410, 200)},
			{ID: "cond-confidence", Type: "condition", Label: "Độ tin cậy > 80%?", Status: "pending",
				Position: pos(610, 200)},
			// High confidence branch (top)
			{ID: "route-auto", Type: "docroute.autoRoute", Label: "Định tuyến tự động", Status: "pending",
				Position: pos(830, 100)},
			{ID: "review-officer", Type: "human.review", Label: "Cán bộ xét duyệt", Status: "pending",
				ActionRequired: true,
				ActionOptions:  []string{"approve", "reject"},
				Position:       pos(1050, 100)},
			{ID: "cond-decision", Type: "condition", Label: "Quyết định?", Status: "pending",
				Position: pos(1270, 100)},
			// Approve sub-branch
			{ID: "summarize", Type: "docroute.summarize", Label: "Tóm tắt AI", Status: "pending",
				Position: pos(1470, 40)},
			{ID: "memorix", Type: "docroute.memorixStore", Label: "Lưu Memorix", Status: "pending",
				Position: pos(1650, 40)},
			{ID: "notify-approve", Type: "notify", Label: "Thông báo công dân", Status: "pending",
				Position: pos(1830, 40)},
			{ID: "done-approve", Type: "done", Label: "Hoàn thành", Status: "pending",
				Position: pos(2010, 40)},
			// Reject sub-branch
			{ID: "return-doc", Type: "notify", Label: "Trả hồ sơ", Status: "pending",
				Position: pos(1470, 180)},
			{ID: "done-reject", Type: "done", Label: "Từ chối", Status: "pending",
				Position: pos(1650, 180)},
			// Low confidence branch (bottom)
			{ID: "manual-review", Type: "human.review", Label: "Phân loại thủ công", Status: "pending",
				ActionRequired: true,
				ActionOptions:  []string{"approve"},
				Position:       pos(830, 320)},
			{ID: "route-manual", Type: "docroute.autoRoute", Label: "Định tuyến", Status: "pending",
				Position: pos(1050, 320)},
			{ID: "summarize-manual", Type: "docroute.summarize", Label: "Tóm tắt AI", Status: "pending",
				Position: pos(1250, 320)},
			{ID: "done-manual", Type: "done", Label: "Hoàn thành", Status: "pending",
				Position: pos(1430, 320)},
		},
		Edges: []WorkflowEdge{
			{ID: "e1", Source: "trigger", Target: "ocr"},
			{ID: "e2", Source: "ocr", Target: "classify"},
			{ID: "e3", Source: "classify", Target: "cond-confidence"},
			// High confidence → top branch
			{ID: "e4", Source: "cond-confidence", Target: "route-auto", Label: "Có (>80%)"},
			// Low confidence → bottom branch
			{ID: "e5", Source: "cond-confidence", Target: "manual-review", Label: "Không (<=80%)"},
			{ID: "e6", Source: "route-auto", Target: "review-officer"},
			{ID: "e7", Source: "review-officer", Target: "cond-decision"},
			// Approve
			{ID: "e8", Source: "cond-decision", Target: "summarize", Label: "Duyệt"},
			// Reject
			{ID: "e9", Source: "cond-decision", Target: "return-doc", Label: "Từ chối"},
			{ID: "e10", Source: "summarize", Target: "memorix"},
			{ID: "e11", Source: "memorix", Target: "notify-approve"},
			{ID: "e12", Source: "notify-approve", Target: "done-approve"},
			{ID: "e13", Source: "return-doc", Target: "done-reject"},
			// Low confidence branch
			{ID: "e14", Source: "manual-review", Target: "route-manual"},
			{ID: "e15", Source: "route-manual", Target: "summarize-manual"},
			{ID: "e16", Source: "summarize-manual", Target: "done-manual"},
		},
	}
}

// constructionPermitWorkflow:
//
//	Trigger → OCR → Classify → Route →
//	  ┌─ Zoning Review ⏸ ─────┐
//	  ├─ Fire Safety ⏸ ────────┤→ Final Approval ⏸ → Summarize → Issue Permit → Done
//	  └─ Environmental ⏸ ─────┘
func constructionPermitWorkflow() *WorkflowTemplate {
	return &WorkflowTemplate{
		Name: "Quy trình Giấy phép Xây dựng",
		Nodes: []WorkflowNode{
			{ID: "trigger", Type: "docroute.documentUploaded", Label: "Nhận tài liệu", Status: "pending",
				Position: pos(50, 200)},
			{ID: "ocr", Type: "docroute.ocrExtract", Label: "Qwen OCR", Status: "pending",
				Position: pos(230, 200)},
			{ID: "classify", Type: "docroute.classify", Label: "Phân loại AI", Status: "pending",
				Position: pos(410, 200)},
			{ID: "route", Type: "docroute.autoRoute", Label: "Định tuyến", Status: "pending",
				Position: pos(590, 200)},
			// Parallel reviews (fork)
			{ID: "parallel-start", Type: "parallel_gateway", Label: "Xét duyệt song song", Status: "pending",
				Position: pos(770, 200)},
			{ID: "review-zoning", Type: "human.review", Label: "Quy hoạch", Status: "pending",
				ActionRequired: true, ActionOptions: []string{"approve", "reject"},
				Position: pos(970, 80)},
			{ID: "review-fire", Type: "human.review", Label: "PCCC", Status: "pending",
				ActionRequired: true, ActionOptions: []string{"approve", "reject"},
				Position: pos(970, 200)},
			{ID: "review-env", Type: "human.review", Label: "Môi trường", Status: "pending",
				ActionRequired: true, ActionOptions: []string{"approve", "reject"},
				Position: pos(970, 320)},
			// Join
			{ID: "parallel-join", Type: "parallel_gateway", Label: "Tổng hợp", Status: "pending",
				Position: pos(1170, 200)},
			// Final approval
			{ID: "final-approval", Type: "human.review", Label: "Phê duyệt cuối", Status: "pending",
				ActionRequired: true, ActionOptions: []string{"approve", "reject"},
				Position: pos(1370, 200)},
			{ID: "cond-final", Type: "condition", Label: "Quyết định?", Status: "pending",
				Position: pos(1550, 200)},
			// Approve branch
			{ID: "summarize", Type: "docroute.summarize", Label: "Tóm tắt", Status: "pending",
				Position: pos(1730, 130)},
			{ID: "memorix", Type: "docroute.memorixStore", Label: "Lưu Memorix", Status: "pending",
				Position: pos(1910, 130)},
			{ID: "issue-permit", Type: "notify", Label: "Cấp giấy phép", Status: "pending",
				Position: pos(2090, 130)},
			{ID: "done-approve", Type: "done", Label: "Hoàn thành", Status: "pending",
				Position: pos(2270, 130)},
			// Reject branch
			{ID: "reject-notify", Type: "notify", Label: "Thông báo từ chối", Status: "pending",
				Position: pos(1730, 290)},
			{ID: "done-reject", Type: "done", Label: "Từ chối", Status: "pending",
				Position: pos(1910, 290)},
		},
		Edges: []WorkflowEdge{
			{ID: "e1", Source: "trigger", Target: "ocr"},
			{ID: "e2", Source: "ocr", Target: "classify"},
			{ID: "e3", Source: "classify", Target: "route"},
			{ID: "e4", Source: "route", Target: "parallel-start"},
			// Fork to 3 parallel reviews
			{ID: "e5", Source: "parallel-start", Target: "review-zoning", Label: "Quy hoạch"},
			{ID: "e6", Source: "parallel-start", Target: "review-fire", Label: "PCCC"},
			{ID: "e7", Source: "parallel-start", Target: "review-env", Label: "Môi trường"},
			// Join
			{ID: "e8", Source: "review-zoning", Target: "parallel-join"},
			{ID: "e9", Source: "review-fire", Target: "parallel-join"},
			{ID: "e10", Source: "review-env", Target: "parallel-join"},
			// Final
			{ID: "e11", Source: "parallel-join", Target: "final-approval"},
			{ID: "e12", Source: "final-approval", Target: "cond-final"},
			{ID: "e13", Source: "cond-final", Target: "summarize", Label: "Duyệt"},
			{ID: "e14", Source: "cond-final", Target: "reject-notify", Label: "Từ chối"},
			{ID: "e15", Source: "summarize", Target: "memorix"},
			{ID: "e16", Source: "memorix", Target: "issue-permit"},
			{ID: "e17", Source: "issue-permit", Target: "done-approve"},
			{ID: "e18", Source: "reject-notify", Target: "done-reject"},
		},
	}
}

// defaultWorkflow:
//
//	Trigger → OCR → Classify → Route → Officer Review ⏸ → [Approve|Reject]
//	  ├─ Approve → Summarize → Memorix → Done
//	  └─ Reject → Return → Done
func defaultWorkflow() *WorkflowTemplate {
	return &WorkflowTemplate{
		Name: "Quy trình Xử lý Hồ sơ",
		Nodes: []WorkflowNode{
			{ID: "trigger", Type: "docroute.documentUploaded", Label: "Nhận tài liệu", Status: "pending",
				Position: pos(50, 200)},
			{ID: "ocr", Type: "docroute.ocrExtract", Label: "Qwen OCR", Status: "pending",
				Position: pos(230, 200)},
			{ID: "classify", Type: "docroute.classify", Label: "Phân loại AI", Status: "pending",
				Position: pos(410, 200)},
			{ID: "route", Type: "docroute.autoRoute", Label: "Định tuyến", Status: "pending",
				Position: pos(590, 200)},
			{ID: "review", Type: "human.review", Label: "Cán bộ xét duyệt", Status: "pending",
				ActionRequired: true, ActionOptions: []string{"approve", "reject"},
				Position: pos(790, 200)},
			{ID: "cond-decision", Type: "condition", Label: "Quyết định?", Status: "pending",
				Position: pos(990, 200)},
			// Approve branch
			{ID: "summarize", Type: "docroute.summarize", Label: "Tóm tắt AI", Status: "pending",
				Position: pos(1190, 120)},
			{ID: "memorix", Type: "docroute.memorixStore", Label: "Lưu Memorix", Status: "pending",
				Position: pos(1370, 120)},
			{ID: "done-approve", Type: "done", Label: "Hoàn thành", Status: "pending",
				Position: pos(1550, 120)},
			// Reject branch
			{ID: "return-doc", Type: "notify", Label: "Trả hồ sơ", Status: "pending",
				Position: pos(1190, 300)},
			{ID: "done-reject", Type: "done", Label: "Từ chối", Status: "pending",
				Position: pos(1370, 300)},
		},
		Edges: []WorkflowEdge{
			{ID: "e1", Source: "trigger", Target: "ocr"},
			{ID: "e2", Source: "ocr", Target: "classify"},
			{ID: "e3", Source: "classify", Target: "route"},
			{ID: "e4", Source: "route", Target: "review"},
			{ID: "e5", Source: "review", Target: "cond-decision"},
			{ID: "e6", Source: "cond-decision", Target: "summarize", Label: "Duyệt"},
			{ID: "e7", Source: "cond-decision", Target: "return-doc", Label: "Từ chối"},
			{ID: "e8", Source: "summarize", Target: "memorix"},
			{ID: "e9", Source: "memorix", Target: "done-approve"},
			{ID: "e10", Source: "return-doc", Target: "done-reject"},
		},
	}
}

// pos is a helper to create position structs inline.
func pos(x, y float64) struct {
	X float64 `json:"x"`
	Y float64 `json:"y"`
} {
	return struct {
		X float64 `json:"x"`
		Y float64 `json:"y"`
	}{X: x, Y: y}
}

// nodesByID returns a map of node ID → index for quick lookup.
func (t *WorkflowTemplate) nodesByID() map[string]int {
	m := make(map[string]int, len(t.Nodes))
	for i, n := range t.Nodes {
		m[n.ID] = i
	}
	return m
}

// outgoingEdges returns edges whose Source matches the given nodeID.
func (t *WorkflowTemplate) outgoingEdges(nodeID string) []WorkflowEdge {
	var out []WorkflowEdge
	for _, e := range t.Edges {
		if e.Source == nodeID {
			out = append(out, e)
		}
	}
	return out
}

// incomingEdges returns edges whose Target matches the given nodeID.
func (t *WorkflowTemplate) incomingEdges(nodeID string) []WorkflowEdge {
	var in []WorkflowEdge
	for _, e := range t.Edges {
		if e.Target == nodeID {
			in = append(in, e)
		}
	}
	return in
}
