import type { Metadata } from "next";
import { ParticipantQuests } from "@/components/quests/ParticipantQuests";

export const metadata: Metadata = { title: "Quest-uri · Nibiru Pulse" };

export default function AppPage() {
  return <ParticipantQuests />;
}
