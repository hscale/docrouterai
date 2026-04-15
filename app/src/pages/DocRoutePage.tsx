import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { API_URL, getValidToken } from '../graphql/client'
import {
  IconUpload, IconFileText, IconShieldCheck, IconRouter,
  IconClock, IconRefresh, IconFilter, IconCheck, IconX,
  IconEye, IconBrain, IconEdit, IconHistory,
  IconChartBar, IconTopologyRing, IconDatabase, IconActivity,
  IconBuildingCommunity, IconTimeline, IconArrowRight,
  IconAlertTriangle, IconPlayerPlay
} from '@tabler/icons-react'
import {
  ReactFlow, Background, Controls, MiniMap, Handle, Position,
  type Node, type Edge, ReactFlowProvider,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts'

// ─── Types ─────────────────────────────────────────────────

interface ProcessingStep {
  name: string; status: string; started_at?: string; ended_at?: string
  duration?: string; result?: string; error?: string
}
interface WfNode {
  id: string; type: string; label: string; status: string; duration?: string
  action_required?: boolean; action_options?: string[]
  position: { x: number; y: number }
}
interface WfEdge { id: string; source: string; target: string; label?: string }
interface WorkflowAction {
  node_id: string; action: string; note?: string; timestamp: string
}
interface WorkflowExecution {
  workflow_id?: string; workflow_name?: string; status?: string
  current_node?: string; nodes?: WfNode[]; edges?: WfEdge[]
  action_history?: WorkflowAction[]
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
interface RoutingRule {
  id: string; document_type: string; target_department: string
  security_level: string; priority: number
}

// ─── Constants ─────────────────────────────────────────────

const SECURITY_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  unclassified: { bg: '#dcfce7', text: '#16a34a', label: 'Công khai' },
  confidential: { bg: '#fef3c7', text: '#d97706', label: 'Mật' },
  secret:       { bg: '#f3e8ff', text: '#7c3aed', label: 'Tối mật' },
  top_secret:   { bg: '#fef2f2', text: '#dc2626', label: 'Tuyệt mật' },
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
const WF_NODE_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  completed: { bg: '#dcfce7', border: '#22c55e', text: '#16a34a' },
  running:   { bg: '#fef3c7', border: '#f59e0b', text: '#d97706' },
  waiting:   { bg: '#ede9fe', border: '#8b5cf6', text: '#6d28d9' },
  failed:    { bg: '#fef2f2', border: '#ef4444', text: '#dc2626' },
  pending:   { bg: '#f1f5f9', border: '#94a3b8', text: '#64748b' },
  skipped:   { bg: '#f8fafc', border: '#cbd5e1', text: '#94a3b8' },
}

type TabId = 'documents' | 'workflows' | 'memorix' | 'rules' | 'models'

async function apiFetch(path: string, options: RequestInit = {}) {
  const token = await getValidToken()
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { ...(options.headers || {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  })
  if (!res.ok) { const text = await res.text(); throw new Error(text || res.statusText) }
  return res.json()
}

// ─── Custom React Flow Node for Workflow ───────────────────

function WorkflowStepNode({ data }: { data: any }) {
  const sc = WF_NODE_COLORS[data.status] || WF_NODE_COLORS.pending
  const isRunning = data.status === 'running'
  const isWaiting = data.status === 'waiting'
  const isHuman = data.nodeType?.startsWith('human.')
  const isCondition = data.nodeType === 'condition'
  const isParallel = data.nodeType === 'parallel_gateway'
  const isDone = data.nodeType === 'done'

  // Diamond shape for conditions, hexagon for parallel, rounded for human
  const borderRadius = isCondition ? 4 : isParallel ? 4 : isDone ? 20 : 10
  const transform = isCondition ? 'rotate(45deg)' : undefined
  const innerTransform = isCondition ? 'rotate(-45deg)' : undefined
  const minWidth = isCondition ? 80 : isParallel ? 90 : 130

  return (
    <div style={{
      padding: isCondition ? '14px' : '10px 16px',
      borderRadius,
      minWidth,
      textAlign: 'center',
      background: sc.bg,
      border: `2px solid ${sc.border}`,
      borderStyle: isHuman ? 'dashed' : 'solid',
      boxShadow: isWaiting ? `0 0 16px ${sc.border}80, 0 0 32px ${sc.border}40` :
                 isRunning ? `0 0 12px ${sc.border}60` : '0 1px 3px #0001',
      animation: isWaiting ? 'pulse 1.5s infinite' : isRunning ? 'pulse 2s infinite' : 'none',
      position: 'relative',
      transform,
    }}>
      <Handle type="target" position={Position.Left} style={{ background: sc.border, width: 8, height: 8 }} />
      <div style={{ transform: innerTransform }}>
        {isHuman && <div style={{ fontSize: 8, fontWeight: 700, color: sc.text, opacity: 0.6, marginBottom: 2, textTransform: 'uppercase', letterSpacing: 1 }}>OFFICER</div>}
        <div style={{ fontSize: isCondition ? 10 : 12, fontWeight: 600, color: sc.text, marginBottom: 2 }}>{data.label}</div>
        <div style={{ fontSize: 9, color: sc.text, opacity: 0.7 }}>
          {data.status === 'completed' ? (data.duration || 'Done') :
           data.status === 'waiting' ? 'Chờ xét duyệt...' :
           data.status === 'running' ? 'Running...' :
           data.status === 'failed' ? 'Từ chối' :
           data.status === 'skipped' ? 'Bỏ qua' : ''}
        </div>
      </div>
      {data.status === 'completed' && (
        <div style={{ position: 'absolute', top: -6, right: -6, width: 16, height: 16, borderRadius: '50%',
          background: '#22c55e', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <IconCheck size={10} color="white" />
        </div>
      )}
      {isWaiting && (
        <div style={{ position: 'absolute', top: -8, right: -8, width: 20, height: 20, borderRadius: '50%',
          background: '#8b5cf6', display: 'flex', alignItems: 'center', justifyContent: 'center',
          animation: 'pulse 1s infinite' }}>
          <IconAlertTriangle size={11} color="white" />
        </div>
      )}
      {data.status === 'failed' && (
        <div style={{ position: 'absolute', top: -6, right: -6, width: 16, height: 16, borderRadius: '50%',
          background: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <IconX size={10} color="white" />
        </div>
      )}
      <Handle type="source" position={Position.Right} style={{ background: sc.border, width: 8, height: 8 }} />
    </div>
  )
}

const nodeTypes = { workflowStep: WorkflowStepNode }

// ─── Custom React Flow Node for Memorix Graph ─────────────

function MemorixDocNode({ data }: { data: any }) {
  const size = data.size || 28
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%',
      background: `radial-gradient(circle at 35% 35%, ${data.color || '#6366f1'}cc, ${data.color || '#6366f1'})`,
      border: '2px solid rgba(255,255,255,0.3)',
      boxShadow: `0 2px 8px ${data.color || '#6366f1'}44, 0 0 0 3px ${data.color || '#6366f1'}11`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      cursor: 'grab', transition: 'box-shadow 0.2s, transform 0.2s',
    }}
    onMouseEnter={e => { e.currentTarget.style.boxShadow = `0 4px 16px ${data.color || '#6366f1'}66, 0 0 0 5px ${data.color || '#6366f1'}22`; e.currentTarget.style.transform = 'scale(1.15)' }}
    onMouseLeave={e => { e.currentTarget.style.boxShadow = `0 2px 8px ${data.color || '#6366f1'}44, 0 0 0 3px ${data.color || '#6366f1'}11`; e.currentTarget.style.transform = 'scale(1)' }}
    >
      <Handle type="target" position={Position.Top} style={{ opacity: 0, width: 1, height: 1 }} />
      <Handle type="source" position={Position.Bottom} style={{ opacity: 0, width: 1, height: 1 }} />
      {data.tooltip && (
        <div style={{
          position: 'absolute', top: size + 4, left: '50%', transform: 'translateX(-50%)',
          fontSize: 8, color: '#94a3b8', whiteSpace: 'nowrap', pointerEvents: 'none',
          maxWidth: 80, overflow: 'hidden', textOverflow: 'ellipsis', textAlign: 'center',
        }}>{data.tooltip}</div>
      )}
    </div>
  )
}

function MemorixLabelNode({ data }: { data: any }) {
  const isLarge = data.variant === 'large'
  return (
    <div style={{
      padding: isLarge ? '10px 18px' : '6px 14px', borderRadius: isLarge ? 12 : 8,
      background: `linear-gradient(135deg, ${data.color}22, ${data.color}0a)`,
      border: `2px solid ${data.color || '#3b82f6'}`,
      boxShadow: `0 2px 12px ${data.color}15`,
      textAlign: 'center', minWidth: isLarge ? 90 : 60,
      cursor: 'grab', transition: 'box-shadow 0.2s, transform 0.2s',
      backdropFilter: 'blur(8px)',
    }}
    onMouseEnter={e => { e.currentTarget.style.boxShadow = `0 4px 20px ${data.color}33`; e.currentTarget.style.transform = 'scale(1.05)' }}
    onMouseLeave={e => { e.currentTarget.style.boxShadow = `0 2px 12px ${data.color}15`; e.currentTarget.style.transform = 'scale(1)' }}
    >
      <Handle type="target" position={Position.Top} style={{ opacity: 0, width: 1, height: 1 }} />
      <Handle type="source" position={Position.Bottom} style={{ opacity: 0, width: 1, height: 1 }} />
      <Handle type="target" position={Position.Left} id="left" style={{ opacity: 0, width: 1, height: 1 }} />
      <Handle type="source" position={Position.Right} id="right" style={{ opacity: 0, width: 1, height: 1 }} />
      <div style={{ fontSize: isLarge ? 13 : 11, fontWeight: 700, color: data.color, letterSpacing: '-0.01em' }}>{data.label}</div>
      {data.subtitle && <div style={{ fontSize: 9, color: '#94a3b8', marginTop: 2, fontWeight: 500 }}>{data.subtitle}</div>}
      {data.badge != null && (
        <div style={{
          position: 'absolute', top: -6, right: -6, fontSize: 9, fontWeight: 700,
          background: data.color, color: '#fff', borderRadius: 10, padding: '1px 6px',
          boxShadow: `0 1px 4px ${data.color}44`,
        }}>{data.badge}</div>
      )}
    </div>
  )
}

const memorixNodeTypes = { docNode: MemorixDocNode, labelNode: MemorixLabelNode }

// ─── Stats Dashboard ───────────────────────────────────────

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
          background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 10,
          padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 10,
        }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, background: c.color + '15',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <c.icon size={18} color={c.color} />
          </div>
          <div>
            <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text)', lineHeight: 1.1 }}>{c.value}</div>
            <div style={{ fontSize: 10, color: 'var(--text-light)', marginTop: 1 }}>{c.label}</div>
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── Recharts: Type Distribution Pie + Bar ─────────────────

function TypeDistributionChart({ stats }: { stats: DashboardStats | null }) {
  if (!stats?.by_type) return null
  const data = Object.entries(stats.by_type).map(([type, count]) => ({
    name: DOC_TYPE_LABELS[type] || type, value: count, fill: DOC_TYPE_COLORS[type] || '#6366f1',
  }))
  if (data.length === 0) return null
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 10, padding: 16 }}>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
        <IconChartBar size={16} color="#3b82f6" /> Phân bố loại tài liệu
      </div>
      <ResponsiveContainer width="100%" height={180}>
        <PieChart>
          <Pie data={data} cx="50%" cy="50%" innerRadius={40} outerRadius={70} paddingAngle={3}
            dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
            labelLine={{ stroke: '#94a3b8' }} style={{ fontSize: 10 }} isAnimationActive={false}>
            {data.map((d, i) => <Cell key={i} fill={d.fill} />)}
          </Pie>
          <Tooltip formatter={(v: number) => [v, 'Tài liệu']} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}

function DepartmentBarChart({ stats }: { stats: DashboardStats | null }) {
  if (!stats?.by_department) return null
  const data = Object.entries(stats.by_department)
    .filter(([k]) => k !== 'Unassigned')
    .map(([dept, count]) => ({ name: dept.replace('Phòng ', '').replace('Văn phòng ', 'VP '), count }))
  if (data.length === 0) return null
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 10, padding: 16 }}>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
        <IconBuildingCommunity size={16} color="#22c55e" /> Phòng ban
      </div>
      <ResponsiveContainer width="100%" height={160}>
        <BarChart data={data} layout="vertical" margin={{ left: 0, right: 10 }}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 10 }} />
          <Tooltip formatter={(v: number) => [v, 'Tài liệu']} />
          <Bar dataKey="count" fill="#3b82f6" radius={[0, 4, 4, 0]} barSize={16} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

// ─── React Flow: Workflow Visualization ────────────────────

function WorkflowFlowView({ execution, onAction }: { execution?: WorkflowExecution | null; onAction?: (nodeId: string, action: string) => void }) {
  const { nodes, edges } = useMemo(() => {
    if (!execution?.nodes?.length) return { nodes: [], edges: [] }
    const nodeMap = new Map(execution.nodes.map(n => [n.id, n]))
    const rfNodes: Node[] = execution.nodes.map((n) => ({
      id: n.id,
      type: 'workflowStep',
      position: n.position?.x ? { x: n.position.x, y: n.position.y } : { x: 0, y: 0 },
      data: {
        label: n.label, status: n.status, duration: n.duration,
        nodeType: n.type, actionRequired: n.action_required,
        actionOptions: n.action_options,
      },
    }))
    const rfEdges: Edge[] = (execution.edges || []).map(e => {
      const srcNode = nodeMap.get(e.source)
      const srcCompleted = srcNode?.status === 'completed'
      const srcRunning = srcNode?.status === 'running'
      const srcWaiting = srcNode?.status === 'waiting'
      const isSkippedPath = srcNode?.status === 'skipped'
      return {
        id: e.id, source: e.source, target: e.target,
        label: e.label || undefined,
        labelStyle: { fontSize: 9, fontWeight: 600, fill: '#64748b' },
        labelBgStyle: { fill: '#f8fafc', fillOpacity: 0.9 },
        labelBgPadding: [4, 6] as [number, number],
        labelBgBorderRadius: 4,
        animated: srcRunning || srcWaiting,
        style: {
          stroke: isSkippedPath ? '#e2e8f0' : srcCompleted ? '#22c55e' : srcWaiting ? '#8b5cf6' : '#cbd5e1',
          strokeWidth: srcCompleted || srcWaiting ? 2.5 : 2,
          strokeDasharray: isSkippedPath ? '6,4' : undefined,
        },
      }
    })
    return { nodes: rfNodes, edges: rfEdges }
  }, [execution])

  if (nodes.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-light)' }}>
        <IconTimeline size={40} style={{ opacity: 0.3 }} />
        <p style={{ marginTop: 8, fontSize: 12 }}>Tải lên tài liệu để xem quy trình thực thi</p>
      </div>
    )
  }

  // Calculate height based on vertical spread of nodes
  const maxY = Math.max(...nodes.map(n => n.position.y)) + 80
  const height = Math.max(200, Math.min(400, maxY))

  return (
    <div style={{ height, borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border)' }}>
      <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes}
        fitView fitViewOptions={{ padding: 0.2 }}
        nodesDraggable={false} nodesConnectable={false} panOnDrag={true} zoomOnScroll={true}
        minZoom={0.3} maxZoom={1.5}
        proOptions={{ hideAttribution: true }}>
        <Background color="#e2e8f0" gap={20} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  )
}

// ─── React Flow: Memorix Knowledge Graph ───────────────────

function MemorixGraphView({ graph }: { graph: MemorixGraph | null }) {
  const { nodes, edges } = useMemo(() => {
    if (!graph || graph.nodes.length === 0) return { nodes: [], edges: [] }

    const deptNodes = graph.nodes.filter(n => n.type === 'department')
    const typeNodes = graph.nodes.filter(n => n.type === 'doc_type')
    const docNodes = graph.nodes.filter(n => n.type === 'document')
    const corrNodes = graph.nodes.filter(n => n.type === 'correction')

    const rfNodes: Node[] = []

    // Build edge lookup: which doc_type connects to which department
    const typeToDeptsMap: Record<string, string[]> = {}
    const docToTypeMap: Record<string, string> = {}
    graph.edges.forEach(e => {
      if (e.label === 'routed_to') {
        if (!typeToDeptsMap[e.source]) typeToDeptsMap[e.source] = []
        typeToDeptsMap[e.source].push(e.target)
      }
      if (e.label === 'classified_as') {
        docToTypeMap[e.source] = e.target
      }
    })

    // Count docs per type for sizing
    const docsPerType: Record<string, number> = {}
    docNodes.forEach(n => {
      const t = docToTypeMap[n.id]
      if (t) docsPerType[t] = (docsPerType[t] || 0) + 1
    })

    // Layout: radial with departments on outer ring, types in middle ring, docs clustered near their type
    const cx = 450, cy = 280
    const deptRadius = 240, typeRadius = 130

    // Departments in outer arc (top half)
    deptNodes.forEach((n, i) => {
      const angle = -Math.PI / 2 + (Math.PI * (i + 0.5)) / Math.max(deptNodes.length, 1) - Math.PI * 0.25
      rfNodes.push({
        id: n.id, type: 'labelNode',
        position: { x: cx + Math.cos(angle) * deptRadius - 50, y: cy + Math.sin(angle) * deptRadius - 15 },
        data: { label: n.label, color: n.color || '#3b82f6', subtitle: 'Phòng ban', variant: 'large' },
      })
    })

    // Doc types in middle ring
    typeNodes.forEach((n, i) => {
      const angle = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(typeNodes.length, 1)
      const count = docsPerType[n.id] || 0
      rfNodes.push({
        id: n.id, type: 'labelNode',
        position: { x: cx + Math.cos(angle) * typeRadius - 40, y: cy + Math.sin(angle) * typeRadius - 12 },
        data: { label: n.label, color: n.color || '#6366f1', subtitle: `${count} tài liệu`, badge: count || undefined },
      })
    })

    // Documents clustered near their type node with jitter
    const typePositions: Record<string, { x: number; y: number }> = {}
    rfNodes.forEach(n => {
      if (typeNodes.find(t => t.id === n.id)) {
        typePositions[n.id] = n.position
      }
    })
    const seeded = (i: number) => Math.sin(i * 127.1 + 311.7) * 0.5 + 0.5 // deterministic pseudo-random
    docNodes.forEach((n, i) => {
      const typeId = docToTypeMap[n.id]
      const anchor = typeId && typePositions[typeId]
        ? typePositions[typeId]
        : { x: cx - 10 + seeded(i) * 200, y: cy + 160 + seeded(i + 50) * 80 }
      const angle = seeded(i * 3) * Math.PI * 2
      const dist = 45 + seeded(i * 7) * 35
      rfNodes.push({
        id: n.id, type: 'docNode',
        position: { x: anchor.x + Math.cos(angle) * dist, y: anchor.y + Math.sin(angle) * dist },
        data: { label: n.label, color: n.color || '#6366f1', size: 14 + seeded(i * 11) * 12, tooltip: n.label },
      })
    })

    // Corrections near bottom-right
    corrNodes.forEach((n, i) => {
      rfNodes.push({
        id: n.id, type: 'labelNode',
        position: { x: cx + 280 + (i % 2) * 130, y: cy + 80 + Math.floor(i / 2) * 70 },
        data: { label: n.label || 'Chỉnh sửa', color: '#f59e0b', subtitle: 'Đã sửa' },
      })
    })

    const edgeColors: Record<string, string> = {
      corrected_to: '#f59e0b', routed_to: '#3b82f6', classified_as: '#8b5cf6',
      has_memory: '#ec4899', belongs_to: '#22c55e',
    }
    const rfEdges: Edge[] = graph.edges.map((e, i) => ({
      id: `edge-${i}`, source: e.source, target: e.target,
      label: e.label === 'corrected_to' ? '✏️ sửa' : e.label === 'routed_to' ? '→' : undefined,
      labelStyle: { fontSize: 9, fill: '#94a3b8', fontWeight: 500 },
      labelBgStyle: { fill: 'var(--bg-card)', fillOpacity: 0.85 },
      labelBgPadding: [4, 6] as [number, number],
      labelBgBorderRadius: 4,
      type: 'default',
      style: {
        stroke: edgeColors[e.label] || '#475569',
        strokeWidth: e.label === 'corrected_to' ? 2.5 : e.label === 'routed_to' ? 1.8 : 1,
        strokeDasharray: e.label === 'corrected_to' ? '6,3' : undefined,
        opacity: e.label === 'classified_as' ? 0.4 : 0.7,
      },
      animated: e.label === 'corrected_to',
    }))

    return { nodes: rfNodes, edges: rfEdges }
  }, [graph])

  if (nodes.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-light)' }}>
        <IconTopologyRing size={48} style={{ opacity: 0.3 }} />
        <p style={{ marginTop: 12, fontSize: 13 }}>Chưa có dữ liệu. Tải lên tài liệu để xây dựng đồ thị.</p>
      </div>
    )
  }

  return (
    <div style={{ height: 500, borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border)',
      background: 'linear-gradient(180deg, var(--bg-card) 0%, var(--bg) 100%)' }}>
      <ReactFlow nodes={nodes} edges={edges} nodeTypes={memorixNodeTypes}
        fitView fitViewOptions={{ padding: 0.3 }}
        nodesDraggable={true} nodesConnectable={false}
        minZoom={0.2} maxZoom={3}
        proOptions={{ hideAttribution: true }}>
        <Background color="var(--border)" gap={32} size={1} />
        <Controls showInteractive={false} style={{ borderRadius: 8, overflow: 'hidden' }} />
        <MiniMap nodeColor={(n) => n.data?.color || '#94a3b8'}
          style={{ borderRadius: 8, opacity: 0.85 }}
          maskColor="rgba(0,0,0,0.15)" />
      </ReactFlow>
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

  // Entity relationship as React Flow
  const erNodes: Node[] = [
    { id: 'doc', type: 'labelNode', position: { x: 0, y: 0 },
      data: { label: 'Tài liệu', color: '#3b82f6', subtitle: '22 fields' } },
    { id: 'dept', type: 'labelNode', position: { x: 280, y: 0 },
      data: { label: 'Phòng ban', color: '#22c55e', subtitle: '10 fields' } },
    { id: 'memorix', type: 'labelNode', position: { x: 560, y: 0 },
      data: { label: 'Memorix', color: '#ec4899', subtitle: 'Vector DB' } },
    { id: 'corr', type: 'labelNode', position: { x: 0, y: 120 },
      data: { label: 'Chỉnh sửa', color: '#f59e0b', subtitle: '8 fields' } },
    { id: 'rule', type: 'labelNode', position: { x: 280, y: 120 },
      data: { label: 'Quy tắc ĐT', color: '#8b5cf6', subtitle: '7 fields' } },
  ]
  const erEdges: Edge[] = [
    { id: 'e1', source: 'doc', target: 'dept', label: 'assigned_to', style: { stroke: '#64748b' } },
    { id: 'e2', source: 'corr', target: 'doc', label: 'corrects', style: { stroke: '#f59e0b' } },
    { id: 'e3', source: 'corr', target: 'memorix', label: 'learns', animated: true, style: { stroke: '#ec4899', strokeDasharray: '6,3' } },
    { id: 'e4', source: 'rule', target: 'dept', label: 'routes_to', style: { stroke: '#8b5cf6' } },
  ]

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
        {models.map(m => (
          <div key={m.name} style={{
            background: 'var(--bg-card)', border: '1px solid var(--border)',
            borderRadius: 10, padding: 16, borderLeft: `4px solid ${m.color}`,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <m.icon size={18} color={m.color} />
              <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>{m.label}</span>
              <span style={{ fontSize: 11, color: 'var(--text-light)', marginLeft: 'auto' }}>{m.fields} fields</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-light)', lineHeight: 1.4 }}>{m.desc}</div>
          </div>
        ))}
      </div>

      <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 10, padding: 16 }}>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12 }}>Quan hệ giữa các đối tượng</div>
        <div style={{ height: 220, borderRadius: 8, overflow: 'hidden' }}>
          <ReactFlow nodes={erNodes} edges={erEdges} nodeTypes={memorixNodeTypes}
            fitView fitViewOptions={{ padding: 0.3 }}
            nodesDraggable={true} nodesConnectable={false}
            proOptions={{ hideAttribution: true }}>
            <Background color="#f8fafc" gap={20} />
          </ReactFlow>
        </div>
      </div>
    </div>
  )
}

// ─── Routing Rules View ───────────────────────────────────

function RoutingRulesView({ rules, loading }: { rules: RoutingRule[]; loading: boolean }) {
  if (loading) {
    return <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-light)' }}>Đang tải...</div>
  }
  if (rules.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-light)' }}>
        <IconRouter size={40} style={{ opacity: 0.3 }} />
        <p style={{ marginTop: 10, fontSize: 13 }}>Chưa có quy tắc định tuyến nào.</p>
      </div>
    )
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {/* Header row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 80px', gap: 12,
        padding: '8px 16px', fontSize: 11, fontWeight: 700, color: 'var(--text-light)',
        textTransform: 'uppercase', letterSpacing: '0.5px' }}>
        <span>Loại tài liệu</span>
        <span>Phòng ban đích</span>
        <span>Mức bảo mật</span>
        <span>Ưu tiên</span>
      </div>
      {rules.map(rule => (
        <div key={rule.id} style={{
          display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 80px', gap: 12,
          padding: '12px 16px', borderRadius: 10, alignItems: 'center',
          background: 'var(--bg-card)', border: '1px solid var(--border)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <DocTypeBadge type={rule.document_type} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <IconBuildingCommunity size={14} color="var(--primary)" />
            <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text)' }}>{rule.target_department}</span>
          </div>
          <div>
            {rule.security_level ? <SecurityBadge level={rule.security_level} /> :
              <span style={{ fontSize: 11, color: 'var(--text-light)' }}>Tất cả</span>}
          </div>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', textAlign: 'center' }}>
            {rule.priority}
          </div>
        </div>
      ))}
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
    setUploading(true); setError('')
    try {
      const form = new FormData(); form.append('file', files[0])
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
        border: `2px dashed ${dragging ? 'var(--primary)' : 'var(--border)'}`, borderRadius: 12,
        padding: '32px 20px', textAlign: 'center', cursor: 'pointer',
        background: dragging ? 'var(--primary-light)' : 'var(--bg-card)', transition: 'all 0.2s',
      }}
    >
      <input ref={inputRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.txt"
        style={{ display: 'none' }} onChange={e => handleFiles(e.target.files)} />
      {uploading ? (
        <div style={{ color: 'var(--primary)' }}>
          <IconRefresh size={36} style={{ animation: 'spin 1s linear infinite' }} />
          <p style={{ marginTop: 8, fontSize: 13 }}>Đang xử lý...</p>
        </div>
      ) : (
        <>
          <IconUpload size={32} color="var(--text-light)" />
          <p style={{ marginTop: 8, fontSize: 14, color: 'var(--text)' }}>Kéo thả tài liệu hoặc nhấp để chọn file</p>
          <p style={{ fontSize: 12, color: 'var(--text-light)', marginTop: 2 }}>PDF, JPG, PNG, TXT (tối đa 50MB)</p>
        </>
      )}
      {error && <p style={{ color: '#dc2626', fontSize: 12, marginTop: 6 }}>{error}</p>}
    </div>
  )
}

// ─── Badges ────────────────────────────────────────────────

function SecurityBadge({ level }: { level: string }) {
  const info = SECURITY_COLORS[level] || SECURITY_COLORS.unclassified
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: '3px 8px', borderRadius: 6, fontSize: 11, fontWeight: 600,
      background: info.bg, color: info.text }}>
      <IconShieldCheck size={12} /> {info.label}
    </span>
  )
}
function DocTypeBadge({ type }: { type: string }) {
  const color = DOC_TYPE_COLORS[type] || '#6366f1'
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: '3px 8px', borderRadius: 6, fontSize: 11, fontWeight: 600,
      background: color + '15', color }}>
      <IconFileText size={12} /> {DOC_TYPE_LABELS[type] || type}
    </span>
  )
}
function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, { bg: string; text: string; label: string }> = {
    pending:         { bg: '#f1f5f9', text: '#64748b', label: 'Chờ xử lý' },
    processing:      { bg: '#fef3c7', text: '#d97706', label: 'Đang xử lý' },
    waiting_review:  { bg: '#ede9fe', text: '#7c3aed', label: 'Chờ xét duyệt' },
    approved:        { bg: '#dcfce7', text: '#16a34a', label: 'Đã duyệt' },
    rejected:        { bg: '#fef2f2', text: '#dc2626', label: 'Từ chối' },
    escalated:       { bg: '#fff7ed', text: '#ea580c', label: 'Chuyển cấp' },
    completed:       { bg: '#dcfce7', text: '#16a34a', label: 'Hoàn thành' },
    failed:          { bg: '#fef2f2', text: '#dc2626', label: 'Lỗi' },
  }
  const s = styles[status] || styles.pending
  return (
    <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 6,
      background: s.bg, color: s.text, fontWeight: 600,
      animation: status === 'waiting_review' ? 'pulse 2s infinite' : undefined }}>{s.label}</span>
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
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px',
            borderRadius: 8, background: 'var(--bg)',
            border: `1px solid ${isFailed ? '#fecaca' : 'var(--border)'}` }}>
            <div style={{ width: 24, height: 24, borderRadius: '50%', display: 'flex',
              alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              background: isCompleted ? '#dcfce7' : isFailed ? '#fef2f2' :
                isProcessing ? '#fef3c7' : '#f1f5f9' }}>
              {isCompleted && <IconCheck size={14} color="#16a34a" />}
              {isFailed && <IconX size={14} color="#dc2626" />}
              {isProcessing && <IconRefresh size={14} color="#d97706" style={{ animation: 'spin 1s linear infinite' }} />}
              {step.status === 'pending' && <IconClock size={14} color="#94a3b8" />}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text)' }}>{label}</div>
              {step.result && <div style={{ fontSize: 10, color: 'var(--text-light)', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{step.result}</div>}
              {step.error && <div style={{ fontSize: 10, color: '#dc2626', marginTop: 1 }}>{step.error}</div>}
            </div>
            {step.duration && <span style={{ fontSize: 10, color: 'var(--text-light)', flexShrink: 0 }}>{step.duration}</span>}
          </div>
        )
      })}
    </div>
  )
}

// ─── Document Detail ───────────────────────────────────────

function DocumentDetail({ doc, onBack, onDocUpdated, graph }: {
  doc: Document; onBack: () => void; onDocUpdated: (d: Document) => void; graph: MemorixGraph | null
}) {
  const [similarCases, setSimilarCases] = useState<SimilarCase[]>([])
  const [loadingSimilar, setLoadingSimilar] = useState(false)
  const [correcting, setCorrecting] = useState(false)
  const [correctionSaved, setCorrectionSaved] = useState(false)
  const [editType, setEditType] = useState(doc.document_type)
  const [editSecurity, setEditSecurity] = useState(doc.security_level)
  const [actionLoading, setActionLoading] = useState(false)
  const [actionNote, setActionNote] = useState('')

  useEffect(() => {
    if (doc.status !== 'completed' && doc.status !== 'rejected') return
    setLoadingSimilar(true)
    apiFetch(`/docroute/documents/${doc.id}/similar`)
      .then(data => setSimilarCases(data.similar || []))
      .catch(() => {})
      .finally(() => setLoadingSimilar(false))
  }, [doc.id, doc.status])

  const handleWorkflowAction = async (action: string, nodeId?: string) => {
    setActionLoading(true)
    try {
      // Find the waiting node if not specified
      if (!nodeId && doc.workflow_execution?.nodes) {
        const waitingNode = doc.workflow_execution.nodes.find(n => n.status === 'waiting')
        nodeId = waitingNode?.id
      }
      await apiFetch(`/docroute/documents/${doc.id}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, note: actionNote, node_id: nodeId }),
      })
      setActionNote('')
      // Refresh doc after a short delay
      setTimeout(async () => {
        try { onDocUpdated(await apiFetch(`/docroute/documents/${doc.id}`)) } catch {}
      }, 1000)
    } catch (e: any) {
      console.error('Action failed:', e)
    } finally {
      setActionLoading(false)
    }
  }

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
      <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 10,
        padding: 16, marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <IconTimeline size={18} color="var(--primary)" />
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>
            DuraDX: {doc.workflow_execution?.workflow_name || 'DocRoute Pipeline'}
          </span>
          {doc.workflow_execution?.status && (
            <StatusBadge status={doc.workflow_execution.status === 'running' ? 'processing' : doc.workflow_execution.status} />
          )}
        </div>
        <WorkflowFlowView execution={doc.workflow_execution} onAction={handleWorkflowAction} />
      </div>

      {/* Action Panel — shown when document is waiting for review */}
      {doc.status === 'waiting_review' && (
        <div style={{
          background: 'linear-gradient(135deg, #ede9fe 0%, #ddd6fe 100%)',
          border: '2px solid #8b5cf6',
          borderRadius: 12, padding: 20, marginBottom: 16,
          animation: 'pulse 3s infinite',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#8b5cf6',
              display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <IconAlertTriangle size={20} color="white" />
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700, color: '#4c1d95' }}>
                Chờ xét duyệt của cán bộ
              </div>
              <div style={{ fontSize: 12, color: '#6d28d9' }}>
                {doc.workflow_execution?.nodes?.filter(n => n.status === 'waiting').map(n => n.label).join(', ')}
              </div>
            </div>
          </div>

          {/* Parallel reviews: show each waiting node */}
          {(doc.workflow_execution?.nodes?.filter(n => n.status === 'waiting').length || 0) > 1 && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
              {doc.workflow_execution?.nodes?.filter(n => n.status === 'waiting').map(node => (
                <div key={node.id} style={{
                  background: 'white', borderRadius: 8, padding: '10px 16px',
                  border: '1px solid #c4b5fd', flex: '1 1 auto', minWidth: 150,
                }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#4c1d95', marginBottom: 6 }}>{node.label}</div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={() => handleWorkflowAction('approve', node.id)} disabled={actionLoading}
                      style={{ flex: 1, padding: '6px 10px', borderRadius: 6, fontSize: 11, fontWeight: 700,
                        border: 'none', background: '#22c55e', color: 'white', cursor: 'pointer',
                        opacity: actionLoading ? 0.5 : 1 }}>
                      Duyệt
                    </button>
                    <button onClick={() => handleWorkflowAction('reject', node.id)} disabled={actionLoading}
                      style={{ flex: 1, padding: '6px 10px', borderRadius: 6, fontSize: 11, fontWeight: 700,
                        border: 'none', background: '#ef4444', color: 'white', cursor: 'pointer',
                        opacity: actionLoading ? 0.5 : 1 }}>
                      Từ chối
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Single review: action buttons */}
          {(doc.workflow_execution?.nodes?.filter(n => n.status === 'waiting').length || 0) <= 1 && (
            <>
              <textarea value={actionNote} onChange={e => setActionNote(e.target.value)}
                placeholder="Ghi chú của cán bộ (tùy chọn)..."
                style={{
                  width: '100%', padding: '8px 12px', borderRadius: 8, fontSize: 12,
                  border: '1px solid #c4b5fd', background: 'white', color: '#1e1b4b',
                  resize: 'vertical', minHeight: 40, marginBottom: 12, boxSizing: 'border-box',
                }} />
              <div style={{ display: 'flex', gap: 10 }}>
                <button onClick={() => handleWorkflowAction('approve')} disabled={actionLoading}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6, padding: '10px 24px', borderRadius: 8,
                    fontSize: 14, fontWeight: 700, border: 'none', background: '#22c55e', color: 'white',
                    cursor: 'pointer', opacity: actionLoading ? 0.5 : 1, boxShadow: '0 2px 8px #22c55e40',
                  }}>
                  <IconCheck size={18} /> Duyệt hồ sơ
                </button>
                <button onClick={() => handleWorkflowAction('reject')} disabled={actionLoading}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6, padding: '10px 24px', borderRadius: 8,
                    fontSize: 14, fontWeight: 700, border: 'none', background: '#ef4444', color: 'white',
                    cursor: 'pointer', opacity: actionLoading ? 0.5 : 1, boxShadow: '0 2px 8px #ef444440',
                  }}>
                  <IconX size={18} /> Từ chối
                </button>
                <button onClick={() => handleWorkflowAction('escalate')} disabled={actionLoading}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6, padding: '10px 20px', borderRadius: 8,
                    fontSize: 13, fontWeight: 600, border: '2px solid #f59e0b', background: 'white',
                    color: '#d97706', cursor: 'pointer', opacity: actionLoading ? 0.5 : 1,
                  }}>
                  <IconArrowRight size={16} /> Chuyển cấp
                </button>
              </div>
            </>
          )}

          {/* Action history */}
          {doc.workflow_execution?.action_history && doc.workflow_execution.action_history.length > 0 && (
            <div style={{ marginTop: 12, borderTop: '1px solid #c4b5fd', paddingTop: 10 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: '#6d28d9', marginBottom: 6 }}>Lịch sử xét duyệt:</div>
              {doc.workflow_execution.action_history.map((a, i) => (
                <div key={i} style={{ fontSize: 11, color: '#4c1d95', marginBottom: 2 }}>
                  {a.action === 'approve' ? 'Duyệt' : a.action === 'reject' ? 'Từ chối' : 'Chuyển cấp'}
                  {' — '}{a.node_id}{a.note ? ` — "${a.note}"` : ''}{' — '}
                  {new Date(a.timestamp).toLocaleString('vi-VN')}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2-Column Layout */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        {/* Col 1: Document Info + Summary */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 10, padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <h3 style={{ fontSize: 15, fontWeight: 600, margin: 0 }}>{doc.file_name}</h3>
              {doc.status === 'completed' && !correcting && (
                <button onClick={() => setCorrecting(true)} style={{ display: 'flex', alignItems: 'center', gap: 4,
                  padding: '4px 8px', borderRadius: 6, fontSize: 11, border: '1px solid var(--border)',
                  background: 'var(--bg)', color: 'var(--text-light)', cursor: 'pointer' }}>
                  <IconEdit size={12} /> Sửa phân loại
                </button>
              )}
            </div>

            {correcting ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10 }}>
                <label style={{ fontSize: 11, color: 'var(--text-light)' }}>Loại tài liệu:</label>
                <select value={editType} onChange={e => setEditType(e.target.value)} style={{
                  padding: '6px 10px', borderRadius: 6, fontSize: 12, border: '1px solid var(--border)',
                  background: 'var(--bg-input)', color: 'var(--text)' }}>
                  {Object.entries(DOC_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <label style={{ fontSize: 11, color: 'var(--text-light)' }}>Mức bảo mật:</label>
                <select value={editSecurity} onChange={e => setEditSecurity(e.target.value)} style={{
                  padding: '6px 10px', borderRadius: 6, fontSize: 12, border: '1px solid var(--border)',
                  background: 'var(--bg-input)', color: 'var(--text)' }}>
                  {Object.entries(SECURITY_COLORS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={handleCorrection} style={{ padding: '6px 14px', borderRadius: 6, fontSize: 12,
                    fontWeight: 600, border: 'none', background: 'var(--primary)', color: 'var(--text-on-primary)', cursor: 'pointer' }}>
                    Lưu & Học
                  </button>
                  <button onClick={() => setCorrecting(false)} style={{ padding: '6px 12px', borderRadius: 6, fontSize: 12,
                    border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', cursor: 'pointer' }}>
                    Hủy
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                {doc.document_type && <DocTypeBadge type={doc.document_type} />}
                <SecurityBadge level={doc.security_level} />
                {doc.ai_confidence > 0 && (
                  <span style={{ fontSize: 11, padding: '3px 8px', borderRadius: 6, fontWeight: 600,
                    background: '#f3e8ff', color: '#7c3aed' }}>
                    {Math.round(doc.ai_confidence * 100)}% confidence
                  </span>
                )}
              </div>
            )}

            {correctionSaved && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 12px', borderRadius: 8,
                background: '#dcfce7', color: '#16a34a', fontSize: 12, marginBottom: 8 }}>
                <IconBrain size={14} /> AI đã học từ chỉnh sửa này. Lần sau sẽ chính xác hơn.
              </div>
            )}

            {doc.assigned_department && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text)', marginBottom: 6 }}>
                <IconRouter size={16} color="var(--primary)" />
                <span style={{ fontWeight: 600 }}>{doc.assigned_department}</span>
              </div>
            )}
            <div style={{ fontSize: 11, color: 'var(--text-light)' }}>
              {(doc.file_size / 1024).toFixed(1)} KB | {doc.file_type.toUpperCase()} | {new Date(doc.created_at).toLocaleString('vi-VN')}
            </div>
          </div>

          {doc.ai_summary && (
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 10, padding: 16 }}>
              <h3 style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                <IconFileText size={16} /> Tóm tắt AI (Qwen)
              </h3>
              <div style={{ fontSize: 12, lineHeight: 1.6, color: 'var(--text)', whiteSpace: 'pre-wrap', marginTop: 8, maxHeight: 250, overflow: 'auto' }}>
                {doc.ai_summary}
              </div>
            </div>
          )}

          <button onClick={() => {
              const w = window.open('', '_blank')
              if (!w) { alert('Trình duyệt chặn popup. Vui lòng cho phép popup.'); return }
              w.document.write('<p>Đang tải tài liệu...</p>')
              ;(async () => {
                try {
                  const token = await getValidToken()
                  const res = await fetch(`${API_URL}/docroute/documents/${doc.id}/file`, {
                    headers: token ? { Authorization: `Bearer ${token}` } : {},
                  })
                  if (!res.ok) throw new Error(res.statusText)
                  const ct = res.headers.get('content-type') || ''
                  let blob: Blob
                  if (ct.startsWith('text/')) {
                    const text = await res.text()
                    blob = new Blob([text], { type: ct.includes('charset') ? ct : ct + '; charset=utf-8' })
                  } else {
                    blob = await res.blob()
                  }
                  w.location.href = URL.createObjectURL(blob)
                } catch (e: any) {
                  w.document.write('<p style="color:red">Không thể tải tài liệu: ' + (e.message || e) + '</p>')
                }
              })()
            }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 8,
              background: 'var(--primary)', color: 'var(--text-on-primary)', fontSize: 13, fontWeight: 600,
              border: 'none', cursor: 'pointer', width: 'fit-content' }}>
            <IconEye size={16} /> Xem tài liệu gốc
          </button>
        </div>

        {/* Col 2: Processing Timeline + Similar Cases */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 10, padding: 16 }}>
            <h3 style={{ fontSize: 13, fontWeight: 600, marginBottom: 10, margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
              <IconClock size={16} /> Quá trình xử lý AI
            </h3>
            <div style={{ marginTop: 10 }}>
              <ProcessingTimeline steps={doc.processing_steps || []} />
            </div>
          </div>

          {doc.status === 'completed' && (
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 10, padding: 16 }}>
              <h3 style={{ fontSize: 13, fontWeight: 600, marginBottom: 10, margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                <IconBrain size={16} /> Hồ sơ tương tự (Memorix)
              </h3>
              <div style={{ marginTop: 10 }}>
                {loadingSimilar ? (
                  <div style={{ fontSize: 12, color: 'var(--text-light)' }}>Đang tìm kiếm...</div>
                ) : similarCases.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--text-light)' }}>Chưa có hồ sơ tương tự.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {similarCases.map(sc => (
                      <div key={sc.memory_id} style={{ padding: '8px 12px', borderRadius: 8,
                        background: 'var(--bg)', border: '1px solid var(--border)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                          <span style={{ fontSize: 12, fontWeight: 600 }}>{sc.title || 'Hồ sơ trước'}</span>
                          <span style={{ fontSize: 10, padding: '2px 6px', borderRadius: 6, fontWeight: 600,
                            background: sc.score > 0.5 ? '#dcfce7' : '#dbeafe',
                            color: sc.score > 0.5 ? '#16a34a' : '#2563eb' }}>
                            {Math.round(sc.score * 100)}%
                          </span>
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-light)', lineHeight: 1.4 }}>
                          {sc.text.substring(0, 140)}...
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Document List ─────────────────────────────────────────

function DocumentList({ documents, onSelect }: { documents: Document[]; onSelect: (doc: Document) => void }) {
  if (documents.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-light)' }}>
        <IconFileText size={40} style={{ opacity: 0.3 }} />
        <p style={{ marginTop: 10, fontSize: 13 }}>Chưa có tài liệu nào. Tải lên tài liệu đầu tiên.</p>
      </div>
    )
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {documents.map(doc => {
        const isWaiting = doc.status === 'waiting_review'
        return (
          <div key={doc.id} onClick={() => onSelect(doc)} style={{
            display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderRadius: 10,
            background: isWaiting ? '#faf5ff' : 'var(--bg-card)',
            border: isWaiting ? '2px solid #8b5cf6' : '1px solid var(--border)',
            cursor: 'pointer', transition: 'all 0.15s',
          }}
          onMouseEnter={e => { e.currentTarget.style.borderColor = isWaiting ? '#7c3aed' : 'var(--primary)'; e.currentTarget.style.boxShadow = '0 2px 8px #0001' }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = isWaiting ? '#8b5cf6' : 'var(--border)'; e.currentTarget.style.boxShadow = 'none' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text)', marginBottom: 4 }}>{doc.file_name}</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {doc.document_type && <DocTypeBadge type={doc.document_type} />}
                <SecurityBadge level={doc.security_level} />
              </div>
            </div>
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              {doc.assigned_department && <div style={{ fontSize: 11, color: 'var(--text)', marginBottom: 3 }}>{doc.assigned_department}</div>}
              <StatusBadge status={doc.status} />
            </div>
            <div style={{ fontSize: 10, color: 'var(--text-light)', flexShrink: 0, width: 70, textAlign: 'right' }}>
              {new Date(doc.created_at).toLocaleDateString('vi-VN')}
            </div>
          </div>
        )
      })}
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
  const [routingRules, setRoutingRules] = useState<RoutingRule[]>([])
  const [rulesLoading, setRulesLoading] = useState(false)
  const [reprocessing, setReprocessing] = useState(false)
  const [reprocessResult, setReprocessResult] = useState<{ message: string; count: number } | null>(null)

  const hasProcessing = documents.some(d => d.status === 'pending' || d.status === 'processing')
  const stuckCount = documents.filter(d => d.status === 'processing').length
  const pendingReviewCount = documents.filter(d => d.status === 'waiting_review').length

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
  const loadRules = useCallback(async () => {
    setRulesLoading(true)
    try {
      const data = await apiFetch('/docroute/routing-rules')
      setRoutingRules(data.rules || [])
    } catch {}
    finally { setRulesLoading(false) }
  }, [])
  const handleReprocessStuck = useCallback(async () => {
    setReprocessing(true); setReprocessResult(null)
    try {
      const data = await apiFetch('/docroute/reprocess-stuck', { method: 'POST' })
      setReprocessResult(data)
      if (data.count > 0) setTimeout(() => { loadDocuments(); loadStats() }, 5000)
    } catch (e: any) { setReprocessResult({ message: e.message || 'Failed', count: 0 }) }
    finally { setReprocessing(false) }
  }, [loadDocuments, loadStats])

  useEffect(() => { loadDocuments(); loadStats(); loadGraph(); loadRules() }, [loadDocuments, loadStats, loadGraph, loadRules])

  // Auto-select document from URL param ?doc={id} (linked from /tasks inbox)
  useEffect(() => {
    const docId = new URLSearchParams(window.location.search).get('doc')
    if (docId && !selectedDoc) {
      apiFetch(`/docroute/documents/${docId}`)
        .then(doc => setSelectedDoc(doc))
        .catch(() => {})
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!hasProcessing || selectedDoc) return
    const interval = setInterval(() => { loadDocuments(); loadStats() }, 3000)
    return () => clearInterval(interval)
  }, [hasProcessing, selectedDoc, loadDocuments, loadStats])

  useEffect(() => {
    // Refresh the selected doc while it's in any active state (processing, waiting_review)
    if (!selectedDoc) return
    const finalStatuses = ['completed', 'failed', 'rejected']
    if (finalStatuses.includes(selectedDoc.status)) return
    const interval = setInterval(async () => {
      try { setSelectedDoc(await apiFetch(`/docroute/documents/${selectedDoc.id}`)) } catch {}
    }, 2000)
    return () => clearInterval(interval)
  }, [selectedDoc?.id, selectedDoc?.status])

  const handleUploaded = (doc: Document) => {
    setDocuments(prev => [doc, ...prev])
    setSelectedDoc(doc)
    setTimeout(() => { loadStats(); loadGraph() }, 5000)
  }

  const tabs: { id: TabId; label: string; icon: any; badge?: number }[] = [
    { id: 'documents', label: 'Tài liệu', icon: IconFileText },
    { id: 'workflows', label: 'Workflows', icon: IconTimeline, badge: pendingReviewCount },
    { id: 'memorix', label: 'Memorix Graph', icon: IconTopologyRing },
    { id: 'rules', label: 'Định tuyến', icon: IconRouter },
    { id: 'models', label: 'Data Models', icon: IconDatabase },
  ]

  if (selectedDoc) {
    return (
      <ReactFlowProvider>
        <div style={{ padding: '0 0 24px' }}>
          <StatsDashboard stats={stats} />
          <DocumentDetail doc={selectedDoc} graph={graph}
            onBack={() => { setSelectedDoc(null); loadDocuments(); loadStats(); loadGraph() }}
            onDocUpdated={(d) => setSelectedDoc(d)} />
        </div>
      </ReactFlowProvider>
    )
  }

  return (
    <ReactFlowProvider>
      <div style={{ padding: '0 0 24px' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <h2 style={{ fontSize: 20, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text)', margin: 0 }}>
            <IconRouter size={24} color="var(--primary)" />
            DocRoute AI
            <span style={{ fontSize: 11, fontWeight: 400, color: 'var(--text-light)', marginLeft: 4 }}>
              Qwen + Memorix + DuraDX
            </span>
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <IconFilter size={14} color="var(--text-light)" />
            <select value={securityFilter} onChange={e => setSecurityFilter(e.target.value)}
              style={{ padding: '5px 10px', borderRadius: 6, fontSize: 12,
                border: '1px solid var(--border)', background: 'var(--bg-input)', color: 'var(--text)' }}>
              <option value="">Tất cả</option>
              <option value="unclassified">Công khai</option>
              <option value="confidential">Mật</option>
              <option value="secret">Tối mật</option>
              <option value="top_secret">Tuyệt mật</option>
            </select>
            <button onClick={() => { loadDocuments(); loadStats(); loadGraph() }}
              style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 12px', borderRadius: 6,
                fontSize: 12, border: '1px solid var(--border)', background: 'var(--bg-card)',
                color: 'var(--text)', cursor: 'pointer' }}>
              <IconRefresh size={14} /> Làm mới
            </button>
          </div>
        </div>

        <StatsDashboard stats={stats} />

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 0, marginBottom: 16, borderBottom: '2px solid var(--border)' }}>
          {tabs.map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{
              display: 'flex', alignItems: 'center', gap: 5, padding: '10px 18px',
              fontSize: 13, fontWeight: activeTab === tab.id ? 700 : 400,
              color: activeTab === tab.id ? 'var(--primary)' : 'var(--text-light)',
              background: 'none', border: 'none', cursor: 'pointer',
              borderBottom: activeTab === tab.id ? '2px solid var(--primary)' : '2px solid transparent',
              marginBottom: -2, transition: 'all 0.15s', position: 'relative',
            }}>
              <tab.icon size={16} /> {tab.label}
              {tab.badge ? (
                <span style={{
                  background: '#8b5cf6', color: 'white', fontSize: 9, fontWeight: 700,
                  padding: '1px 5px', borderRadius: 8, minWidth: 16, textAlign: 'center',
                  animation: 'pulse 2s infinite',
                }}>{tab.badge}</span>
              ) : null}
            </button>
          ))}
        </div>

        {/* Tab: Documents */}
        {activeTab === 'documents' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 16 }}>
            <div>
              <UploadZone onUploaded={handleUploaded} />
              <div style={{ marginTop: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                  <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', margin: 0 }}>
                    Tài liệu ({documents.length})
                  </h3>
                  {stuckCount > 0 && (
                    <button onClick={handleReprocessStuck} disabled={reprocessing}
                      style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '5px 12px', borderRadius: 6,
                        fontSize: 11, fontWeight: 600, border: '1px solid #fecaca', cursor: reprocessing ? 'wait' : 'pointer',
                        background: '#fef2f2', color: '#dc2626', opacity: reprocessing ? 0.6 : 1 }}>
                      {reprocessing ? <IconRefresh size={13} style={{ animation: 'spin 1s linear infinite' }} />
                        : <IconAlertTriangle size={13} />}
                      {reprocessing ? 'Đang xử lý...' : `Xử lý lại ${stuckCount} tài liệu bị kẹt`}
                    </button>
                  )}
                </div>
                {reprocessResult && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 12px', borderRadius: 8,
                    background: reprocessResult.count > 0 ? '#dcfce7' : '#fef3c7',
                    color: reprocessResult.count > 0 ? '#16a34a' : '#d97706',
                    fontSize: 12, marginBottom: 10 }}>
                    <IconPlayerPlay size={14} /> {reprocessResult.message}
                  </div>
                )}
                <div style={{ marginTop: 10 }}>
                  {loading ? (
                    <div style={{ textAlign: 'center', padding: 30, color: 'var(--text-light)' }}>Loading...</div>
                  ) : (
                    <DocumentList documents={documents} onSelect={setSelectedDoc} />
                  )}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <TypeDistributionChart stats={stats} />
              <DepartmentBarChart stats={stats} />
            </div>
          </div>
        )}

        {/* Tab: Workflows */}
        {activeTab === 'workflows' && (
          <div>
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 10, padding: 18, marginBottom: 16 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6, margin: 0 }}>Workflow Engine</h3>
              <p style={{ fontSize: 13, color: 'var(--text-light)', margin: 0 }}>
                Quy trình thực (không phải pipeline). Mỗi loại tài liệu có workflow riêng với nhánh điều kiện, duyệt song song, và cán bộ xét duyệt.
              </p>
            </div>

            {/* Pending reviews section */}
            {pendingReviewCount > 0 && (
              <div style={{
                background: 'linear-gradient(135deg, #ede9fe 0%, #ddd6fe 100%)',
                border: '2px solid #8b5cf6', borderRadius: 12, padding: 16, marginBottom: 16,
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <IconAlertTriangle size={18} color="#7c3aed" />
                  <span style={{ fontSize: 14, fontWeight: 700, color: '#4c1d95' }}>
                    {pendingReviewCount} tài liệu chờ xét duyệt
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {documents.filter(d => d.status === 'waiting_review').map(doc => (
                    <button key={doc.id} onClick={() => setSelectedDoc(doc)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px',
                        borderRadius: 8, fontSize: 12, fontWeight: 600,
                        border: '1px solid #c4b5fd', background: 'white', color: '#4c1d95',
                        cursor: 'pointer',
                      }}>
                      <IconFileText size={14} /> {doc.file_name}
                      {doc.document_type && <DocTypeBadge type={doc.document_type} />}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {documents.filter(d => d.workflow_execution?.nodes?.length).length > 0 ? (
              documents.filter(d => d.workflow_execution?.nodes?.length).slice(0, 8).map(doc => (
                <div key={doc.id} onClick={() => setSelectedDoc(doc)}
                  style={{ background: 'var(--bg-card)',
                    border: doc.status === 'waiting_review' ? '2px solid #8b5cf6' : '1px solid var(--border)',
                    borderRadius: 10, padding: 16, marginBottom: 12, cursor: 'pointer',
                    transition: 'all 0.15s',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.boxShadow = '0 4px 12px #0001' }}
                  onMouseLeave={e => { e.currentTarget.style.boxShadow = 'none' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                    <IconTimeline size={16} color="var(--primary)" />
                    <span style={{ fontSize: 13, fontWeight: 600 }}>{doc.workflow_execution?.workflow_name}</span>
                    <span style={{ fontSize: 11, color: 'var(--text-light)' }}>— {doc.file_name}</span>
                    <StatusBadge status={doc.status} />
                    {doc.document_type && <DocTypeBadge type={doc.document_type} />}
                  </div>
                  <WorkflowFlowView execution={doc.workflow_execution} />
                </div>
              ))
            ) : (
              <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-light)' }}>
                <IconTimeline size={48} style={{ opacity: 0.25 }} />
                <p style={{ marginTop: 12, fontSize: 14 }}>Tải lên tài liệu để xem quy trình thực thi</p>
              </div>
            )}
          </div>
        )}

        {/* Tab: Memorix Graph */}
        {activeTab === 'memorix' && (
          <div>
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 10, padding: 18, marginBottom: 16 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6, margin: 0 }}>Memorix - Trí nhớ Tổ chức</h3>
              <p style={{ fontSize: 13, color: 'var(--text-light)', margin: 0 }}>
                Memorix lưu trữ vector embedding cho mọi tài liệu. Mỗi lần cán bộ chỉnh sửa phân loại, AI học và cải thiện.
                Kéo các node để khám phá mối quan hệ.
              </p>
            </div>
            {/* Legend */}
            <div style={{ display: 'flex', gap: 20, marginBottom: 12, fontSize: 12 }}>
              {[
                { color: '#3b82f6', label: 'Phòng ban' },
                { color: '#22c55e', label: 'Loại tài liệu' },
                { color: '#6366f1', label: 'Tài liệu (Memorix)' },
                { color: '#f59e0b', label: 'Chỉnh sửa đã học' },
              ].map(l => (
                <span key={l.label} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: l.color }} />
                  <span style={{ color: 'var(--text-light)' }}>{l.label}</span>
                </span>
              ))}
              {graph && (
                <span style={{ marginLeft: 'auto', color: 'var(--text-light)' }}>
                  {graph.stats.total_memories} memories | {graph.stats.total_corrections} corrections | {graph.stats.clusters} clusters
                </span>
              )}
            </div>
            <MemorixGraphView graph={graph} />
          </div>
        )}

        {/* Tab: Routing Rules */}
        {activeTab === 'rules' && (
          <div>
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 10, padding: 18, marginBottom: 16 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6, margin: 0 }}>Quy tắc Định tuyến</h3>
              <p style={{ fontSize: 13, color: 'var(--text-light)', margin: 0 }}>
                Ánh xạ loại tài liệu → phòng ban xử lý. AI sử dụng các quy tắc này kết hợp với Qwen để định tuyến tự động.
              </p>
            </div>
            <RoutingRulesView rules={routingRules} loading={rulesLoading} />
          </div>
        )}

        {/* Tab: Data Models */}
        {activeTab === 'models' && (
          <div>
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 10, padding: 18, marginBottom: 16 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6, margin: 0 }}>BPMS Data Models</h3>
              <p style={{ fontSize: 13, color: 'var(--text-light)', margin: 0 }}>
                DocRoute AI sử dụng 4 đối tượng dữ liệu, 9 workflow triggers, và 15 actions trong BPMS module manifest.
              </p>
            </div>
            <DataModelsView />
          </div>
        )}
      </div>
    </ReactFlowProvider>
  )
}
