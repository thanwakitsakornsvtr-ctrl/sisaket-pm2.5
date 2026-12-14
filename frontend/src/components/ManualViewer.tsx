import { BookOpen, Download, ExternalLink, FileText, ShieldCheck } from 'lucide-react'
import { StatusBadge } from './ui/StatusBadge'

export interface ManualQuickStep {
  step: string
  title: string
  detail: string
  routeHint?: string
}

export interface ManualViewerProps {
  roleLabel: string
  title: string
  subtitle: string
  docCode: string
  version: string
  pageCount: number
  pdfUrl: string
  downloadFilename: string
  quickSteps: ManualQuickStep[]
  securityNote: string
}

export function ManualViewer({
  roleLabel,
  title,
  subtitle,
  docCode,
  version,
  pageCount,
  pdfUrl,
  downloadFilename,
  quickSteps,
  securityNote,
}: ManualViewerProps) {
  return (
    <main className="page-container page-container-narrow section-stack">
      <section className="simple-card manual-hero-card">
        <div className="card-header-row" style={{ alignItems: 'flex-start', gap: '16px' }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
              <StatusBadge tone="info" dot={false}>
                <BookOpen size={12} />
                {roleLabel}
              </StatusBadge>
              <span className="subtle-meta tabular-nums">
                {docCode} • {version} • {pageCount} หน้า
              </span>
            </div>
            <h2 className="page-title" style={{ margin: '0 0 4px' }}>
              {title}
            </h2>
            <p className="subtle-meta" style={{ margin: 0, lineHeight: 1.55 }}>
              {subtitle}
            </p>
          </div>

          <div className="manual-cta-group no-print">
            <a
              href={pdfUrl}
              download={downloadFilename}
              className="btn btn-primary btn-sm"
            >
              <Download size={14} />
              ดาวน์โหลด PDF
            </a>
            <a
              href={pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-sm"
            >
              <ExternalLink size={14} />
              เปิดเต็มหน้าจอ
            </a>
          </div>
        </div>
      </section>

      <section className="simple-card section-stack" aria-label="สรุปขั้นตอนสำคัญ">
        <div className="card-header-row">
          <h3 className="section-title" style={{ margin: 0 }}>
            สรุปขั้นตอนสำคัญในคู่มือ
          </h3>
          <span className="subtle-meta">อ่านด่วนบนหน้าเว็บ</span>
        </div>

        <div className="manual-quick-grid">
          {quickSteps.map((item) => (
            <article key={item.step} className="manual-quick-item">
              <div className="manual-quick-head">
                <span className="manual-step-num tabular-nums">{item.step}</span>
                <strong>{item.title}</strong>
              </div>
              <p className="manual-quick-detail">{item.detail}</p>
              {item.routeHint && (
                <code className="manual-route-hint">{item.routeHint}</code>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="simple-card section-stack" aria-label="เอกสารคู่มือฉบับเต็ม (PDF)">
        <div className="card-header-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={17} style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
            <h3 className="section-title" style={{ margin: 0 }}>
              เอกสารคู่มือฉบับเต็ม (PDF)
            </h3>
          </div>
          <a
            href={pdfUrl}
            download={downloadFilename}
            className="subtle-meta"
            style={{ fontWeight: 600 }}
          >
            {downloadFilename}
          </a>
        </div>

        <div className="manual-pdf-shell">
          <object
            data={`${pdfUrl}#view=FitH`}
            type="application/pdf"
            className="manual-pdf-frame"
            aria-label={title}
          >
            <div className="manual-pdf-fallback">
              <FileText size={28} style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
              <strong>เบราว์เซอร์นี้ไม่รองรับการแสดง PDF ฝังในหน้าเว็บ</strong>
              <p className="subtle-meta" style={{ margin: 0 }}>
                กรุณากดปุ่มด้านล่างเพื่อดาวน์โหลดหรือเปิดอ่านคู่มือฉบับเต็ม ({pageCount} หน้า)
              </p>
              <div className="manual-cta-group">
                <a
                  href={pdfUrl}
                  download={downloadFilename}
                  className="btn btn-primary btn-sm"
                >
                  <Download size={14} />
                  ดาวน์โหลด PDF
                </a>
                <a
                  href={pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm"
                >
                  <ExternalLink size={14} />
                  เปิดอ่านในแท็บใหม่
                </a>
              </div>
            </div>
          </object>
        </div>

        <div className="manual-security-note">
          <ShieldCheck size={16} style={{ color: 'var(--status-success)', flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <span>{securityNote}</span>
        </div>
      </section>
    </main>
  )
}
