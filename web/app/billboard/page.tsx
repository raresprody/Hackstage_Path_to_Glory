import type { Metadata } from "next";
import { Billboard } from "@/components/quests/Billboard";

export const metadata: Metadata = { title: "Billboard · Nibiru Pulse" };

export default function BillboardPage() {
  return <Billboard />;
}
