/**
 * PotatoLogo —— 1:1 复刻原版极简超清太极矢量图标（纯白/纯黑 + 0.7px 极细外描边，零厚黑框、任意分辨率锐利）
 */
export default function PotatoLogo({
  size = 26,
  className = '',
  rounded = true,
}: {
  size?: number;
  className?: string;
  rounded?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={{
        width: size,
        height: size,
        flexShrink: 0,
        display: 'block',
        borderRadius: rounded ? '50%' : 12,
      }}
      aria-label="Zaojing Studio"
    >
      <circle cx="32" cy="32" r="30.8" fill="#FFFFFF" />
      <path
        d="M 32 1.2 A 30.8 30.8 0 0 1 32 62.8 A 15.4 15.4 0 0 1 32 32 A 15.4 15.4 0 0 0 32 1.2 Z"
        fill="#000000"
      />
      <circle cx="32" cy="16.6" r="4.15" fill="#000000" />
      <circle cx="32" cy="47.4" r="4.15" fill="#FFFFFF" />
      <circle cx="32" cy="32" r="30.4" stroke="#666666" strokeWidth="0.7" strokeOpacity="0.65" />
    </svg>
  );
}
