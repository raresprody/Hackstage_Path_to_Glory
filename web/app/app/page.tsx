import { PulseApp } from "@/components/pulse/PulseApp";
import { APP_ZONES, DEMO_APP_OFFER, MAP_ZONE, getPulseSnapshot } from "@/data/mockPulseData";

// Datele vin din mock până la web/lib (OPS). Componentele primesc totul prin props.
export default function AppPage() {
  const snap = getPulseSnapshot();
  return (
    <PulseApp
      credits={snap.credits}
      nextReward={snap.next_reward}
      zones={APP_ZONES}
      here={MAP_ZONE[snap.you_are_at]}
      demo={DEMO_APP_OFFER}
    />
  );
}
