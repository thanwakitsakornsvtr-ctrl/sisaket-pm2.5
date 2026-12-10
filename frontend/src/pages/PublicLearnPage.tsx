import { useEffect, useState } from 'react'
import { Layers, Moon, Wind } from 'lucide-react'
import { DayNightInversionSim } from '../components/public/learn/DayNightInversionSim'
import { PmRatioSimulator } from '../components/public/learn/PmRatioSimulator'
import { WindDispersionSimulator } from '../components/public/learn/WindDispersionSimulator'
import { publicRepository } from '../services/public/publicRepository'

export type LearnTopicKey = 'pm' | 'wind' | 'daynight'

interface PublicLearnPageProps {
  initialTopic?: LearnTopicKey
  onTopicChange?: (topic: LearnTopicKey) => void
}

const TOPICS: Array<{
  key: LearnTopicKey
  label: string
  subtitle: string
  icon: typeof Layers
}> = [
  {
    key: 'pm',
    label: 'PM2.5 vs PM10',
    subtitle: 'ต่างกันอย่างไร & 3 สถานการณ์',
    icon: Layers,
  },
  {
    key: 'wind',
    label: 'ความเร็วลมกับการสะสมฝุ่น',
    subtitle: 'ลม < 5 หรือ > 15 km/h ต่างกันยังไง',
    icon: Wind,
  },
  {
    key: 'daynight',
    label: 'กลางวัน vs กลางคืน',
    subtitle: 'ทำไมกลางคืนค่าฝุ่นมักสูงกว่า',
    icon: Moon,
  },
]

export function PublicLearnPage({
  initialTopic = 'pm',
  onTopicChange,
}: PublicLearnPageProps) {
  const [topic, setTopic] = useState<LearnTopicKey>(initialTopic)
  const [liveWindKmh, setLiveWindKmh] = useState<number | null>(null)

  useEffect(() => {
    setTopic(initialTopic)
  }, [initialTopic])

  // Non-blocking fetch of current Sisaket wind speed for interactive wind preset
  useEffect(() => {
    const controller = new AbortController()
    publicRepository
      .overview(controller.signal)
      .then((res) => {
        if (typeof res.avgWindSpeedKmh === 'number') {
          setLiveWindKmh(res.avgWindSpeedKmh)
        }
      })
      .catch(() => {
        // Non-blocking: learning simulators work fully offline/without live telemetry
      })
    return () => controller.abort()
  }, [])

  const handleSelectTopic = (next: LearnTopicKey) => {
    setTopic(next)
    onTopicChange?.(next)
  }

  return (
    <main className="page-container page-container-learn section-stack">
      <section className="weather-panel" aria-label="เลือกหัวข้อการเรียนรู้">
        <div className="learn-topic-nav" role="tablist" aria-label="หัวข้อเรื่องฝุ่น">
          {TOPICS.map((item) => {
            const Icon = item.icon
            const isSelected = topic === item.key
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`learn-topic-btn ${isSelected ? 'active' : ''}`}
                onClick={() => handleSelectTopic(item.key)}
              >
                <span className="learn-topic-icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <span className="learn-topic-text">
                  <strong>{item.label}</strong>
                  <small>{item.subtitle}</small>
                </span>
              </button>
            )
          })}
        </div>

        <div className="learn-stage-body" role="tabpanel">
          {topic === 'pm' && <PmRatioSimulator />}
          {topic === 'wind' && <WindDispersionSimulator liveWindKmh={liveWindKmh} />}
          {topic === 'daynight' && <DayNightInversionSim />}
        </div>
      </section>
    </main>
  )
}
