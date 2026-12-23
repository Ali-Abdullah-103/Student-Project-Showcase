/** Brand mark: graduation cap on a project box with a spark. Decorative – the brand text names it. */
export default function LogoMark({ size = 36, onDark = false }) {
  const cap = onDark ? "#ffffff" : "#1b2150";
  const spark = onDark ? "#1b2150" : "#ffffff";
  return (
    <svg className="logo-mark" width={size} height={size * 0.87} viewBox="0 0 120 104" aria-hidden="true" focusable="false">
      <path d="M22 50 L56 66 L56 102 L22 86 Z" fill="#3370ff" />
      <path d="M62 66 L96 50 L96 86 L62 102 Z" fill="#fbb81f" />
      <path d="M79 64 Q80 75 89 76 Q80 77 79 88 Q78 77 69 76 Q78 75 79 64 Z" fill={spark} />
      <path d="M2 30 L60 2 L118 30 L60 58 Z" fill={cap} />
      <path d="M48 30 H105 V62" stroke="#ff5d50" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx="48" cy="30" rx="6" ry="3.5" fill="#ff5d50" />
      <path d="M102 60 H108 L111 74 H99 Z" fill="#ff5d50" />
    </svg>
  );
}
