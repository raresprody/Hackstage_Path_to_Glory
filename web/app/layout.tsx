import type { Metadata } from "next";
import { body, display, mono } from "./fonts";
import "./globals.css";
import { RegisterSW } from "@/components/pwa/RegisterSW";

export const metadata: Metadata = {
  title: "Nibiru Pulse",
  description: "Pulse trimite oamenii de la coada de la festival la barul liber de lângă, cu un motiv să meargă.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ro" className={`${display.variable} ${body.variable} ${mono.variable} h-full antialiased`}>
      <body className="min-h-full">
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
