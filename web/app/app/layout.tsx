import type { Metadata, Viewport } from "next";
import "./pulse-app.css";

export const metadata: Metadata = {
  title: "Pulse · Nibiru",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Pulse", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#09090b",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return children;
}
