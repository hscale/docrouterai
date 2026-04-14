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

## Workflow: Gas Station Permit (Multi-Department Case)

```yaml
name: gas-station-permit-processing
trigger: document.uploaded
description: |
  Full lifecycle for gas station (trạm xăng) permit applications.
  Involves 5+ departments: Sở Công Thương, PCCC, TN&MT, Xây dựng, UBND xã.
  Demonstrates cross-department routing and parallel consultation.

steps:
  - id: ocr
    type: llm
    config:
      provider: dashscope
      model: qwen-vl-plus
      prompt: |
        Read this document. Extract all text, preserve formatting.
        Language: auto-detect (Vietnamese/English)
      input: ${trigger.document_image}

  - id: classify
    type: llm
    config:
      provider: dashscope
      model: qwen-max
      prompt: |
        Classify this government document. For gas station permits,
        identify which sub-type it is:
        - business_license: Main application for trading license (Sở Công Thương)
        - construction_permit: Building permit for station structure (Phòng QLĐT)
        - land_use_request: Land zoning confirmation (Phòng TN&MT)
        - general_inquiry: Environmental impact report, PCCC report
        - citizen_complaint: Objection from residents
        - legal_petition: Policy recommendation about the case

        Also identify if this document is RELATED to an existing case.
        Look for: same applicant name, same address, same project name.

        Return JSON:
        {
          "type": "...",
          "security_level": "unclassified|confidential|secret|top_secret",
          "confidence": 0.0-1.0,
          "related_case": "gas_station_ben_luc_5" or null,
          "sub_category": "main_application|pccc|environmental|construction|land|objection"
        }
      input: ${steps.ocr.output}

  - id: memorix_search
    type: llm
    config:
      provider: memorix
      action: search
      query: ${steps.ocr.output}
      top_k: 5
      filter:
        project: docroute-ai
        tags: ["gas_station", "business_license", "xang_dau"]

  - id: case_linking
    type: condition
    description: Link to existing case if related document detected
    branches:
      - when: ${steps.classify.output.related_case} != null
        goto: link_to_case
      - default:
        goto: create_new_case

  - id: create_new_case
    type: http
    config:
      method: POST
      url: ${env.BPMS_API}/api/docroute/cases
      body:
        case_name: ${steps.classify.output.related_case}
        primary_document_id: ${trigger.document_id}
        case_type: gas_station_permit

  - id: link_to_case
    type: http
    config:
      method: POST
      url: ${env.BPMS_API}/api/docroute/cases/${steps.classify.output.related_case}/documents
      body:
        document_id: ${trigger.document_id}
        sub_category: ${steps.classify.output.sub_category}

  - id: route_by_subtype
    type: condition
    description: Route to correct department based on document sub-category
    branches:
      - when: ${steps.classify.output.sub_category} == "main_application"
        goto: route_commerce
      - when: ${steps.classify.output.sub_category} == "pccc"
        goto: route_fire_dept
      - when: ${steps.classify.output.sub_category} == "environmental"
        goto: route_environment
      - when: ${steps.classify.output.sub_category} == "construction"
        goto: route_construction
      - when: ${steps.classify.output.sub_category} == "land"
        goto: route_land
      - when: ${steps.classify.output.sub_category} == "objection"
        goto: route_complaint
      - default:
        goto: route_general

  - id: route_commerce
    type: action
    config:
      action: docroute.autoRoute
      target_department: Sở Công Thương
      priority: high
      requires_approval: true
      approver_role: EDITOR

  - id: route_fire_dept
    type: action
    config:
      action: docroute.autoRoute
      target_department: Phòng CS PCCC
      priority: normal

  - id: route_environment
    type: action
    config:
      action: docroute.autoRoute
      target_department: Sở TN&MT
      priority: normal

  - id: route_construction
    type: action
    config:
      action: docroute.autoRoute
      target_department: Phòng QLĐT
      priority: normal
      # Blocked until PCCC + Environmental approvals are in
      blocked_by: [pccc_approval, environmental_approval]

  - id: route_land
    type: action
    config:
      action: docroute.autoRoute
      target_department: Phòng TN&MT
      priority: normal

  - id: route_complaint
    type: action
    config:
      action: docroute.autoRoute
      target_department: UBND Xã
      priority: high
      # Citizen objections escalated for dialogue
      additional_notification: Chủ đầu tư

  - id: summarize
    type: llm
    config:
      provider: dashscope
      model: qwen-max
      prompt: |
        Summarize this gas station permit document for the receiving department.
        Include:
        1. Applicant: name, CCCD, contact
        2. Project: Trạm xăng dầu Bến Lức số 5
        3. This document's role in the permit process
        4. Key data points (measurements, capacities, dates)
        5. Required actions from this department
        6. Dependencies on other departments
        7. Deadline (if any)

        Also note: what other documents in this case are still pending?
        Format as structured Vietnamese summary.
      input: ${steps.ocr.output}

  - id: case_progress_check
    type: http
    config:
      method: GET
      url: ${env.BPMS_API}/api/docroute/cases/${steps.classify.output.related_case}/progress
    description: |
      Check if all required documents for gas station permit are complete:
      ☐ Đơn xin cấp phép kinh doanh (Sở Công Thương)
      ☐ Biên bản thẩm duyệt PCCC
      ☐ Báo cáo ĐTM (Sở TN&MT)
      ☐ Đơn xin GPXD (Phòng QLĐT)
      ☐ Xác nhận quy hoạch đất (Phòng TN&MT)
      ☐ Ý kiến người dân (nếu có)

  - id: notify_progress
    type: action
    config:
      action: docroute.notifyDepartment
      priority: normal
      include_case_progress: true
      message_template: |
        Hồ sơ trạm xăng ${case_name}: ${completed}/${total} tài liệu đã xử lý.
        Tài liệu mới: ${document_title} — đã gửi đến ${target_department}.

  - id: memorix_store
    type: action
    config:
      action: docroute.memorixStore
      include_summary: true
      tags: ["gas_station", "xang_dau", "ben_luc", "${steps.classify.output.sub_category}"]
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
