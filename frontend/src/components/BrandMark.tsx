import { useId } from 'react'

interface BrandMarkProps {
  size?: number
}

export function BrandMark({ size = 36 }: BrandMarkProps) {
  const uid = useId()
  const bgGradId = `brand-bg-${uid}`
  const leafGradId = `brand-leaf-${uid}`

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="brand-mark-svg"
    >
      <defs>
        <linearGradient id={bgGradId} x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#075985" />
          <stop offset="55%" stopColor="#0284c7" />
          <stop offset="100%" stopColor="#0ea5e9" />
        </linearGradient>
        <linearGradient id={leafGradId} x1="15" y1="10" x2="21" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7dd3fc" />
          <stop offset="100%" stopColor="#34d399" />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="10" fill={`url(#${bgGradId})`} />
      <circle
        cx="18"
        cy="18"
        r="11.5"
        stroke="rgba(255,255,255,0.34)"
        strokeWidth="1.5"
      />
      <path
        d="M18 6.5A11.5 11.5 0 0 1 28.4 13"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M18 29.5A11.5 11.5 0 0 1 8.8 25"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M15.5 15.2C15.5 12.6 17.8 11 20.5 11.2C20.7 13.8 19.1 16 16.5 16C16.1 16 15.8 15.8 15.5 15.2Z"
        fill={`url(#${leafGradId})`}
      />
      <path
        d="M11 19H21.5C22.9 19 23.8 18.1 23.8 17C23.8 16 23 15.3 22 15.4"
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M13 22.5H19.8C21 22.5 21.8 23.2 21.8 24.2C21.8 25.1 21 25.7 20 25.6"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
