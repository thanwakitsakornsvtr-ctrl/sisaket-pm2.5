import { useState } from 'react'
import {
  CheckCircle2,
  Database,
  HardDriveDownload,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { StatusBadge } from '../ui/StatusBadge'
import type { AdminStatusReport } from '../../types/pm25'
import { formatThaiDateTime } from './formatters'

interface AdminMaintenancePanelProps {
  status: AdminStatusReport | null
  collecting: boolean
  busyAction: boolean
  onCollectNow: () => Promise<void>
  onWalCheckpoint: () => Promise<void>
  onIntegrityCheck: () => Promise<void>
  onPruneData: (retentionDays: number) => Promise<void>
}

export function AdminMaintenancePanel({
  status,
  collecting,
  busyAction,
  onCollectNow,
  onWalCheckpoint,
  onIntegrityCheck,
  onPruneData,
}: AdminMaintenancePanelProps) {
  const [retentionDays, setRetentionDays] = useState<number>(30)
  const [collectConfirmOpen, setCollectConfirmOpen] = useState(false)
  const [walConfirmOpen, setWalConfirmOpen] = useState(false)
  const [pruneConfirmOpen, setPruneConfirmOpen] = useState(false)

  if (!status) return null

  return (
    <div className="section-stack">
      <section className="simple-card section-stack">
        <div className="card-header-row">
          <div>
            <h3 className="section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <Database size={18} />
              เครื่องมือบำรุงรักษาฐานข้อมูลและตัวเก็บข้อมูล
            </h3>
            <p className="subtle-meta" style={{ margin: '2px 0 0', fontSize: '0.8rem' }}>
              ไฟล์ฐานข้อมูล: <code className="font-mono">{status.dbPath}</code> • รอบเก็บอัตโนมัติทุก {status.collectIntervalMinutes} นาที
            </p>
          </div>
          <StatusBadge tone={status.nasaFirmsConfigured ? 'success' : 'warning'}>
            {status.nasaFirmsConfigured
              ? 'NASA FIRMS พร้อมใช้งาน'
              : 'ยังไม่ได้ตั้งค่าคีย์ NASA FIRMS'}
          </StatusBadge>
        </div>

        <div className="maintenance-actions-grid">
          <div className="maintenance-action-card">
            <strong>เก็บข้อมูลระบบทันที (Collector)</strong>
            <p className="subtle-meta">
              ดึงข้อมูล GISTDA, พยากรณ์ 3 ชม., Open-Meteo Wind และจุดความร้อน NASA FIRMS รอบใหม่ลง SQLite ทันที
            </p>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={collecting || busyAction}
              onClick={() => setCollectConfirmOpen(true)}
            >
              <RefreshCw size={14} className={collecting ? 'spin' : ''} />
              {collecting ? 'กำลังเก็บข้อมูล...' : 'สั่งเก็บข้อมูลเดี๋ยวนี้'}
            </button>
          </div>

          <div className="maintenance-action-card">
            <strong>บีบอัด WAL Checkpoint</strong>
            <p className="subtle-meta">
              รวมข้อมูลจากไฟล์ <code>.sqlite-wal</code> กลับเข้าสู่ไฟล์ฐานข้อมูลหลัก (<code>TRUNCATE</code>) เพื่อลดขนาดไฟล์ค้าง
            </p>
            <button
              type="button"
              className="btn btn-sm"
              disabled={busyAction}
              onClick={() => setWalConfirmOpen(true)}
            >
              <HardDriveDownload size={14} />
              ทำ WAL Checkpoint
            </button>
          </div>

          <div className="maintenance-action-card">
            <strong>ตรวจความสมบูรณ์ SQLite</strong>
            <p className="subtle-meta">
              รันคำสั่ง <code>PRAGMA integrity_check</code> เพื่อยืนยันว่า B-Tree และ Index ของฐานข้อมูลไม่เสียหาย
            </p>
            <button
              type="button"
              className="btn btn-sm"
              disabled={busyAction}
              onClick={() => void onIntegrityCheck()}
            >
              <ShieldCheck size={14} />
              ตรวจสอบ Integrity
            </button>
          </div>

          <div className="maintenance-action-card">
            <strong>ล้างบันทึกประวัติเก่า (Prune Logs)</strong>
            <p className="subtle-meta">
              ลบประวัติ <code>app_metrics_snapshots</code>, <code>collector_runs</code> และแจ้งเตือนที่รับทราบแล้วที่เก่ากว่ากำหนด
            </p>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <select
                className="filter-select"
                style={{ width: 'auto', minHeight: '34px', fontSize: '0.82rem' }}
                value={retentionDays}
                aria-label="เลือกระยะเวลาเก็บรักษาบันทึก"
                onChange={(e) => setRetentionDays(Number(e.target.value))}
              >
                <option value={14}>เก็บไว้ 14 วันล่าสุด</option>
                <option value={30}>เก็บไว้ 30 วันล่าสุด</option>
                <option value={60}>เก็บไว้ 60 วันล่าสุด</option>
                <option value={90}>เก็บไว้ 90 วันล่าสุด</option>
              </select>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={busyAction}
                onClick={() => setPruneConfirmOpen(true)}
              >
                <Trash2 size={14} />
                ล้างบันทึกเก่า
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="simple-card section-stack">
        <h4 className="section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          <CheckCircle2 size={17} />
          ประวัติการทำงานของ Collector 10 รอบล่าสุด
        </h4>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>เวลาที่ทำงานเสร็จ</th>
                <th>สถานะ</th>
                <th className="num">PM2.5</th>
                <th className="num">ลม</th>
                <th className="num">Hotspots</th>
                <th>บันทึก</th>
              </tr>
            </thead>
            <tbody>
              {status.recentRuns.map((run) => (
                <tr key={run.id}>
                  <td className="tabular-nums">{formatThaiDateTime(run.finished_at)}</td>
                  <td>
                    <StatusBadge tone={run.status === 'ok' ? 'success' : 'danger'}>
                      {run.status}
                    </StatusBadge>
                  </td>
                  <td className="num tabular-nums">{run.pm25_rows}</td>
                  <td className="num tabular-nums">{run.wind_rows}</td>
                  <td className="num tabular-nums">{run.hotspot_rows}</td>
                  <td className="subtle-meta font-mono" style={{ fontSize: '0.78rem' }}>
                    {run.notes}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmDialog
        open={collectConfirmOpen}
        tone="primary"
        title="ยืนยันการเก็บข้อมูลรอบใหม่ทันที"
        description="ระบบจะเชื่อมต่อ GISTDA, Open-Meteo และ NASA FIRMS เพื่ออัปเดตฐานข้อมูล ซึ่งอาจใช้เวลา 10–30 วินาที"
        confirmLabel="เริ่มเก็บข้อมูล"
        cancelLabel="ยกเลิก"
        busy={collecting}
        onConfirm={async () => {
          setCollectConfirmOpen(false)
          await onCollectNow()
        }}
        onCancel={() => setCollectConfirmOpen(false)}
      />

      <ConfirmDialog
        open={walConfirmOpen}
        tone="primary"
        title="ยืนยันการทำ WAL Checkpoint"
        description="ระบบจะรัน PRAGMA wal_checkpoint(TRUNCATE) เพื่อรวมข้อมูลจากไฟล์ WAL กลับเข้าฐานข้อมูลหลัก"
        confirmLabel="ดำเนินการ"
        cancelLabel="ยกเลิก"
        busy={busyAction}
        onConfirm={async () => {
          setWalConfirmOpen(false)
          await onWalCheckpoint()
        }}
        onCancel={() => setWalConfirmOpen(false)}
      />

      <ConfirmDialog
        open={pruneConfirmOpen}
        tone="danger"
        title={`ยืนยันการล้างบันทึกเก่ากว่า ${retentionDays} วัน`}
        description="บันทึก Application Metrics, ประวัติ Collector และ Alert Log ที่รับทราบแล้วซึ่งเก่ากว่าช่วงที่เลือกจะถูกลบถาวร (ข้อมูล PM2.5 รายชั่วโมงจะยังอยู่ครบ)"
        confirmLabel="ยืนยันลบข้อมูลเก่า"
        cancelLabel="ยกเลิก"
        busy={busyAction}
        onConfirm={async () => {
          setPruneConfirmOpen(false)
          await onPruneData(retentionDays)
        }}
        onCancel={() => setPruneConfirmOpen(false)}
      />
    </div>
  )
}
