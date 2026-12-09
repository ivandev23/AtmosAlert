interface Props {
  className?: string
}

export function WeatherCloud({ className }: Props) {
  return (
    <svg
      className={className}
      viewBox="0 0 220 180"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <g className="cloud-body">
        <circle cx="74" cy="64" r="26" />
        <circle cx="146" cy="64" r="24" />
        <circle cx="110" cy="48" r="36" />
        <rect x="58" y="58" width="104" height="32" rx="16" />
      </g>
      <g className="cloud-rain">
        <rect x="70" y="104" width="6" height="18" rx="3" />
        <rect x="94" y="106" width="6" height="24" rx="3" />
        <rect x="118" y="102" width="6" height="20" rx="3" />
        <rect x="142" y="106" width="6" height="22" rx="3" />
      </g>
    </svg>
  )
}
