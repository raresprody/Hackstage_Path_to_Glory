import type { Config } from "tailwindcss";

/*
 * Visual language taken from nibiru.net (Dec 2026):
 * black ground, #111 cards on #242424 hairlines, pastel pink primary (#FFA0D1) with black text,
 * lavender #C1A5FC, sky #BCE7FF, gold #DDBB63, green #74CA3B, danger #FF6A6A,
 * bold uppercase grotesk headings, pill buttons.
 * Tailwind's amber/orange, cyan, emerald and red scales are remapped onto that palette
 * so every existing state colour (urgency, telemetry, success, error) follows the brand.
 */
const pink = { 50: "#fff1f8", 100: "#ffe0ef", 200: "#ffc6e3", 300: "#ffb3da", 400: "#ffa0d1", 500: "#f872b7", 600: "#ed4b9b", 700: "#db2475", 800: "#bd145c", 900: "#8a0f43", 950: "#4d0825" };
const sky = { 50: "#f2faff", 100: "#e3f4ff", 200: "#d2edff", 300: "#bce7ff", 400: "#9fd8fb", 500: "#7cc4f0", 600: "#4fa3d6", 700: "#2f7fae", 800: "#1f5d82", 900: "#163f57", 950: "#0c2433" };
const green = { 50: "#f3fbec", 100: "#e6f6da", 200: "#cdeeb5", 300: "#a7df82", 400: "#8fd65e", 500: "#74ca3b", 600: "#5ca92b", 700: "#478323", 800: "#355f1b", 900: "#243f13", 950: "#13220a" };
const danger = { 50: "#fff2f2", 100: "#ffe1e1", 200: "#ffc4c4", 300: "#ff9d9d", 400: "#ff8282", 500: "#ff6a6a", 600: "#e94b4b", 700: "#c53636", 800: "#9b2727", 900: "#6e1c1c", 950: "#3d0f0f" };

const config: Config = {
  content: ["./src/**/*.{ts,tsx}", "./mock/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#000000",
        glass: "#111111",
        plasma: "#C1A5FC",
        magenta: "#FFA0D1",
        cyber: "#BCE7FF",
        solar: "#DDBB63",
        flare: "#FF6A6A",
        amber: pink,
        orange: pink,
        cyan: sky,
        emerald: { ...green, neon: "#74CA3B" },
        red: danger,
      },
      fontFamily: {
        sans: ["'Inter Tight'", "'Helvetica Neue'", "Helvetica", "Arial", "sans-serif"],
        display: ["'Inter Tight'", "'Helvetica Neue'", "Helvetica", "Arial", "sans-serif"],
        mono: ["'Inter Tight'", "'Helvetica Neue'", "Helvetica", "Arial", "sans-serif"],
        code: ["'JetBrains Mono'", "ui-monospace", "monospace"],
      },
      keyframes: {
        pulseGlow: {
          "0%,100%": { boxShadow: "0 0 0 0 rgba(255,160,209,0.5)" },
          "50%": { boxShadow: "0 0 28px 4px rgba(255,160,209,0.35)" },
        },
        radar: { "0%": { transform: "rotate(0deg)" }, "100%": { transform: "rotate(360deg)" } },
        shimmer: { "0%": { backgroundPosition: "-200% 0" }, "100%": { backgroundPosition: "200% 0" } },
      },
      animation: {
        pulseGlow: "pulseGlow 1.8s ease-in-out infinite",
        radar: "radar 4s linear infinite",
        shimmer: "shimmer 3s linear infinite",
      },
    },
  },
  plugins: [],
};
export default config;
