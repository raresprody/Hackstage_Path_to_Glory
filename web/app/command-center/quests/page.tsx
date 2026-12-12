import type { Metadata } from "next";
import "../command-center.css";
import { QuestOps } from "@/components/quests/QuestOps";

export const metadata: Metadata = { title: "Challenge-uri TikTok · Command center" };

export default function QuestOpsPage() {
  return <QuestOps />;
}
