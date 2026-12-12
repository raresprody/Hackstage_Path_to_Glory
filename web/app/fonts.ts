// Fonturile Nibiru Pulse, încărcate cu next/font (self-hosted la build, fără request la Google în runtime).
// Se aplică pe <html> în web/app/layout.tsx:
//   <html lang="ro" className={`${display.variable} ${body.variable} ${mono.variable}`}>
// Token-urile din pulse-tokens.css citesc --font-display, --font-body și --font-mono.
import { Big_Shoulders_Display, Inter, JetBrains_Mono } from "next/font/google";

export const display = Big_Shoulders_Display({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "700", "800", "900"],
  variable: "--font-display",
  display: "swap",
});

export const body = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-body",
  display: "swap",
});

export const mono = JetBrains_Mono({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});
