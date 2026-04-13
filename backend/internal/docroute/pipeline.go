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

// Process runs the full AI pipeline on a document: OCR → Classify → Route → Summarize.
// DB writes are batched: once at start, once after OCR+classify, once at completion.
func (p *Pipeline) Process(ctx context.Context, doc *DocumentProcessing) error {
	doc.Status = "processing"
	doc.ProcessingSteps = []ProcessingStep{
		{Name: "ocr", Status: "pending"},
		{Name: "classify", Status: "pending"},
		{Name: "route", Status: "pending"},
		{Name: "summarize", Status: "pending"},
	}
	p.store.UpdateDocument(ctx, doc)

	// Step 1: OCR / Text Extraction
	text, err := p.stepOCR(ctx, doc)
	if err != nil {
		return p.failPipeline(ctx, doc, 0, "OCR failed", err)
	}
	doc.ExtractedText = text
	p.completeStep(doc, 0, fmt.Sprintf("Extracted %d characters", len(text)))

	// Step 2: Classification
	classification, err := p.stepClassify(ctx, doc)
	if err != nil {
		return p.failPipeline(ctx, doc, 1, "Classification failed", err)
	}
	doc.DocumentType = classification.Type
	doc.SecurityLevel = classification.SecurityLevel
	doc.AIConfidence = float32(classification.Confidence)
	p.completeStep(doc, 1, fmt.Sprintf("Type: %s, Security: %s, Confidence: %.0f%%",
		classification.Type, classification.SecurityLevel, classification.Confidence*100))

	// Persist after OCR+classify so the frontend can show partial results
	p.store.UpdateDocument(ctx, doc)

	// Step 3: Routing
	department, err := p.stepRoute(ctx, doc)
	if err != nil {
		department = "Văn phòng UBND"
		p.completeStep(doc, 2, "Default route: "+department)
	} else {
		p.completeStep(doc, 2, "Routed to: "+department)
	}
	doc.AssignedDepartment = department

	// Step 4: Summarization
	summary, err := p.stepSummarize(ctx, doc)
	if err != nil {
		p.failStep(doc, 3, err)
		log.Printf("DocRoute: summarization failed for %s: %v", doc.ID, err)
	} else {
		doc.AISummary = summary
		p.completeStep(doc, 3, "Summary generated")
	}

	now := time.Now().UTC()
	doc.CompletedAt = &now
	doc.Status = "completed"
	p.store.UpdateDocument(ctx, doc)

	// Store in Memorix for institutional memory (non-blocking)
	if p.memorix != nil {
		go func() {
			bgCtx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
			defer cancel()
			if err := p.memorix.StoreDocumentMemory(bgCtx, doc.ID, doc.DocumentType, doc.AssignedDepartment, doc.AISummary, doc.ExtractedText); err != nil {
				log.Printf("DocRoute: memorix store failed for %s: %v", doc.ID, err)
			}
		}()
	}

	log.Printf("DocRoute: processed document %s → type=%s dept=%s confidence=%.0f%%",
		doc.ID, doc.DocumentType, doc.AssignedDepartment, doc.AIConfidence*100)
	return nil
}

// failPipeline marks a step and the overall document as failed, persists, and returns the error.
func (p *Pipeline) failPipeline(ctx context.Context, doc *DocumentProcessing, stepIdx int, msg string, err error) error {
	p.failStep(doc, stepIdx, err)
	doc.Status = "failed"
	doc.ErrorMessage = fmt.Sprintf("%s: %v", msg, err)
	p.store.UpdateDocument(ctx, doc)
	return err
}

// stepOCR extracts text from the document using Qwen-VL for images, or direct text extraction for PDFs.
func (p *Pipeline) stepOCR(ctx context.Context, doc *DocumentProcessing) (string, error) {
	p.startStep(doc, 0)

	ext := strings.ToLower(filepath.Ext(doc.FileName))

	// For images, use Qwen vision OCR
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

	// For PDFs: use Qwen vision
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
			// Fallback: skip OCR for PDF, mark as skipped
			doc.ProcessingSteps[0].Status = "skipped"
			doc.ProcessingSteps[0].Result = "PDF OCR not available, proceeding with filename context"
			return "Document: " + doc.FileName, nil
		}
		return text, nil
	}

	// For text files, read directly — no OCR needed
	if ext == ".txt" {
		textData, err := os.ReadFile(doc.FilePath)
		if err != nil {
			return "", fmt.Errorf("read text file: %w", err)
		}
		return string(textData), nil
	}

	return "Document: " + doc.FileName, nil
}

// stepClassify classifies the document type and security level using Qwen-Max.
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

	// Query Memorix for past corrections on similar documents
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

	// Validate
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

// stepRoute looks up routing rules and assigns the target department.
func (p *Pipeline) stepRoute(ctx context.Context, doc *DocumentProcessing) (string, error) {
	p.startStep(doc, 2)

	rule, err := p.store.GetRoutingRule(ctx, doc.DocumentType)
	if err != nil {
		return "", err
	}
	return rule.TargetDepartment, nil
}

// stepSummarize generates an AI summary of the document using Qwen-Max.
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
