export default function TempioIcon({ size = 24, strokeWidth = 2, className = '', color = 'currentColor', ...props }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d="M3 9.5 12 3l9 6.5z" />
      <path d="M7 12.5v5" />
      <path d="M12 12.5v5" />
      <path d="M17 12.5v5" />
      <path d="M4 21h16" />
    </svg>
  )
}
