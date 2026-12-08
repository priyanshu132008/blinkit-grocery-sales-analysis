/** Official Blinkit wordmark: lowercase geometric `blink` (charcoal) + `it` (green),
 *  with the "India's Last Minute App" tagline underneath, on Blinkit Yellow. */
export function BlinkitLogo({ compact = false }: { compact?: boolean }) {
  return (
    <svg
      viewBox={compact ? "0 0 150 40" : "0 0 150 62"}
      role="img"
      aria-label="Blinkit — India's Last Minute App"
      className="w-auto"
      style={{ height: compact ? 28 : 34 }}
    >
      {!compact && (
        <text
          x="4"
          y="56"
          fill="#1F1F1F"
          fillOpacity="0.85"
          fontSize="9.5"
          fontFamily="Inter, sans-serif"
          fontWeight="500"
          letterSpacing="0.2"
        >
          India&apos;s Last Minute App
        </text>
      )}
      <text
        x="0"
        y={compact ? 28 : 38}
        fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        fontWeight="800"
        fontSize={compact ? 26 : 30}
        letterSpacing="-1"
      >
        <tspan fill="#1F1F1F">blink</tspan>
        <tspan fill="#0C831F">it</tspan>
      </text>
    </svg>
  );
}
