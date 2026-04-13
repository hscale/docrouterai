# DocRoute AI — DuraDX Workflow Definitions

## Main Workflow: Government Document Processing

```yaml
name: gov-document-processing
trigger: document.uploaded

steps:
  - id: ocr
    type: llm
    config:
      provider: dashscope
      model: qwen-vl-plus
      prompt: |
        Read this document image. Extract all text content.
        Preserve formatting and structure.
        Language: auto-detect (Vietnamese/English)
      input: ${trigger.document_image}

  - id: classify
    type: llm
    config:
      provider: dashscope
      model: qwen-max
      prompt: |
        Classify this government document into one category:
        - citizen_complaint (khieu nai)
        - land_use_request (dat dai)
        - business_license (giay phep kinh doanh)
        - construction_permit (xay dung)
        - tax_inquiry (thue)
        - general_inquiry (ho so chung)
        - legal_petition (don kien nghi)
        
        Also determine security level:
        - unclassified: public information
        - confidential: internal department use
        - secret: restricted access
        - top_secret: leadership only
        
        Return JSON: { "type": "...", "security_level": "...", "confidence": 0.0-1.0 }
      input: ${steps.ocr.output}

  - id: route
    type: condition
    branches:
      - when: ${steps.classify.output.type} == "land_use_request"
        goto: route_land
      - when: ${steps.classify.output.type} == "citizen_complaint"
        goto: route_complaint
      - when: ${steps.classify.output.type} == "business_license"
        goto: route_business
      - default:
        goto: route_general

  - id: summarize
    type: llm
    config:
      provider: dashscope
      model: qwen-max
      prompt: |
        Summarize this government document for the receiving department.
        Include:
        1. Sender information (name, ID, address)
        2. Request type and subject
        3. Key facts and dates
        4. Required actions
        5. Deadline (if any)
        6. Related regulations/laws
        
        Format as structured Vietnamese summary.
      input: ${steps.ocr.output}

  - id: update_bpms
    type: http
    config:
      method: POST
      url: ${env.BPMS_API}/api/documents/${trigger.document_id}/process
      body:
        classification: ${steps.classify.output}
        summary: ${steps.summarize.output}
        assigned_department: ${steps.route.output}
        security_level: ${steps.classify.output.security_level}
```

## Workflow: Cross-Department Consultation

```yaml
name: cross-dept-consultation
trigger: consultation.requested

steps:
  - id: prepare_brief
    type: llm
    config:
      provider: dashscope
      model: qwen-plus
      prompt: |
        Prepare a consultation brief for the target department.
        Original document summary: ${trigger.document_summary}
        Requesting department: ${trigger.from_department}
        Question/request: ${trigger.consultation_request}
        
        Format a concise brief that helps the consulting department
        respond quickly without reading the full document.
      
  - id: notify
    type: http
    config:
      method: POST
      url: ${env.BPMS_API}/api/notifications/send
      body:
        to_department: ${trigger.to_department}
        brief: ${steps.prepare_brief.output}
        document_id: ${trigger.document_id}
        priority: ${trigger.priority}
```

## Workflow: Response Draft Generation

```yaml
name: generate-response-draft
trigger: response.requested

steps:
  - id: draft
    type: llm
    config:
      provider: dashscope
      model: qwen-max
      prompt: |
        Draft an official government response letter.
        
        Original request: ${trigger.document_summary}
        Department decision: ${trigger.decision}
        Action taken: ${trigger.action_notes}
        
        Format as a formal Vietnamese government response letter.
        Include:
        - Reference number
        - Greeting
        - Summary of citizen's request
        - Department's response and decision
        - Next steps (if any)
        - Closing
        
  - id: save_draft
    type: http
    config:
      method: POST
      url: ${env.BPMS_API}/api/documents/${trigger.document_id}/response-draft
      body:
        draft: ${steps.draft.output}
        status: pending_approval
```
