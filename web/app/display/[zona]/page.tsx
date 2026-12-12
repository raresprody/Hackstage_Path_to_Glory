import { notFound } from "next/navigation";
import { DisplayScreen } from "@/components/display/DisplayScreen";
import { ZONE_IDS, type ZoneId } from "@/lib/types";

export const generateStaticParams = () => ZONE_IDS.map((zona) => ({ zona }));

export default async function DisplayPage({ params }: { params: Promise<{ zona: string }> }) {
  const { zona } = await params;
  if (!ZONE_IDS.includes(zona as ZoneId)) notFound();
  return <DisplayScreen zone={zona as ZoneId} />;
}
