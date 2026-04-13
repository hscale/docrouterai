import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { API_URL, getValidToken } from '../graphql/client'
import {
  IconUpload, IconFileText, IconShieldCheck, IconRouter,
  IconClock, IconRefresh, IconFilter, IconCheck, IconX,
  IconArrowRight, IconEye, IconBrain, IconEdit, IconHistory,
  IconChartBar, IconTopologyRing, IconDatabase, IconActivity,
  IconBuildingCommunity, IconTimeline
} from '@tabler/icons-react'

// ─── Types ─────────────────────────────────────────────────

interface ProcessingStep {
  name: string; status: string; started_at?: string; ended_at?: string
  duration?: string; result?: string; error?: string
}
interface WorkflowNode {
  id: string; type: string; label: string; status: string; duration?: string
  position: { x: number; y: number }
}
interface WorkflowEdge { id: string; source: string; target: string }
interface WorkflowExecution {
  workflow_id?: string; workflow_name?: string; status?: string
  current_node?: string; nodes?: WorkflowNode[]; edges?: WorkflowEdge[]
}
interface Document {
  id: string; workspace_id: string; file_name: string; file_path: string
  file_type: string; file_size: number; document_type: string
  security_level: string; ai_confidence: number; ai_summary: string
  assigned_department: string; extracted_text: string; status: string
  processing_steps: ProcessingStep[]; error_message: string
  workflow_execution?: WorkflowExecution
  created_at: string; updated_at: string; completed_at?: string
}
interface DashboardStats {
  total_documents: number; completed_count: number; failed_count: number
  processing_count: number; avg_processing_ms: number; total_corrections: number
  memorix_memories: number; by_type: Record<string, number>
  by_security: Record<string, number>; by_department: Record<string, number>
  by_status: Record<string, number>; avg_confidence: number
}
interface GraphNode {
  id: string; label: string; type: string; color?: string; size?: number
}
interface GraphEdge {
  source: string; target: string; label: string; weight?: number
}
interface MemorixGraph {
  nodes: GraphNode[]; edges: GraphEdge[]
  stats: { total_memories: number; total_corrections: number; total_documents: number; clusters: number }
}
interface SimilarCase {
  memory_id: string; text: string; score: number; title: string
  topic_key: string; created_at: string; tags: string[]
}

// ─── Constants ─────────────────────────────────────────────

const SECURITY_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  unclassified: { bg: 'var(--success-bg)', text: 'var(--success-text)', label: 'Công khai' },
  confidential: { bg: 'var(--warning-bg)', text: 'var(--warning-text)', label: 'Mật' },
  secret:       { bg: 'var(--purple-bg)',   text: 'var(--purple-text)',  label: 'Tối mật' },
  top_secret:   { bg: 'var(--error-bg)',   text: 'var(--error-text)',  label: 'Tuyệt mật' },
}
const DOC_TYPE_LABELS: Record<string, string> = {
  citizen_complaint: 'Khiếu nại', land_use_request: 'Đất đai',
  business_license: 'Giấy phép KD', construction_permit: 'Xây dựng',
  tax_inquiry: 'Thuế', legal_petition: 'Kiến nghị', general_inquiry: 'Hồ sơ chung',
}
const DOC_TYPE_COLORS: Record<string, string> = {
  citizen_complaint: '#ef4444', land_use_request: '#22c55e',
  business_license: '#3b82f6', construction_permit: '#f59e0b',
  tax_inquiry: '#8b5cf6', legal_petition: '#ec4899', general_inquiry: '#6366f1',
}
const STEP_LABELS: Record<string, string> = {
  ocr: 'OCR / Trích xuất', classify: 'Phân loại AI',
  route: 'Định tuyến', summarize: 'Tóm tắt AI',
}

type TabId = 'documents' | 'workflows' | 'memorix' | 'models'

async function apiFetch(path: string, options: RequestInit = {}) {
  const token = await getValidToken()
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { ...(options.headers || {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  })
  if (!res.ok) { const text = await res.text(); throw new Error(text || res.statusText) }
  return res.json()
}

// ─── Stats Dashboard Bar ───────────────────────────────────

function StatsDashboard({ stats }: { stats: DashboardStats | null }) {
  if (!stats) return null
  const avgSec = stats.avg_processing_ms > 0 ? (stats.avg_processing_ms / 1000).toFixed(1) : '—'
  const avgConf = stats.avg_confidence > 0 ? Math.round(stats.avg_confidence * 100) : 0
  const cards = [
    { label: 'Tổng tài liệu', value: stats.total_documents, color: '#3b82f6', icon: IconFileText },
    { label: 'Hoàn thành', value: stats.completed_count, color: '#22c55e', icon: IconCheck },
    { label: 'Đang xử lý', value: stats.processing_count, color: '#f59e0b', icon: IconRefresh },
    { label: 'TB xử lý', value: `${avgSec}s`, color: '#8b5cf6', icon: IconClock },
    { label: 'Độ chính xác', value: `${avgConf}%`, color: '#06b6d4', icon: IconActivity },
    { label: 'Memorix', value: stats.memorix_memories, color: '#ec4899', icon: IconBrain },
    { label: 'Chỉnh sửa', value: stats.total_corrections, color: '#f59e0b', icon: IconEdit },
  ]
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 10, marginBottom: 16 }}>
      {cards.map(c => (
        <div key={c.label} style={{
          background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8,
          padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 10,
        }}>
          <div style={{ width: 32, height: 32, borderRadius: 6, background: c.color + '18',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <c.icon size={16} color={c.color} />
          </div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>{c.value}</div>
            <div style={{ fontSize: 10, color: 'var(--text-light)' }}>{c.label}</div>
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── Type Distribution Chart ───────────────────────────────

function TypeDistribution({ stats }: { stats: DashboardStats | null }) {
  if (!stats || !stats.by_type) return null
  const total = Object.values(stats.by_type).reduce((a, b) => a + b, 0) || 1
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, padding: 14 }}>
      <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
        <IconChartBar size={14} /> Phân bố loại tài liệu
      </div>
      {Object.entries(stats.by_type).map(([type, count]) => (
        <div key={type} style={{ marginBottom: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 2 }}>
            <span style={{ color: 'var(--text)' }}>{DOC_TYPE_LABELS[type] || type}</span>
            <span style={{ color: 'var(--text-light)' }}>{count}</span>
          </div>
          <div style={{ height: 6, borderRadius: 3, background: 'var(--border)', overflow: 'hidden' }}>
            <div style={{ height: '100%', borderRadius: 3, width: `${(count / total) * 100}%`,
              background: DOC_TYPE_COLORS[type] || '#6366f1', transition: 'width 0.5s' }} />
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── Department Load Chart ─────────────────────────────────

function DepartmentLoad({ stats }: { stats: DashboardStats | null }) {
  if (!stats || !stats.by_department) return null
  const total = Object.values(stats.by_department).reduce((a, b) => a + b, 0) || 1
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, padding: 14 }}>
      <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
        <IconBuildingCommunity size={14} /> Phòng ban
      </div>
      {Object.entries(stats.by_department).filter(([k]) => k !== 'Unassigned').map(([dept, count]) => (
        <div key={dept} style={{ marginBottom: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 2 }}>
            <span style={{ color: 'var(--text)' }}>{dept}</span>
            <span style={{ color: 'var(--text-light)' }}>{count} ({Math.round((count / total) * 100)}%)</span>
          </div>
          <div style={{ height: 6, borderRadius: 3, background: 'var(--border)', overflow: 'hidden' }}>
            <div style={{ height: '100%', borderRadius: 3, width: `${(count / total) * 100}%`,
              background: '#3b82f6', transition: 'width 0.5s' }} />
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── Workflow Visualization (SVG) ──────────────────────────

function WorkflowVisualization({ execution }: { execution?: WorkflowExecution | null }) {
  if (!execution?.nodes?.length) {
    return (
      <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-light)', fontSize: 12 }}>
        <IconTimeline size={32} style={{ opacity: 0.5 }} />
        <div style={{ marginTop: 8 }}>Tải lên tài liệu để xem quy trình DuraDX</div>
      </div>
    )
  }

  const nodes = execution.nodes
  const edges = execution.edges || []

  // Auto-layout: horizontal with spacing
  const nodeWidth = 120; const nodeHeight = 50; const gapX = 40
  const totalWidth = nodes.length * (nodeWidth + gapX)
  const svgWidth = Math.max(totalWidth, 600)
  const svgHeight = 120

  const nodePositions = nodes.map((_, i) => ({
    x: 20 + i * (nodeWidth + gapX), y: 30,
  }))

  const statusColors: Record<string, { fill: string; stroke: string; text: string }> = {
    completed: { fill: '#dcfce7', stroke: '#22c55e', text: '#16a34a' },
    running:   { fill: '#fef3c7', stroke: '#f59e0b', text: '#d97706' },
    failed:    { fill: '#fef2f2', stroke: '#ef4444', text: '#dc2626' },
    pending:   { fill: '#f1f5f9', stroke: '#94a3b8', text: '#64748b' },
    skipped:   { fill: '#f1f5f9', stroke: '#cbd5e1', text: '#94a3b8' },
  }

  return (
    <div style={{ overflowX: 'auto', padding: '4px 0' }}>
      <svg width={svgWidth} height={svgHeight} viewBox={`0 0 ${svgWidth} ${svgHeight}`}>
        {/* Edges */}
        {edges.map(edge => {
          const si = nodes.findIndex(n => n.id === edge.source)
          const ti = nodes.findIndex(n => n.id === edge.target)
          if (si < 0 || ti < 0) return null
          const sx = nodePositions[si].x + nodeWidth
          const sy = nodePositions[si].y + nodeHeight / 2
          const tx = nodePositions[ti].x
          const ty = nodePositions[ti].y + nodeHeight / 2
          const sourceCompleted = nodes[si].status === 'completed'
          return (
            <g key={edge.id}>
              <line x1={sx} y1={sy} x2={tx} y2={ty}
                stroke={sourceCompleted ? '#22c55e' : '#cbd5e1'} strokeWidth={2}
                markerEnd="url(#arrow)" />
              {sourceCompleted && (
                <circle r={3} fill="#22c55e">
                  <animateMotion dur="1s" repeatCount="indefinite"
                    path={`M${sx},${sy} L${tx},${ty}`} />
                </circle>
              )}
            </g>
          )
        })}
        <defs>
          <marker id="arrow" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
            <path d="M0,0 L8,3 L0,6" fill="#94a3b8" />
          </marker>
        </defs>
        {/* Nodes */}
        {nodes.map((node, i) => {
          const pos = nodePositions[i]
          const sc = statusColors[node.status] || statusColors.pending
          const isRunning = node.status === 'running'
          return (
            <g key={node.id}>
              {isRunning && (
                <rect x={pos.x - 2} y={pos.y - 2} width={nodeWidth + 4} height={nodeHeight + 4}
                  rx={10} fill="none" stroke={sc.stroke} strokeWidth={2} opacity={0.5}>
                  <animate attributeName="opacity" values="0.5;1;0.5" dur="1.5s" repeatCount="indefinite" />
                </rect>
              )}
              <rect x={pos.x} y={pos.y} width={nodeWidth} height={nodeHeight}
                rx={8} fill={sc.fill} stroke={sc.stroke} strokeWidth={1.5} />
              <text x={pos.x + nodeWidth / 2} y={pos.y + 20} textAnchor="middle"
                fontSize={10} fontWeight={600} fill={sc.text}>{node.label}</text>
              <text x={pos.x + nodeWidth / 2} y={pos.y + 34} textAnchor="middle"
                fontSize={8} fill={sc.text} opacity={0.7}>
                {node.status === 'completed' ? (node.duration || 'Done') :
                 node.status === 'running' ? 'Running...' :
                 node.status === 'failed' ? 'Failed' :
                 node.status === 'skipped' ? 'Skipped' : 'Pending'}
              </text>
              {node.status === 'completed' && (
                <circle cx={pos.x + nodeWidth - 6} cy={pos.y + 6} r={6} fill="#22c55e">
                  <text x={pos.x + nodeWidth - 6} y={pos.y + 9} textAnchor="middle" fontSize={8} fill="white">✓</text>
                </circle>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}

// ─── Memorix Knowledge Graph (SVG) ────────────────────────

function MemorixKnowledgeGraph({ graph }: { graph: MemorixGraph | null }) {
  if (!graph || graph.nodes.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-light)' }}>
        <IconTopologyRing size={48} style={{ opacity: 0.3 }} />
        <p style={{ marginTop: 12, fontSize: 13 }}>Chưa có dữ liệu. Tải lên và xử lý tài liệu để xây dựng đồ thị tri thức.</p>
      </div>
    )
  }

  // Simple force-directed layout simulation
  const width = 700; const height = 450
  const nodeMap = new Map<string, { x: number; y: number; node: GraphNode }>()

  // Position nodes by type
  const deptNodes = graph.nodes.filter(n => n.type === 'department')
  const typeNodes = graph.nodes.filter(n => n.type === 'doc_type')
  const docNodes = graph.nodes.filter(n => n.type === 'document')
  const corrNodes = graph.nodes.filter(n => n.type === 'correction')

  // Center ring for departments
  deptNodes.forEach((n, i) => {
    const angle = (i / Math.max(deptNodes.length, 1)) * Math.PI * 2 - Math.PI / 2
    nodeMap.set(n.id, { x: width / 2 + Math.cos(angle) * 120, y: height / 2 + Math.sin(angle) * 120, node: n })
  })
  // Inner ring for doc types
  typeNodes.forEach((n, i) => {
    const angle = (i / Math.max(typeNodes.length, 1)) * Math.PI * 2 - Math.PI / 2
    nodeMap.set(n.id, { x: width / 2 + Math.cos(angle) * 60, y: height / 2 + Math.sin(angle) * 60, node: n })
  })
  // Outer scatter for documents
  docNodes.forEach((n, i) => {
    const angle = (i / Math.max(docNodes.length, 1)) * Math.PI * 2 + 0.3
    const r = 180 + (i % 3) * 20
    nodeMap.set(n.id, { x: width / 2 + Math.cos(angle) * r, y: height / 2 + Math.sin(angle) * r, node: n })
  })
  // Corrections near outer ring
  corrNodes.forEach((n, i) => {
    const angle = (i / Math.max(corrNodes.length, 1)) * Math.PI * 2 + 1.5
    nodeMap.set(n.id, { x: width / 2 + Math.cos(angle) * 150, y: height / 2 + Math.sin(angle) * 150, node: n })
  })

  return (
    <div>
      {/* Graph stats bar */}
      <div style={{ display: 'flex', gap: 16, marginBottom: 12, fontSize: 11, color: 'var(--text-light)' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#3b82f6' }} />
          Phòng ban: {deptNodes.length}
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e' }} />
          Loại tài liệu: {typeNodes.length}
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#6366f1' }} />
          Tài liệu: {graph.stats.total_documents}
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#f59e0b' }} />
          Chỉnh sửa: {graph.stats.total_corrections}
        </span>
      </div>

      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}
        style={{ background: 'var(--bg)', borderRadius: 8, border: '1px solid var(--border)' }}>
        {/* Edges */}
        {graph.edges.map((edge, i) => {
          const s = nodeMap.get(edge.source); const t = nodeMap.get(edge.target)
          if (!s || !t) return null
          const isCorrection = edge.label === 'corrected_to'
          return (
            <line key={i} x1={s.x} y1={s.y} x2={t.x} y2={t.y}
              stroke={isCorrection ? '#f59e0b' : '#e2e8f0'} strokeWidth={isCorrection ? 1.5 : 0.8}
              strokeDasharray={isCorrection ? '4,2' : 'none'} opacity={0.6} />
          )
        })}
        {/* Nodes */}
        {Array.from(nodeMap.values()).map(({ x, y, node }) => {
          const r = node.type === 'department' ? 18 : node.type === 'doc_type' ? 14 :
                    node.type === 'correction' ? 10 : 8
          const color = node.color || (node.type === 'document' ? '#6366f1' : '#94a3b8')
          return (
            <g key={node.id}>
              {node.type === 'department' && (
                <circle cx={x} cy={y} r={r + 3} fill="none" stroke={color} strokeWidth={1} opacity={0.3} />
              )}
              <circle cx={x} cy={y} r={r} fill={color} opacity={0.85} stroke="white" strokeWidth={1.5} />
              {(node.type === 'department' || node.type === 'doc_type') && (
                <text x={x} y={y + r + 12} textAnchor="middle" fontSize={9}
                  fill="var(--text)" fontWeight={node.type === 'department' ? 600 : 400}>
                  {node.label}
                </text>
              )}
              {node.type === 'correction' && (
                <text x={x} y={y - r - 4} textAnchor="middle" fontSize={8} fill="#f59e0b">
                  Sửa
                </text>
              )}
            </g>
          )
        })}
        {/* Center label */}
        <text x={width / 2} y={height / 2 - 4} textAnchor="middle" fontSize={11}
          fill="var(--text)" fontWeight={700}>Tri thức Tổ chức</text>
        <text x={width / 2} y={height / 2 + 10} textAnchor="middle" fontSize={9}
          fill="var(--text-light)">{graph.stats.total_memories} memories</text>
      </svg>
    </div>
  )
}

// ─── Data Models View ──────────────────────────────────────

function DataModelsView() {
  const models = [
    { name: 'governmentDocument', label: 'Tài liệu Chính phủ', fields: 22, icon: IconFileText,
      color: '#3b82f6', desc: 'Tài liệu đầu vào với kết quả AI (loại, bảo mật, tóm tắt, phòng ban)' },
    { name: 'department', label: 'Phòng ban', fields: 10, icon: IconBuildingCommunity,
      color: '#22c55e', desc: 'Đơn vị xử lý văn bản (7 phòng ban chuyên trách)' },
    { name: 'officerCorrection', label: 'Chỉnh sửa của Cán bộ', fields: 8, icon: IconEdit,
      color: '#f59e0b', desc: 'Phản hồi cán bộ → Memorix học và cải thiện AI' },
    { name: 'documentRoutingRule', label: 'Quy tắc Định tuyến', fields: 7, icon: IconRouter,
      color: '#8b5cf6', desc: 'Ánh xạ loại tài liệu → phòng ban đích' },
  ]

  const relations = [
    { from: 'governmentDocument', to: 'department', label: 'assigned_to' },
    { from: 'officerCorrection', to: 'governmentDocument', label: 'corrects' },
    { from: 'documentRoutingRule', to: 'department', label: 'routes_to' },
    { from: 'officerCorrection', to: 'Memorix', label: 'learns' },
  ]

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
        {models.map(m => (
          <div key={m.name} style={{
            background: 'var(--bg-card)', border: '1px solid var(--border)',
            borderRadius: 8, padding: 14, borderLeft: `3px solid ${m.color}`,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <m.icon size={16} color={m.color} />
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{m.label}</span>
              <span style={{ fontSize: 10, color: 'var(--text-light)', marginLeft: 'auto' }}>{m.fields} fields</span>
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-light)' }}>{m.desc}</div>
          </div>
        ))}
      </div>

      {/* Relationship diagram */}
      <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, padding: 16 }}>
        <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 12 }}>Quan hệ giữa các đối tượng</div>
        <svg width="100%" height={180} viewBox="0 0 600 180">
          {/* Entity boxes */}
          <rect x={20} y={20} width={140} height={50} rx={6} fill="#3b82f618" stroke="#3b82f6" />
          <text x={90} y={50} textAnchor="middle" fontSize={10} fill="#3b82f6" fontWeight={600}>Tài liệu</text>

          <rect x={230} y={20} width={140} height={50} rx={6} fill="#22c55e18" stroke="#22c55e" />
          <text x={300} y={50} textAnchor="middle" fontSize={10} fill="#22c55e" fontWeight={600}>Phòng ban</text>

          <rect x={440} y={20} width={140} height={50} rx={6} fill="#ec489918" stroke="#ec4899" />
          <text x={510} y={50} textAnchor="middle" fontSize={10} fill="#ec4899" fontWeight={600}>Memorix</text>

          <rect x={20} y={110} width={140} height={50} rx={6} fill="#f59e0b18" stroke="#f59e0b" />
          <text x={90} y={140} textAnchor="middle" fontSize={10} fill="#f59e0b" fontWeight={600}>Chỉnh sửa</text>

          <rect x={230} y={110} width={140} height={50} rx={6} fill="#8b5cf618" stroke="#8b5cf6" />
          <text x={300} y={140} textAnchor="middle" fontSize={10} fill="#8b5cf6" fontWeight={600}>Quy tắc ĐT</text>

          {/* Arrows */}
          <line x1={160} y1={45} x2={230} y2={45} stroke="#64748b" strokeWidth={1.5} markerEnd="url(#arrowG)" />
          <text x={195} y={38} textAnchor="middle" fontSize={8} fill="#64748b">assigned_to</text>

          <line x1={90} y1={110} x2={90} y2={70} stroke="#64748b" strokeWidth={1.5} markerEnd="url(#arrowG)" />
          <text x={105} y={94} fontSize={8} fill="#64748b">corrects</text>

          <line x1={160} y1={135} x2={440} y2={45} stroke="#ec4899" strokeWidth={1.5} strokeDasharray="4,2" markerEnd="url(#arrowG)" />
          <text x={310} y={82} textAnchor="middle" fontSize={8} fill="#ec4899">learns →</text>

          <line x1={370} y1={135} x2={300} y2={70} stroke="#64748b" strokeWidth={1.5} markerEnd="url(#arrowG)" />
          <text x={345} y={100} fontSize={8} fill="#64748b">routes_to</text>

          <defs><marker id="arrowG" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
            <path d="M0,0 L8,3 L0,6" fill="#64748b" />
          </marker></defs>
        </svg>
      </div>
    </div>
  )
}

// ─── Upload Zone ───────────────────────────────────────────

function UploadZone({ onUploaded }: { onUploaded: (doc: Document) => void }) {
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFiles = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return
    const file = files[0]
    setUploading(true); setError('')
    try {
      const form = new FormData(); form.append('file', file)
      const token = await getValidToken()
      const res = await fetch(`${API_URL}/docroute/upload`, {
        method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body: form,
      })
      if (!res.ok) { const text = await res.text(); throw new Error(text || res.statusText) }
      onUploaded(await res.json())
    } catch (e: any) { setError(e.message || 'Upload failed') }
    finally { setUploading(false) }
  }, [onUploaded])

  return (
    <div
      onDragOver={e => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={e => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files) }}
      onClick={() => inputRef.current?.click()}
      style={{
        border: `2px dashed ${dragging ? 'var(--primary)' : 'var(--border)'}`, borderRadius: 10,
        padding: '28px 16px', textAlign: 'center', cursor: 'pointer',
        background: dragging ? 'var(--primary-light)' : 'var(--bg-card)', transition: 'all 0.2s',
      }}
    >
      <input ref={inputRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.txt"
        style={{ display: 'none' }} onChange={e => handleFiles(e.target.files)} />
      {uploading ? (
        <div style={{ color: 'var(--primary)' }}>
          <IconRefresh size={32} style={{ animation: 'spin 1s linear infinite' }} />
          <p style={{ marginTop: 8, fontSize: 12 }}>Đang xử lý...</p>
        </div>
      ) : (
        <>
          <IconUpload size={28} color="var(--text-light)" />
          <p style={{ marginTop: 6, fontSize: 13, color: 'var(--text)' }}>Kéo thả tài liệu hoặc nhấp để chọn file</p>
          <p style={{ fontSize: 11, color: 'var(--text-light)', marginTop: 2 }}>PDF, JPG, PNG, TXT (tối đa 50MB)</p>
        </>
      )}
      {error && <p style={{ color: 'var(--error-text)', fontSize: 11, marginTop: 6 }}>{error}</p>}
    </div>
  )
}

// ─── Badges ────────────────────────────────────────────────

function SecurityBadge({ level }: { level: string }) {
  const info = SECURITY_COLORS[level] || SECURITY_COLORS.unclassified
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600,
      background: info.bg, color: info.text }}>
      <IconShieldCheck size={12} /> {info.label}
    </span>
  )
}
function DocTypeBadge({ type }: { type: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 500,
      background: (DOC_TYPE_COLORS[type] || '#6366f1') + '18',
      color: DOC_TYPE_COLORS[type] || '#6366f1' }}>
      <IconFileText size={12} /> {DOC_TYPE_LABELS[type] || type}
    </span>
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
    <span style={{ fontSize: 10, padding: '2px 6px', borderRadius: 4,
      background: s.bg, color: s.text, fontWeight: 500 }}>{s.label}</span>
  )
}

// ─── Processing Timeline ───────────────────────────────────

function ProcessingTimeline({ steps }: { steps: ProcessingStep[] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {steps.map((step, i) => {
        const label = STEP_LABELS[step.name] || step.name
        const isCompleted = step.status === 'completed'
        const isFailed = step.status === 'failed'
        const isProcessing = step.status === 'processing'
        return (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px',
            borderRadius: 6, background: 'var(--bg)',
            border: `1px solid ${isFailed ? 'var(--error-border)' : 'var(--border)'}` }}>
            <div style={{ width: 20, height: 20, borderRadius: '50%', display: 'flex',
              alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              background: isCompleted ? 'var(--success-bg)' : isFailed ? 'var(--error-bg)' :
                isProcessing ? 'var(--warning-bg)' : 'var(--neutral-bg)' }}>
              {isCompleted && <IconCheck size={12} color="var(--success-text)" />}
              {isFailed && <IconX size={12} color="var(--error-text)" />}
              {isProcessing && <IconRefresh size={12} color="var(--warning-text)" style={{ animation: 'spin 1s linear infinite' }} />}
              {step.status === 'pending' && <IconClock size={12} color="var(--text-light)" />}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text)' }}>{label}</div>
              {step.result && <div style={{ fontSize: 10, color: 'var(--text-light)', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{step.result}</div>}
              {step.error && <div style={{ fontSize: 10, color: 'var(--error-text)', marginTop: 1 }}>{step.error}</div>}
            </div>
            {step.duration && <span style={{ fontSize: 9, color: 'var(--text-light)', flexShrink: 0 }}>{step.duration}</span>}
          </div>
        )
      })}
    </div>
  )
}

// ─── Document Detail (3-column command center) ─────────────

function DocumentDetail({ doc, onBack, onDocUpdated, graph }: {
  doc: Document; onBack: () => void; onDocUpdated: (d: Document) => void; graph: MemorixGraph | null
}) {
  const [similarCases, setSimilarCases] = useState<SimilarCase[]>([])
  const [loadingSimilar, setLoadingSimilar] = useState(false)
  const [correcting, setCorrecting] = useState(false)
  const [correctionSaved, setCorrectionSaved] = useState(false)
  const [editType, setEditType] = useState(doc.document_type)
  const [editSecurity, setEditSecurity] = useState(doc.security_level)

  useEffect(() => {
    if (doc.status !== 'completed') return
    setLoadingSimilar(true)
    apiFetch(`/docroute/documents/${doc.id}/similar`)
      .then(data => setSimilarCases(data.similar || []))
      .catch(() => {})
      .finally(() => setLoadingSimilar(false))
  }, [doc.id, doc.status])

  const handleCorrection = async () => {
    if (editType === doc.document_type && editSecurity === doc.security_level) { setCorrecting(false); return }
    try {
      const result = await apiFetch(`/docroute/documents/${doc.id}/correct`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document_type: editType, security_level: editSecurity }),
      })
      setCorrectionSaved(true); setCorrecting(false)
      if (result.document) onDocUpdated(result.document)
      setTimeout(() => setCorrectionSaved(false), 5000)
    } catch (e) { console.error('Correction failed:', e) }
  }

  return (
    <div>
      <button onClick={onBack} style={{ background: 'none', border: 'none', color: 'var(--primary)',
        cursor: 'pointer', fontSize: 13, marginBottom: 12, padding: 0 }}>
        ← Quay lại danh sách
      </button>

      {/* Workflow Visualization Banner */}
      <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8,
        padding: 14, marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <IconTimeline size={16} color="var(--primary)" />
          <span style={{ fontSize: 13, fontWeight: 600 }}>
            DuraDX: {doc.workflow_execution?.workflow_name || 'DocRoute Pipeline'}
          </span>
          {doc.workflow_execution?.status && (
            <StatusBadge status={doc.workflow_execution.status === 'running' ? 'processing' : doc.workflow_execution.status} />
          )}
        </div>
        <WorkflowVisualization execution={doc.workflow_execution} />
      </div>

      {/* 3-Column Layout */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14 }}>
        {/* Col 1: Document Info + Summary */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <h3 style={{ fontSize: 13, fontWeight: 600 }}>{doc.file_name}</h3>
              {doc.status === 'completed' && !correcting && (
                <button onClick={() => setCorrecting(true)} style={{ display: 'flex', alignItems: 'center', gap: 4,
                  padding: '3px 6px', borderRadius: 4, fontSize: 10, border: '1px solid var(--border)',
                  background: 'var(--bg)', color: 'var(--text-light)', cursor: 'pointer' }}>
                  <IconEdit size={10} /> Sửa
                </button>
              )}
            </div>

            {correcting ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 8 }}>
                <select value={editType} onChange={e => setEditType(e.target.value)} style={{
                  padding: '5px 8px', borderRadius: 4, fontSize: 11, border: '1px solid var(--border)',
                  background: 'var(--bg-input)', color: 'var(--text)' }}>
                  {Object.entries(DOC_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <select value={editSecurity} onChange={e => setEditSecurity(e.target.value)} style={{
                  padding: '5px 8px', borderRadius: 4, fontSize: 11, border: '1px solid var(--border)',
                  background: 'var(--bg-input)', color: 'var(--text)' }}>
                  {Object.entries(SECURITY_COLORS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button onClick={handleCorrection} style={{ padding: '5px 12px', borderRadius: 4, fontSize: 11,
                    fontWeight: 500, border: 'none', background: 'var(--primary)', color: 'var(--text-on-primary)', cursor: 'pointer' }}>
                    Lưu & Học
                  </button>
                  <button onClick={() => setCorrecting(false)} style={{ padding: '5px 10px', borderRadius: 4, fontSize: 11,
                    border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', cursor: 'pointer' }}>
                    Hủy
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                {doc.document_type && <DocTypeBadge type={doc.document_type} />}
                <SecurityBadge level={doc.security_level} />
                {doc.ai_confidence > 0 && (
                  <span style={{ fontSize: 10, padding: '2px 6px', borderRadius: 4,
                    background: 'var(--purple-bg)', color: 'var(--purple-text)' }}>
                    {Math.round(doc.ai_confidence * 100)}%
                  </span>
                )}
              </div>
            )}

            {correctionSaved && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '6px 10px', borderRadius: 4,
                background: 'var(--success-bg)', color: 'var(--success-text)', fontSize: 11, marginBottom: 6 }}>
                <IconBrain size={12} /> AI đã học từ chỉnh sửa này
              </div>
            )}

            {doc.assigned_department && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: 'var(--text)' }}>
                <IconRouter size={14} color="var(--primary)" />
                <span style={{ fontWeight: 500 }}>{doc.assigned_department}</span>
              </div>
            )}
            <div style={{ fontSize: 10, color: 'var(--text-light)', marginTop: 6 }}>
              {(doc.file_size / 1024).toFixed(1)} KB | {doc.file_type.toUpperCase()} | {new Date(doc.created_at).toLocaleString('vi-VN')}
            </div>
          </div>

          {doc.ai_summary && (
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, padding: 14 }}>
              <h3 style={{ fontSize: 12, fontWeight: 600, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
                <IconFileText size={14} /> Tóm tắt AI (Qwen)
              </h3>
              <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--text)', whiteSpace: 'pre-wrap', maxHeight: 200, overflow: 'auto' }}>
                {doc.ai_summary}
              </div>
            </div>
          )}

          <a href={`${API_URL}/docroute/documents/${doc.id}/file`} target="_blank" rel="noopener noreferrer"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '6px 12px', borderRadius: 4,
              background: 'var(--primary)', color: 'var(--text-on-primary)', fontSize: 12, fontWeight: 500,
              textDecoration: 'none', width: 'fit-content' }}>
            <IconEye size={14} /> Xem tài liệu gốc
          </a>
        </div>

        {/* Col 2: Processing Timeline */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, padding: 14 }}>
            <h3 style={{ fontSize: 12, fontWeight: 600, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 4 }}>
              <IconClock size={14} /> Quá trình xử lý AI
            </h3>
            <ProcessingTimeline steps={doc.processing_steps || []} />
          </div>

          {/* Similar Cases */}
          {doc.status === 'completed' && (
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, padding: 14 }}>
              <h3 style={{ fontSize: 12, fontWeight: 600, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 4 }}>
                <IconBrain size={14} /> Hồ sơ tương tự (Memorix)
              </h3>
              {loadingSimilar ? (
                <div style={{ fontSize: 11, color: 'var(--text-light)' }}>Đang tìm kiếm...</div>
              ) : similarCases.length === 0 ? (
                <div style={{ fontSize: 11, color: 'var(--text-light)' }}>
                  Chưa có hồ sơ tương tự. Hệ thống sẽ học dần.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {similarCases.map(sc => (
                    <div key={sc.memory_id} style={{ padding: '6px 10px', borderRadius: 4,
                      background: 'var(--bg)', border: '1px solid var(--border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                        <span style={{ fontSize: 11, fontWeight: 500 }}>{sc.title || 'Hồ sơ trước'}</span>
                        <span style={{ fontSize: 9, padding: '1px 4px', borderRadius: 3,
                          background: sc.score > 0.5 ? 'var(--success-bg)' : 'var(--info-bg)',
                          color: sc.score > 0.5 ? 'var(--success-text)' : 'var(--info-text)' }}>
                          {Math.round(sc.score * 100)}%
                        </span>
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--text-light)', lineHeight: 1.3 }}>
                        {sc.text.substring(0, 120)}...
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Col 3: Memorix Knowledge Graph (mini) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, padding: 14 }}>
            <h3 style={{ fontSize: 12, fontWeight: 600, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 4 }}>
              <IconTopologyRing size={14} /> Đồ thị Tri thức (Memorix)
            </h3>
            {graph && graph.nodes.length > 0 ? (
              <MiniGraph graph={graph} highlightType={doc.document_type} />
            ) : (
              <div style={{ fontSize: 11, color: 'var(--text-light)', textAlign: 'center', padding: 20 }}>
                Đang xây dựng đồ thị tri thức...
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Mini Graph for Document Detail ────────────────────────

function MiniGraph({ graph, highlightType }: { graph: MemorixGraph; highlightType?: string }) {
  const w = 280; const h = 240
  const nodeMap = new Map<string, { x: number; y: number; node: GraphNode }>()

  const deptNodes = graph.nodes.filter(n => n.type === 'department')
  const typeNodes = graph.nodes.filter(n => n.type === 'doc_type')

  deptNodes.forEach((n, i) => {
    const angle = (i / Math.max(deptNodes.length, 1)) * Math.PI * 2 - Math.PI / 2
    nodeMap.set(n.id, { x: w / 2 + Math.cos(angle) * 80, y: h / 2 + Math.sin(angle) * 80, node: n })
  })
  typeNodes.forEach((n, i) => {
    const angle = (i / Math.max(typeNodes.length, 1)) * Math.PI * 2 - Math.PI / 2
    nodeMap.set(n.id, { x: w / 2 + Math.cos(angle) * 40, y: h / 2 + Math.sin(angle) * 40, node: n })
  })

  return (
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`}>
      {graph.edges.filter(e => nodeMap.has(e.source) && nodeMap.has(e.target)).map((edge, i) => {
        const s = nodeMap.get(edge.source)!; const t = nodeMap.get(edge.target)!
        return <line key={i} x1={s.x} y1={s.y} x2={t.x} y2={t.y} stroke="#e2e8f0" strokeWidth={0.8} />
      })}
      {Array.from(nodeMap.values()).map(({ x, y, node }) => {
        const r = node.type === 'department' ? 14 : 10
        const isHighlighted = highlightType && node.id === 'type:' + highlightType
        return (
          <g key={node.id}>
            {isHighlighted && <circle cx={x} cy={y} r={r + 4} fill="none" stroke={node.color || '#3b82f6'} strokeWidth={2}>
              <animate attributeName="r" values={`${r + 3};${r + 6};${r + 3}`} dur="2s" repeatCount="indefinite" />
            </circle>}
            <circle cx={x} cy={y} r={r} fill={node.color || '#94a3b8'} opacity={isHighlighted ? 1 : 0.7}
              stroke="white" strokeWidth={1} />
            <text x={x} y={y + r + 10} textAnchor="middle" fontSize={7} fill="var(--text)">{node.label}</text>
          </g>
        )
      })}
    </svg>
  )
}

// ─── Document List ─────────────────────────────────────────

function DocumentList({ documents, onSelect }: { documents: Document[]; onSelect: (doc: Document) => void }) {
  if (documents.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: 30, color: 'var(--text-light)' }}>
        <IconFileText size={36} />
        <p style={{ marginTop: 8, fontSize: 12 }}>Chưa có tài liệu nào. Tải lên tài liệu đầu tiên.</p>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {documents.map(doc => (
        <div key={doc.id} onClick={() => onSelect(doc)} style={{
          display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 6,
          background: 'var(--bg-card)', border: '1px solid var(--border)',
          cursor: 'pointer', transition: 'border-color 0.2s',
        }}
        onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--primary)')}
        onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--border)')}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text)', marginBottom: 3,
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {doc.file_name}
            </div>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {doc.document_type && <DocTypeBadge type={doc.document_type} />}
              <SecurityBadge level={doc.security_level} />
            </div>
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            {doc.assigned_department && (
              <div style={{ fontSize: 11, color: 'var(--text)', marginBottom: 2 }}>{doc.assigned_department}</div>
            )}
            <StatusBadge status={doc.status} />
          </div>
          <div style={{ fontSize: 10, color: 'var(--text-light)', flexShrink: 0, width: 60, textAlign: 'right' }}>
            {new Date(doc.created_at).toLocaleDateString('vi-VN')}
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── Main Page ─────────────────────────────────────────────

export default function DocRoutePage() {
  const [documents, setDocuments] = useState<Document[]>([])
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null)
  const [securityFilter, setSecurityFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<TabId>('documents')
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [graph, setGraph] = useState<MemorixGraph | null>(null)

  const hasProcessing = documents.some(d => d.status === 'pending' || d.status === 'processing')

  const loadDocuments = useCallback(async () => {
    try {
      const params = new URLSearchParams()
      if (securityFilter) params.set('security_level', securityFilter)
      const data = await apiFetch(`/docroute/documents?${params}`)
      setDocuments(data.documents || [])
    } catch (e) { console.error('Failed to load documents:', e) }
    finally { setLoading(false) }
  }, [securityFilter])

  const loadStats = useCallback(async () => {
    try { setStats(await apiFetch('/docroute/stats')) } catch {}
  }, [])

  const loadGraph = useCallback(async () => {
    try { setGraph(await apiFetch('/docroute/memorix-graph')) } catch {}
  }, [])

  useEffect(() => { loadDocuments(); loadStats(); loadGraph() }, [loadDocuments, loadStats, loadGraph])

  // Poll when processing
  useEffect(() => {
    if (!hasProcessing || selectedDoc) return
    const interval = setInterval(() => { loadDocuments(); loadStats() }, 3000)
    return () => clearInterval(interval)
  }, [hasProcessing, selectedDoc, loadDocuments, loadStats])

  // Poll selected doc
  useEffect(() => {
    if (!selectedDoc || selectedDoc.status === 'completed' || selectedDoc.status === 'failed') return
    const interval = setInterval(async () => {
      try { setSelectedDoc(await apiFetch(`/docroute/documents/${selectedDoc.id}`)) } catch {}
    }, 2000)
    return () => clearInterval(interval)
  }, [selectedDoc?.id, selectedDoc?.status])

  const handleUploaded = (doc: Document) => {
    setDocuments(prev => [doc, ...prev])
    setSelectedDoc(doc)
    // Reload stats and graph after a delay to let processing begin
    setTimeout(() => { loadStats(); loadGraph() }, 5000)
  }

  // Tabs
  const tabs: { id: TabId; label: string; icon: any }[] = [
    { id: 'documents', label: 'Tài liệu', icon: IconFileText },
    { id: 'workflows', label: 'DuraDX Workflows', icon: IconTimeline },
    { id: 'memorix', label: 'Memorix Graph', icon: IconTopologyRing },
    { id: 'models', label: 'Data Models', icon: IconDatabase },
  ]

  if (selectedDoc) {
    return (
      <div style={{ padding: '0 0 24px' }}>
        <StatsDashboard stats={stats} />
        <DocumentDetail doc={selectedDoc} graph={graph}
          onBack={() => { setSelectedDoc(null); loadDocuments(); loadStats(); loadGraph() }}
          onDocUpdated={(d) => setSelectedDoc(d)} />
      </div>
    )
  }

  return (
    <div style={{ padding: '0 0 24px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <h2 style={{ fontSize: 18, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text)' }}>
          <IconRouter size={22} color="var(--primary)" />
          DocRoute AI
          <span style={{ fontSize: 10, fontWeight: 400, color: 'var(--text-light)', marginLeft: 4 }}>
            Qwen + Memorix + DuraDX
          </span>
        </h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <IconFilter size={14} color="var(--text-light)" />
          <select value={securityFilter} onChange={e => setSecurityFilter(e.target.value)}
            style={{ padding: '4px 8px', borderRadius: 4, fontSize: 11,
              border: '1px solid var(--border)', background: 'var(--bg-input)', color: 'var(--text)' }}>
            <option value="">Tất cả</option>
            <option value="unclassified">Công khai</option>
            <option value="confidential">Mật</option>
            <option value="secret">Tối mật</option>
            <option value="top_secret">Tuyệt mật</option>
          </select>
          <button onClick={() => { loadDocuments(); loadStats(); loadGraph() }}
            style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 4,
              fontSize: 11, border: '1px solid var(--border)', background: 'var(--bg-card)',
              color: 'var(--text)', cursor: 'pointer' }}>
            <IconRefresh size={12} /> Làm mới
          </button>
        </div>
      </div>

      {/* Stats Dashboard */}
      <StatsDashboard stats={stats} />

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 2, marginBottom: 14, borderBottom: '1px solid var(--border)' }}>
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{
            display: 'flex', alignItems: 'center', gap: 4, padding: '8px 14px',
            fontSize: 12, fontWeight: activeTab === tab.id ? 600 : 400,
            color: activeTab === tab.id ? 'var(--primary)' : 'var(--text-light)',
            background: 'none', border: 'none', cursor: 'pointer',
            borderBottom: activeTab === tab.id ? '2px solid var(--primary)' : '2px solid transparent',
            marginBottom: -1,
          }}>
            <tab.icon size={14} /> {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'documents' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 14 }}>
          <div>
            <UploadZone onUploaded={handleUploaded} />
            <div style={{ marginTop: 14 }}>
              <h3 style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: 'var(--text-heading)' }}>
                Tài liệu ({documents.length})
              </h3>
              {loading ? (
                <div style={{ textAlign: 'center', padding: 30, color: 'var(--text-light)' }}>Loading...</div>
              ) : (
                <DocumentList documents={documents} onSelect={setSelectedDoc} />
              )}
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <TypeDistribution stats={stats} />
            <DepartmentLoad stats={stats} />
          </div>
        </div>
      )}

      {activeTab === 'workflows' && (
        <div>
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, padding: 16, marginBottom: 14 }}>
            <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>DuraDX Workflow Engine</h3>
            <p style={{ fontSize: 12, color: 'var(--text-light)', marginBottom: 12 }}>
              Mỗi tài liệu được xử lý qua một quy trình DuraDX phù hợp. 3 workflow templates đã được cấu hình cho các loại tài liệu khác nhau.
            </p>
          </div>
          {/* Show workflow from latest processed document */}
          {documents.filter(d => d.workflow_execution?.nodes?.length).slice(0, 3).map(doc => (
            <div key={doc.id} style={{ background: 'var(--bg-card)', border: '1px solid var(--border)',
              borderRadius: 8, padding: 14, marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 600 }}>{doc.workflow_execution?.workflow_name}</span>
                <span style={{ fontSize: 10, color: 'var(--text-light)' }}>— {doc.file_name}</span>
                <StatusBadge status={doc.workflow_execution?.status === 'running' ? 'processing' :
                  doc.workflow_execution?.status || 'pending'} />
              </div>
              <WorkflowVisualization execution={doc.workflow_execution} />
            </div>
          ))}
          {documents.filter(d => d.workflow_execution?.nodes?.length).length === 0 && (
            <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-light)' }}>
              <IconTimeline size={48} style={{ opacity: 0.3 }} />
              <p style={{ marginTop: 12, fontSize: 13 }}>Tải lên tài liệu để xem quy trình DuraDX thực thi</p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'memorix' && (
        <div>
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, padding: 16, marginBottom: 14 }}>
            <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>Memorix - Trí nhớ Tổ chức</h3>
            <p style={{ fontSize: 12, color: 'var(--text-light)' }}>
              Memorix lưu trữ mọi tài liệu và chỉnh sửa dưới dạng vector embedding. Mỗi lần cán bộ chỉnh sửa phân loại,
              AI sẽ học và cải thiện. Đồ thị bên dưới hiển thị mối quan hệ giữa tài liệu, loại hồ sơ, và phòng ban.
            </p>
          </div>
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, padding: 16 }}>
            <MemorixKnowledgeGraph graph={graph} />
          </div>
        </div>
      )}

      {activeTab === 'models' && (
        <div>
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, padding: 16, marginBottom: 14 }}>
            <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>BPMS Data Models</h3>
            <p style={{ fontSize: 12, color: 'var(--text-light)' }}>
              DocRoute AI sử dụng 4 đối tượng dữ liệu, 9 workflow triggers, và 15 actions được đăng ký qua hệ thống BPMS module manifest.
            </p>
          </div>
          <DataModelsView />
        </div>
      )}
    </div>
  )
}
