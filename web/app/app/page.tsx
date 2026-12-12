import { AppScreen } from "@/components/pulse/AppScreen";
import { APP_ZONES, DEMO_APP_CHALLENGE, DEMO_APP_OFFER, MAP_ZONE, getPulseSnapshot } from "@/data/mockPulseData";

// Zonele, oferta, challenge-urile și Vault-ul vin din web/lib (AppScreen); mock-ul e doar baza și demo-ul.
export default function AppPage() {
  const snap = getPulseSnapshot();
  return (
    <AppScreen
      credits={snap.credits}
      nextReward={snap.next_reward}
      zones={APP_ZONES}
      here={MAP_ZONE[snap.you_are_at]}
      demo={DEMO_APP_OFFER}
      demoChallenge={DEMO_APP_CHALLENGE}
    />
  );
}
