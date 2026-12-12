import type { Metadata } from "next";
import { QuestOps } from "@/components/quests/QuestOps";

export const metadata: Metadata = { title: "Quest-uri TikTok · Command center" };

export default function QuestOpsPage() {
  return <QuestOps />;
}
