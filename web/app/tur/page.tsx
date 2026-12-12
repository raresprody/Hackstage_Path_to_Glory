import type { Metadata } from "next";
import { Tour } from "@/components/tour/Tour";
import "../app/pulse-app.css";
import "./tour.css";

export const metadata: Metadata = {
  title: "Turul de 3 minute · Nibiru Pulse",
  description: "Pulse pas cu pas: command center, ecranul de lângă coadă, telefonul fanului și scanner-ul barmanului.",
};

export default function TourPage() {
  return <Tour />;
}
