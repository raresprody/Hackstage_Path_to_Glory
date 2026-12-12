import type { Metadata } from "next";
import { CommandCenter } from "@/components/command-center/CommandCenter";

export const metadata: Metadata = { title: "Command center · Nibiru Pulse" };

export default function CommandCenterPage() {
  return <CommandCenter />;
}
