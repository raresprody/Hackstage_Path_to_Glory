import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#050507",
        card: "#111114",
        line: "#242428",
        pink: "#FFA0D1",
        lav: "#C1A5FC",
        sky: "#BCE7FF",
        gold: "#DDBB63",
        lime: "#74CA3B",
        danger: "#FF6A6A",
      },
      fontFamily: {
        sans: ["'Inter Tight'", "Inter", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["'JetBrains Mono'", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      keyframes: {
        ticker: { "0%": { transform: "translateX(0)" }, "100%": { transform: "translateX(-50%)" } },
        pop: { "0%": { transform: "scale(.96)", opacity: "0" }, "100%": { transform: "scale(1)", opacity: "1" } },
      },
      animation: {
        ticker: "ticker 60s linear infinite",
        pop: "pop .25s ease-out",
      },
    },
  },
  plugins: [],
} satisfies Config;
