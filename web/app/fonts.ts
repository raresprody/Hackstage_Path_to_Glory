// Fonturile Nibiru Pulse, încărcate cu next/font (self-hosted la build, fără request la Google în runtime).
// Se aplică pe <html> în web/app/layout.tsx:
//   <html lang="ro" className={`${display.variable} ${body.variable} ${mono.variable}`}>
// Token-urile din pulse-tokens.css citesc --font-display, --font-body și --font-mono.
import { Space_Grotesk, Plus_Jakarta_Sans, Space_Mono } from "next/font/google";

// Titluri și cifre mari: 700, letter-spacing -0.04em, line-height 0.92. Accentul din titlu: 400.
export const display = Space_Grotesk({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "700"],
  variable: "--font-display",
  display: "swap",
});

// Textul interfeței.
export const body = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
  display: "swap",
});

// Exclusiv coduri de voucher și ceasuri / countdown-uri.
export const mono = Space_Mono({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "700"],
  variable: "--font-mono",
  display: "swap",
});
