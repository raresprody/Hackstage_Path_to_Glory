import type { Metadata, Viewport } from "next";
import "../app/pulse-app.css";
import "./scanner.css";

export const metadata: Metadata = { title: "Scanner · Nibiru Pulse" };
export const viewport: Viewport = { themeColor: "#09090b", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function ScannerLayout({ children }: { children: React.ReactNode }) {
  return children;
}
