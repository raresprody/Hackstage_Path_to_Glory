import type { Metadata } from "next";
import "../app/pulse-app.css";
import "./display.css";

export const metadata: Metadata = { title: "Display · Nibiru Pulse" };

export default function DisplayLayout({ children }: { children: React.ReactNode }) {
  return children;
}
