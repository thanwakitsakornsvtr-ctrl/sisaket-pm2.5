export type DataAgencyId =
  | 'gistda'
  | 'air4thai'
  | 'dustboy'
  | 'open-meteo'
  | 'nasa-firms'

interface SourceLogoBadgeProps {
  agency: DataAgencyId
  size?: number
}

export function SourceLogoBadge({ agency, size = 40 }: SourceLogoBadgeProps) {
  switch (agency) {
    case 'gistda':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          className="source-logo-svg"
          aria-hidden="true"
        >
          <rect width="40" height="40" rx="10" fill="#0c4a6e" />
          <circle cx="20" cy="20" r="11" fill="none" stroke="#38bdf8" strokeWidth="1.8" />
          <ellipse
            cx="20"
            cy="20"
            rx="15"
            ry="6"
            transform="rotate(-24 20 20)"
            fill="none"
            stroke="#bae6fd"
            strokeWidth="1.5"
          />
          <circle cx="29" cy="14" r="2.4" fill="#fbbf24" />
          <text
            x="20"
            y="22.5"
            textAnchor="middle"
            fontSize="7.2"
            fontWeight="700"
            fill="#ffffff"
          >
            GISTDA
          </text>
        </svg>
      )

    case 'air4thai':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          className="source-logo-svg"
          aria-hidden="true"
        >
          <rect width="40" height="40" rx="10" fill="#065f46" />
          <path
            d="M11 24 C15 16, 22 14, 29 14 C27 21, 21 26, 13 26 Z"
            fill="#34d399"
            opacity="0.9"
          />
          <path
            d="M10 27 Q20 22 30 27"
            fill="none"
            stroke="#d1fae5"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <text
            x="20"
            y="11.5"
            textAnchor="middle"
            fontSize="6.2"
            fontWeight="700"
            fill="#ecfdf5"
          >
            PCD · 4T
          </text>
        </svg>
      )

    case 'dustboy':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          className="source-logo-svg"
          aria-hidden="true"
        >
          <rect width="40" height="40" rx="10" fill="#5b21b6" />
          <circle cx="20" cy="18" r="7.5" fill="#ddd6fe" />
          <circle cx="17.5" cy="17.5" r="1.3" fill="#4c1d95" />
          <circle cx="22.5" cy="17.5" r="1.3" fill="#4c1d95" />
          <path
            d="M17.5 21 Q20 23 22.5 21"
            fill="none"
            stroke="#4c1d95"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <text
            x="20"
            y="33.5"
            textAnchor="middle"
            fontSize="6.5"
            fontWeight="700"
            fill="#ede9fe"
          >
            CMU DB
          </text>
        </svg>
      )

    case 'open-meteo':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          className="source-logo-svg"
          aria-hidden="true"
        >
          <rect width="40" height="40" rx="10" fill="#0369a1" />
          <circle cx="24" cy="14" r="5" fill="#fbbf24" />
          <path
            d="M12 26 A5 5 0 0 1 16 17 A6 6 0 0 1 27 19 A4.5 4.5 0 0 1 28 26 Z"
            fill="#f0f9ff"
          />
          <text
            x="20"
            y="34.5"
            textAnchor="middle"
            fontSize="6"
            fontWeight="700"
            fill="#e0f2fe"
          >
            OPEN-METEO
          </text>
        </svg>
      )

    case 'nasa-firms':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          className="source-logo-svg"
          aria-hidden="true"
        >
          <rect width="40" height="40" rx="10" fill="#1e3a8a" />
          <circle cx="20" cy="20" r="12" fill="none" stroke="#ef4444" strokeWidth="1.8" />
          <path
            d="M20 11 C23 15, 25 18, 24 22 C23 25, 17 25, 16 22 C15 18, 17 15, 20 11 Z"
            fill="#f97316"
          />
          <text
            x="20"
            y="35"
            textAnchor="middle"
            fontSize="6"
            fontWeight="700"
            fill="#dbeafe"
          >
            NASA FIRMS
          </text>
        </svg>
      )
  }
}
