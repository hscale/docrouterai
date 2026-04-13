import { useState, useEffect, useCallback, useRef } from 'react'
import { API_URL, getValidToken } from '../graphql/client'
import {
  IconUpload, IconFileText, IconShieldCheck, IconRouter,
  IconClock, IconRefresh, IconFilter, IconCheck, IconX,
  IconArrowRight, IconEye, IconBrain, IconEdit, IconHistory
} from '@tabler/icons-react'

interface ProcessingStep {
  name: string
  status: string
  started_at?: string
  ended_at?: string
  duration?: string
  result?: string
  error?: string
}

interface Document {
  id: string
  workspace_id: string
  file_name: string
  file_path: string
  file_type: string
  file_size: number
  document_type: string
  security_level: string
  ai_confidence: number
  ai_summary: string
  assigned_department: string
  extracted_text: string
  status: string
  processing_steps: ProcessingStep[]
  error_message: string
  created_at: string
  updated_at: string
  completed_at?: string
}

const SECURITY_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  unclassified: { bg: 'var(--success-bg)', text: 'var(--success-text)', label: 'Công khai' },
  confidential: { bg: 'var(--warning-bg)', text: 'var(--warning-text)', label: 'Mật' },
  secret:       { bg: 'var(--purple-bg)',   text: 'var(--purple-text)',  label: 'Tối mật' },
  top_secret:   { bg: 'var(--error-bg)',   text: 'var(--error-text)',  label: 'Tuyệt mật' },
}

const DOC_TYPE_LABELS: Record<string, string> = {
  citizen_complaint: 'Khiếu nại công dân',
  land_use_request: 'Yêu cầu đất đai',
  business_license: 'Giấy phép kinh doanh',
  construction_permit: 'Giấy phép xây dựng',
  tax_inquiry: 'Thuế',
  legal_petition: 'Kiến nghị pháp lý',
  general_inquiry: 'Hồ sơ chung',
}

const STEP_LABELS: Record<string, string> = {
  ocr: 'OCR / Trích xuất văn bản',
  classify: 'Phân loại tài liệu',
  route: 'Định tuyến phòng ban',
  summarize: 'Tóm tắt nội dung',
}

async function apiFetch(path: string, options: RequestInit = {}) {
  const token = await getValidToken()
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || res.statusText)
  }
  return res.json()
}

// ─── Upload Zone ────────────────────────────────────────────

function UploadZone({ onUploaded }: { onUploaded: (doc: Document) => void }) {
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFiles = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return
    const file = files[0]
    setUploading(true)
    setError('')

    try {
      const form = new FormData()
      form.append('file', file)

      const token = await getValidToken()
      const res = await fetch(`${API_URL}/docroute/upload`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      })
      if (!res.ok) {
        const text = await res.text()
        throw new Error(text || res.statusText)
      }
      const doc = await res.json()
      onUploaded(doc)
    } catch (e: any) {
      setError(e.message || 'Upload failed')
    } finally {
      setUploading(false)
    }
  }, [onUploaded])

  return (
    <div
      onDragOver={e => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={e => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files) }}
      onClick={() => inputRef.current?.click()}
      style={{
        border: `2px dashed ${dragging ? 'var(--primary)' : 'var(--border)'}`,
        borderRadius: 12,
        padding: '48px 24px',
        textAlign: 'center',
        cursor: 'pointer',
        background: dragging ? 'var(--primary-light)' : 'var(--bg-card)',
        transition: 'all 0.2s',
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,.webp,.txt"
        style={{ display: 'none' }}
        onChange={e => handleFiles(e.target.files)}
      />
      {uploading ? (
        <div style={{ color: 'var(--primary)' }}>
          <IconRefresh size={48} style={{ animation: 'spin 1s linear infinite' }} />
          <p style={{ marginTop: 12, fontSize: 14 }}>Uploading & processing...</p>
        </div>
      ) : (
        <>
          <IconUpload size={48} color="var(--text-light)" />
          <p style={{ marginTop: 12, fontSize: 14, color: 'var(--text)' }}>
            Kéo thả tài liệu vào đây hoặc nhấp để chọn file
          </p>
          <p style={{ fontSize: 12, color: 'var(--text-light)', marginTop: 4 }}>
            PDF, JPG, PNG (tối đa 50MB)
          </p>
        </>
      )}
      {error && <p style={{ color: 'var(--error-text)', fontSize: 12, marginTop: 8 }}>{error}</p>}
    </div>
  )
}

// ─── Security Badge ─────────────────────────────────────────

function SecurityBadge({ level }: { level: string }) {
  const info = SECURITY_COLORS[level] || SECURITY_COLORS.unclassified
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600,
      background: info.bg, color: info.text,
    }}>
      <IconShieldCheck size={12} />
      {info.label}
    </span>
  )
}

// ─── Document Type Badge ────────────────────────────────────

function DocTypeBadge({ type }: { type: string }) {
  const label = DOC_TYPE_LABELS[type] || type
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 500,
      background: 'var(--info-bg)', color: 'var(--info-text)',
    }}>
      <IconFileText size={12} />
      {label}
    </span>
  )
}

// ─── Processing Timeline ────────────────────────────────────

function ProcessingTimeline({ steps }: { steps: ProcessingStep[] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {steps.map((step, i) => {
        const label = STEP_LABELS[step.name] || step.name
        const isCompleted = step.status === 'completed'
        const isFailed = step.status === 'failed'
        const isProcessing = step.status === 'processing'
        const isSkipped = step.status === 'skipped'

        return (
          <div key={i} style={{
            display: 'flex', alignItems: 'flex-start', gap: 12,
            padding: '8px 12px', borderRadius: 8,
            background: 'var(--bg)',
            border: `1px solid ${isFailed ? 'var(--error-border)' : 'var(--border)'}`,
          }}>
            <div style={{
              width: 24, height: 24, borderRadius: '50%',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexShrink: 0, marginTop: 2,
              background: isCompleted ? 'var(--success-bg)' :
                          isFailed ? 'var(--error-bg)' :
                          isProcessing ? 'var(--warning-bg)' : 'var(--neutral-bg)',
            }}>
              {isCompleted && <IconCheck size={14} color="var(--success-text)" />}
              {isFailed && <IconX size={14} color="var(--error-text)" />}
              {isProcessing && <IconRefresh size={14} color="var(--warning-text)" style={{ animation: 'spin 1s linear infinite' }} />}
              {isSkipped && <IconArrowRight size={14} color="var(--text-light)" />}
              {step.status === 'pending' && <IconClock size={14} color="var(--text-light)" />}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text)' }}>{label}</div>
              {step.result && <div style={{ fontSize: 11, color: 'var(--text-light)', marginTop: 2 }}>{step.result}</div>}
              {step.error && <div style={{ fontSize: 11, color: 'var(--error-text)', marginTop: 2 }}>{step.error}</div>}
              {step.duration && <div style={{ fontSize: 10, color: 'var(--text-light)', marginTop: 2 }}>{step.duration}</div>}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ─── Document Detail Panel ──────────────────────────────────

interface SimilarCase {
  memory_id: string
  text: string
  score: number
  title: string
  topic_key: string
  created_at: string
  tags: string[]
}

function DocumentDetail({ doc, onBack, onDocUpdated }: { doc: Document; onBack: () => void; onDocUpdated: (d: Document) => void }) {
  const [similarCases, setSimilarCases] = useState<SimilarCase[]>([])
  const [loadingSimilar, setLoadingSimilar] = useState(false)
  const [correcting, setCorrecting] = useState(false)
  const [correctionSaved, setCorrectionSaved] = useState(false)
  const [editType, setEditType] = useState(doc.document_type)
  const [editSecurity, setEditSecurity] = useState(doc.security_level)

  // Load similar cases from Memorix
  useEffect(() => {
    if (doc.status !== 'completed') return
    setLoadingSimilar(true)
    apiFetch(`/docroute/documents/${doc.id}/similar`)
      .then(data => setSimilarCases(data.similar || []))
      .catch(() => {})
      .finally(() => setLoadingSimilar(false))
  }, [doc.id, doc.status])

  const handleCorrection = async () => {
    if (editType === doc.document_type && editSecurity === doc.security_level) {
      setCorrecting(false)
      return
    }
    try {
      const result = await apiFetch(`/docroute/documents/${doc.id}/correct`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document_type: editType, security_level: editSecurity }),
      })
      setCorrectionSaved(true)
      setCorrecting(false)
      if (result.document) onDocUpdated(result.document)
      setTimeout(() => setCorrectionSaved(false), 5000)
    } catch (e) {
      console.error('Correction failed:', e)
    }
  }

  return (
    <div>
      <button onClick={onBack} style={{
        background: 'none', border: 'none', color: 'var(--primary)',
        cursor: 'pointer', fontSize: 13, marginBottom: 16, padding: 0,
      }}>
        ← Quay lại danh sách
      </button>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        {/* Left: Document info + Summary */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* File info card */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <h3 style={{ fontSize: 14, fontWeight: 600 }}>{doc.file_name}</h3>
              {doc.status === 'completed' && !correcting && (
                <button onClick={() => setCorrecting(true)} style={{
                  display: 'flex', alignItems: 'center', gap: 4,
                  padding: '4px 8px', borderRadius: 4, fontSize: 11,
                  border: '1px solid var(--border)', background: 'var(--bg)',
                  color: 'var(--text-light)', cursor: 'pointer',
                }}>
                  <IconEdit size={12} /> Chỉnh sửa phân loại
                </button>
              )}
            </div>

            {correcting ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
                <label style={{ fontSize: 11, color: 'var(--text-light)' }}>Loại tài liệu:</label>
                <select value={editType} onChange={e => setEditType(e.target.value)} style={{
                  padding: '6px 10px', borderRadius: 6, fontSize: 12,
                  border: '1px solid var(--border)', background: 'var(--bg-input)', color: 'var(--text)',
                }}>
                  {Object.entries(DOC_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <label style={{ fontSize: 11, color: 'var(--text-light)' }}>Mức bảo mật:</label>
                <select value={editSecurity} onChange={e => setEditSecurity(e.target.value)} style={{
                  padding: '6px 10px', borderRadius: 6, fontSize: 12,
                  border: '1px solid var(--border)', background: 'var(--bg-input)', color: 'var(--text)',
                }}>
                  {Object.entries(SECURITY_COLORS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
                <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                  <button onClick={handleCorrection} style={{
                    padding: '6px 16px', borderRadius: 6, fontSize: 12, fontWeight: 500,
                    border: 'none', background: 'var(--primary)', color: 'var(--text-on-primary)', cursor: 'pointer',
                  }}>
                    Lưu & Học
                  </button>
                  <button onClick={() => setCorrecting(false)} style={{
                    padding: '6px 12px', borderRadius: 6, fontSize: 12,
                    border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', cursor: 'pointer',
                  }}>
                    Hủy
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                {doc.document_type && <DocTypeBadge type={doc.document_type} />}
                <SecurityBadge level={doc.security_level} />
                {doc.ai_confidence > 0 && (
                  <span style={{
                    fontSize: 11, padding: '2px 8px', borderRadius: 4,
                    background: 'var(--purple-bg)', color: 'var(--purple-text)',
                  }}>
                    {Math.round(doc.ai_confidence * 100)}% confidence
                  </span>
                )}
              </div>
            )}

            {correctionSaved && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 6, padding: '8px 12px', borderRadius: 6,
                background: 'var(--success-bg)', color: 'var(--success-text)', fontSize: 12, marginBottom: 8,
              }}>
                <IconBrain size={14} /> Hệ thống đã học từ chỉnh sửa này. Lần sau sẽ chính xác hơn.
              </div>
            )}

            {doc.assigned_department && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text)' }}>
                <IconRouter size={16} color="var(--primary)" />
                <span style={{ fontWeight: 500 }}>{doc.assigned_department}</span>
              </div>
            )}
            <div style={{ fontSize: 11, color: 'var(--text-light)', marginTop: 8 }}>
              {(doc.file_size / 1024).toFixed(1)} KB | {doc.file_type.toUpperCase()} | {new Date(doc.created_at).toLocaleString('vi-VN')}
            </div>
          </div>

          {/* AI Summary */}
          {doc.ai_summary && (
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, padding: 16 }}>
              <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                <IconFileText size={16} />
                Tóm tắt AI
              </h3>
              <div style={{ fontSize: 13, lineHeight: 1.6, color: 'var(--text)', whiteSpace: 'pre-wrap' }}>
                {doc.ai_summary}
              </div>
            </div>
          )}

          {/* View original file */}
          <a
            href={`${API_URL}/docroute/documents/${doc.id}/file`}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              padding: '8px 16px', borderRadius: 6,
              background: 'var(--primary)', color: 'var(--text-on-primary)',
              fontSize: 13, fontWeight: 500, textDecoration: 'none',
              width: 'fit-content',
            }}
          >
            <IconEye size={16} /> Xem tài liệu gốc
          </a>
        </div>

        {/* Right column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Processing Timeline */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, padding: 16 }}>
            <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
              <IconClock size={16} />
              Quá trình xử lý AI
            </h3>
            <ProcessingTimeline steps={doc.processing_steps || []} />
          </div>

          {/* Similar Cases from Memorix */}
          {doc.status === 'completed' && (
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, padding: 16 }}>
              <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                <IconBrain size={16} />
                Hồ sơ tương tự (Trí nhớ tổ chức)
              </h3>
              {loadingSimilar ? (
                <div style={{ fontSize: 12, color: 'var(--text-light)' }}>Đang tìm kiếm...</div>
              ) : similarCases.length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--text-light)' }}>
                  Chưa có hồ sơ tương tự. Hệ thống sẽ học dần theo thời gian.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {similarCases.map((sc) => (
                    <div key={sc.memory_id} style={{
                      padding: '8px 12px', borderRadius: 6,
                      background: 'var(--bg)', border: '1px solid var(--border)',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text)' }}>{sc.title || 'Hồ sơ trước'}</span>
                        <span style={{
                          fontSize: 10, padding: '1px 6px', borderRadius: 4,
                          background: sc.score > 0.5 ? 'var(--success-bg)' : 'var(--info-bg)',
                          color: sc.score > 0.5 ? 'var(--success-text)' : 'var(--info-text)',
                        }}>
                          {Math.round(sc.score * 100)}% giống
                        </span>
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-light)', lineHeight: 1.4 }}>
                        {sc.text.substring(0, 150)}...
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--text-light)', marginTop: 4 }}>
                        <IconHistory size={10} /> {new Date(sc.created_at).toLocaleDateString('vi-VN')}
                        {sc.tags?.includes('correction') && (
                          <span style={{ marginLeft: 8, color: 'var(--warning-text)' }}>Đã chỉnh sửa</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Document List ──────────────────────────────────────────

function DocumentList({ documents, onSelect }: { documents: Document[]; onSelect: (doc: Document) => void }) {
  if (documents.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-light)' }}>
        <IconFileText size={48} />
        <p style={{ marginTop: 12 }}>Chưa có tài liệu nào. Tải lên tài liệu đầu tiên.</p>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {documents.map(doc => (
        <div
          key={doc.id}
          onClick={() => onSelect(doc)}
          style={{
            display: 'flex', alignItems: 'center', gap: 12,
            padding: '12px 16px', borderRadius: 8,
            background: 'var(--bg-card)', border: '1px solid var(--border)',
            cursor: 'pointer', transition: 'border-color 0.2s',
          }}
          onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--primary)')}
          onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--border)')}
        >
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text)', marginBottom: 4 }}>
              {doc.file_name}
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {doc.document_type && <DocTypeBadge type={doc.document_type} />}
              <SecurityBadge level={doc.security_level} />
            </div>
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            {doc.assigned_department && (
              <div style={{ fontSize: 12, color: 'var(--text)', marginBottom: 4 }}>
                {doc.assigned_department}
              </div>
            )}
            <StatusBadge status={doc.status} />
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-light)', flexShrink: 0, width: 80, textAlign: 'right' }}>
            {new Date(doc.created_at).toLocaleDateString('vi-VN')}
          </div>
        </div>
      ))}
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, { bg: string; text: string; label: string }> = {
    pending:    { bg: 'var(--neutral-bg)', text: 'var(--neutral-text)', label: 'Chờ xử lý' },
    processing: { bg: 'var(--warning-bg)', text: 'var(--warning-text)', label: 'Đang xử lý' },
    completed:  { bg: 'var(--success-bg)', text: 'var(--success-text)', label: 'Hoàn thành' },
    failed:     { bg: 'var(--error-bg)',   text: 'var(--error-text)',   label: 'Lỗi' },
  }
  const s = styles[status] || styles.pending
  return (
    <span style={{
      fontSize: 10, padding: '2px 6px', borderRadius: 4,
      background: s.bg, color: s.text, fontWeight: 500,
    }}>
      {s.label}
    </span>
  )
}

// ─── Main Page ──────────────────────────────────────────────

export default function DocRoutePage() {
  const [documents, setDocuments] = useState<Document[]>([])
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null)
  const [securityFilter, setSecurityFilter] = useState('')
  const [loading, setLoading] = useState(true)

  const hasProcessing = documents.some(d => d.status === 'pending' || d.status === 'processing')

  const loadDocuments = useCallback(async () => {
    try {
      const params = new URLSearchParams()
      if (securityFilter) params.set('security_level', securityFilter)
      const data = await apiFetch(`/docroute/documents?${params}`)
      setDocuments(data.documents || [])
    } catch (e) {
      console.error('Failed to load documents:', e)
    } finally {
      setLoading(false)
    }
  }, [securityFilter])

  useEffect(() => {
    loadDocuments()
  }, [loadDocuments])

  // Only poll list when documents are still processing and detail view is closed
  useEffect(() => {
    if (!hasProcessing || selectedDoc) return
    const interval = setInterval(loadDocuments, 3000)
    return () => clearInterval(interval)
  }, [hasProcessing, selectedDoc, loadDocuments])

  // Poll selected doc while it's processing
  useEffect(() => {
    if (!selectedDoc || selectedDoc.status === 'completed' || selectedDoc.status === 'failed') return
    const interval = setInterval(async () => {
      try {
        const doc = await apiFetch(`/docroute/documents/${selectedDoc.id}`)
        setSelectedDoc(doc)
      } catch {}
    }, 2000)
    return () => clearInterval(interval)
  }, [selectedDoc?.id, selectedDoc?.status])

  const handleUploaded = (doc: Document) => {
    setDocuments(prev => [doc, ...prev])
    setSelectedDoc(doc)
  }

  if (selectedDoc) {
    return (
      <div style={{ padding: '0 0 32px' }}>
        <DocumentDetail
          doc={selectedDoc}
          onBack={() => { setSelectedDoc(null); loadDocuments() }}
          onDocUpdated={(d) => setSelectedDoc(d)}
        />
      </div>
    )
  }

  return (
    <div style={{ padding: '0 0 32px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
          <IconRouter size={24} />
          DocRoute AI
        </h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <IconFilter size={16} color="var(--text-light)" />
          <select
            value={securityFilter}
            onChange={e => setSecurityFilter(e.target.value)}
            style={{
              padding: '6px 10px', borderRadius: 6, fontSize: 12,
              border: '1px solid var(--border)', background: 'var(--bg-input)',
              color: 'var(--text)',
            }}
          >
            <option value="">Tất cả mức bảo mật</option>
            <option value="unclassified">Công khai</option>
            <option value="confidential">Mật</option>
            <option value="secret">Tối mật</option>
            <option value="top_secret">Tuyệt mật</option>
          </select>
          <button
            onClick={loadDocuments}
            style={{
              display: 'flex', alignItems: 'center', gap: 4,
              padding: '6px 12px', borderRadius: 6, fontSize: 12,
              border: '1px solid var(--border)', background: 'var(--bg-card)',
              color: 'var(--text)', cursor: 'pointer',
            }}
          >
            <IconRefresh size={14} /> Làm mới
          </button>
        </div>
      </div>

      <UploadZone onUploaded={handleUploaded} />

      <div style={{ marginTop: 24 }}>
        <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: 'var(--text-heading)' }}>
          Tài liệu đã xử lý ({documents.length})
        </h3>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-light)' }}>Loading...</div>
        ) : (
          <DocumentList documents={documents} onSelect={setSelectedDoc} />
        )}
      </div>
    </div>
  )
}
