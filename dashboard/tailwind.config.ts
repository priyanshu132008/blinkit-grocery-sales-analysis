import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-jakarta)", "var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        ink: "var(--ink)",
        muted: "var(--muted)",
        surface: "var(--surface)",
        surfaceAlt: "var(--surface-alt)",
        line: "var(--line)",
        accent: "var(--accent)",
        yellow: "var(--yellow)",
        yellowSoft: "var(--yellow-soft)",
        green: "var(--green)",
        greenLight: "var(--green-light)",
        olive: "var(--olive)",
        orange: "var(--orange)",
      },
    },
  },
  plugins: [],
} satisfies Config;
