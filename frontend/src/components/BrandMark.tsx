interface BrandMarkProps {
  size?: number
}

export function BrandMark({ size = 36 }: BrandMarkProps) {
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
      <rect
        width="36"
        height="36"
        rx="9"
        fill="var(--accent-primary)"
      />
      <circle
        cx="18"
        cy="17"
        r="9.5"
        stroke="rgba(255,255,255,0.32)"
        strokeWidth="1.5"
      />
      <path
        d="M9.5 18.5C11.8 15.8 14.2 15.8 16.5 18.2C18.8 20.6 21.2 20.6 26.5 15.5"
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11 23C13.2 21.3 15.5 21.3 18 22.8C20.5 24.3 22.8 23.8 25 21.5"
        stroke="rgba(255,255,255,0.78)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="24.5" cy="11.5" r="2.2" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="1.1" />
    </svg>
  )
}
