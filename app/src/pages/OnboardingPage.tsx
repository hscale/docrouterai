import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

export default function OnboardingPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState<'welcome' | 'role' | 'ready'>('welcome')
  const [selectedRole, setSelectedRole] = useState('')

  const roles = [
    { key: 'director', label: 'Giám đốc / Phó Giám đốc', desc: 'Xem tất cả mức bảo mật, phê duyệt tài liệu', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z' },
    { key: 'head', label: 'Trưởng phòng', desc: 'Quản lý tài liệu phòng ban, xem đến mức Tối mật', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z' },
    { key: 'officer', label: 'Chuyên viên', desc: 'Xử lý tài liệu, chỉnh sửa phân loại AI', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
    { key: 'citizen', label: 'Công dân / Khách', desc: 'Nộp hồ sơ, theo dõi trạng thái', icon: 'M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z' },
  ]

  const features = [
    { icon: 'M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z', title: 'OCR Thông minh', desc: 'Qwen AI đọc tài liệu quét, trích xuất văn bản tiếng Việt' },
    { icon: 'M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z', title: 'Phân loại tự động', desc: '7 loại tài liệu, 4 mức bảo mật, định tuyến đúng phòng ban' },
    { icon: 'M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z', title: 'Trí nhớ tổ chức', desc: 'Hệ thống học từ chỉnh sửa của cán bộ, ngày càng chính xác hơn' },
    { icon: 'M9 5l7 7-7 7', title: 'Quy trình linh hoạt', desc: 'Tùy chỉnh luồng xử lý bằng kéo thả, không cần lập trình' },
  ]

  const handleFinish = () => {
    localStorage.removeItem('bpms_onboarding')
    navigate('/docroute')
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'var(--bg)',
      padding: '24px',
    }}>
      <div style={{ maxWidth: 640, width: '100%' }}>

        {/* Step 1: Welcome */}
        {step === 'welcome' && (
          <>
            <div style={{ textAlign: 'center', marginBottom: 40 }}>
              <div style={{
                width: 72, height: 72, borderRadius: 16,
                background: 'linear-gradient(135deg, #132f5e, #1e4d8c)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                margin: '0 auto 20px', boxShadow: '0 4px 24px rgba(19,47,94,0.3)',
              }}>
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M13 5l7 7-7 7M5 5l7 7-7 7" />
                </svg>
              </div>
              <h1 style={{ fontSize: 28, fontWeight: 700, color: 'var(--text-heading)', margin: '0 0 8px' }}>
                DocRoute AI
              </h1>
              <p style={{ fontSize: 16, color: 'var(--text-light)', margin: '0 0 4px' }}>
                Hệ thống xử lý tài liệu thông minh cho cơ quan hành chính
              </p>
              <p style={{ fontSize: 13, color: 'var(--text-light)', margin: 0, opacity: 0.7 }}>
                Powered by Qwen AI + Memorix + DuraDX
              </p>
            </div>

            {/* Feature cards */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 32 }}>
              {features.map((f, i) => (
                <div key={i} style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                  padding: 16,
                }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: 8 }}>
                    <path d={f.icon} />
                  </svg>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-heading)', marginBottom: 4 }}>{f.title}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-light)', lineHeight: 1.5 }}>{f.desc}</div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
              <button
                onClick={() => setStep('role')}
                style={{
                  background: 'var(--primary)', color: 'var(--text-on-primary)',
                  border: 'none', borderRadius: 10, padding: '14px 48px',
                  fontSize: 15, fontWeight: 600, cursor: 'pointer',
                  boxShadow: '0 2px 12px rgba(19,47,94,0.2)',
                }}
              >
                Bắt đầu sử dụng
              </button>
              <button
                onClick={handleFinish}
                style={{
                  background: 'none', border: 'none',
                  color: 'var(--text-light)', fontSize: 12, cursor: 'pointer',
                }}
              >
                Bỏ qua thiết lập
              </button>
            </div>
          </>
        )}

        {/* Step 2: Choose role */}
        {step === 'role' && (
          <>
            <div style={{ textAlign: 'center', marginBottom: 24 }}>
              <h2 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-heading)', margin: '0 0 6px' }}>
                Bạn là ai?
              </h2>
              <p style={{ fontSize: 13, color: 'var(--text-light)', margin: 0 }}>
                Chọn vai trò để tùy chỉnh giao diện phù hợp
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 24 }}>
              {roles.map(r => (
                <div
                  key={r.key}
                  onClick={() => setSelectedRole(r.key)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 14,
                    background: 'var(--bg-card)',
                    border: selectedRole === r.key ? '2px solid var(--primary)' : '1px solid var(--border)',
                    borderRadius: 10, padding: '14px 16px', cursor: 'pointer',
                    transition: 'border-color 0.15s',
                  }}
                >
                  <div style={{
                    width: 40, height: 40, borderRadius: 10,
                    background: selectedRole === r.key ? 'var(--primary)' : 'var(--bg)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    flexShrink: 0, transition: 'background 0.15s',
                  }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
                      stroke={selectedRole === r.key ? 'white' : 'var(--text-light)'}
                      strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d={r.icon} />
                    </svg>
                  </div>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-heading)' }}>{r.label}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-light)' }}>{r.desc}</div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
              <button onClick={() => setStep('welcome')} style={{
                background: 'var(--bg-card)', color: 'var(--text)',
                border: '1px solid var(--border)', borderRadius: 8,
                padding: '10px 24px', fontSize: 13, cursor: 'pointer',
              }}>
                Quay lại
              </button>
              <button
                onClick={() => setStep('ready')}
                disabled={!selectedRole}
                style={{
                  background: selectedRole ? 'var(--primary)' : 'var(--bg-card)',
                  color: selectedRole ? 'var(--text-on-primary)' : 'var(--text-light)',
                  border: 'none', borderRadius: 8,
                  padding: '10px 32px', fontSize: 14, fontWeight: 600,
                  cursor: selectedRole ? 'pointer' : 'default',
                  opacity: selectedRole ? 1 : 0.5,
                }}
              >
                Tiếp tục
              </button>
            </div>
          </>
        )}

        {/* Step 3: Ready */}
        {step === 'ready' && (
          <div style={{ textAlign: 'center' }}>
            <div style={{
              width: 64, height: 64, borderRadius: '50%',
              background: 'var(--success-bg)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 20px',
            }}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="var(--success-text)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 12l2 2 4-4" />
                <circle cx="12" cy="12" r="10" />
              </svg>
            </div>
            <h2 style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-heading)', margin: '0 0 8px' }}>
              Sẵn sàng!
            </h2>
            <p style={{ fontSize: 14, color: 'var(--text-light)', margin: '0 0 8px', maxWidth: 400, marginInline: 'auto' }}>
              DocRoute AI đã được cài đặt. Tải lên tài liệu đầu tiên để bắt đầu xử lý bằng trí tuệ nhân tạo.
            </p>
            <p style={{ fontSize: 12, color: 'var(--text-light)', margin: '0 0 24px', opacity: 0.7 }}>
              Vai trò: {roles.find(r => r.key === selectedRole)?.label}
            </p>

            <div style={{
              background: 'var(--bg-card)', border: '1px solid var(--border)',
              borderRadius: 10, padding: 16, marginBottom: 24, textAlign: 'left',
            }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-heading)', marginBottom: 10 }}>
                Bước tiếp theo:
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {[
                  'Tải lên tài liệu (PDF, ảnh quét, hoặc văn bản)',
                  'Qwen AI sẽ tự động phân loại và định tuyến',
                  'Xem kết quả AI và chỉnh sửa nếu cần',
                  'Hệ thống học từ mỗi chỉnh sửa',
                ].map((s, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text)' }}>
                    <span style={{
                      width: 20, height: 20, borderRadius: '50%', flexShrink: 0,
                      background: 'var(--primary)', color: 'white',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 10, fontWeight: 700,
                    }}>
                      {i + 1}
                    </span>
                    {s}
                  </div>
                ))}
              </div>
            </div>

            <button
              onClick={handleFinish}
              style={{
                background: 'var(--primary)', color: 'var(--text-on-primary)',
                border: 'none', borderRadius: 10, padding: '14px 48px',
                fontSize: 15, fontWeight: 600, cursor: 'pointer',
                boxShadow: '0 2px 12px rgba(19,47,94,0.2)',
              }}
            >
              Bắt đầu xử lý tài liệu
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
