import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#030303",
        panel: "#0a0a0a",
        card: "#111111",
        line: "rgba(255,255,255,0.08)",
        primary: "#22d3ee", // electric cyan
        accent: "#a855f7", // creative purple
        sky: "#22d3ee",
        pink: "#a855f7",
        lav: "#c084fc",
        gold: "#facc15",
        lime: "#4ade80",
        danger: "#ef4444",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["'JetBrains Mono'", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      keyframes: {
        ticker: { "0%": { transform: "translateX(0)" }, "100%": { transform: "translateX(-50%)" } },
        pop: { "0%": { transform: "scale(.96)", opacity: "0" }, "100%": { transform: "scale(1)", opacity: "1" } },
        rise: { "0%": { transform: "translateY(12px)", opacity: "0" }, "100%": { transform: "translateY(0)", opacity: "1" } },
        sweep: { "0%": { transform: "translateX(-100%)" }, "100%": { transform: "translateX(100%)" } },
      },
      boxShadow: {
        glow: "0 0 24px rgba(34,211,238,.45)",
        "glow-accent": "0 0 24px rgba(168,85,247,.45)",
        "3xl": "0 35px 60px -15px rgba(0,0,0,.8)",
      },
      animation: {
        ticker: "ticker 60s linear infinite",
        pop: "pop .25s ease-out",
        rise: "rise .45s cubic-bezier(0.16,1,0.3,1) both",
        sweep: "sweep 2.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
} satisfies Config;
