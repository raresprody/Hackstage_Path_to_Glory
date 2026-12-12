import type { Metadata } from "next";
import "../command-center.css";
import { QuestOps } from "@/components/quests/QuestOps";

export const metadata: Metadata = { title: "Challenge-uri video · Command center" };

export default function QuestOpsPage() {
  return <QuestOps />;
}
