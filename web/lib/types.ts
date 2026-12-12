/**
 * Tipurile contractului, din docs/openapi.json (sursa: modelele Pydantic din ai/, D6).
 * api-types.ts e generat: `pnpm gen:api`. Nu-l edita de mână.
 */
import type { components } from "./api-types";

type S = components["schemas"];

export type Zone = S["Zone"];
export type Offer = S["Offer"];
export type Kpi = S["Kpi"];
export type State = S["State"];
export type DecisionEntry = S["DecisionEntry"];
export type Quest = S["Quest"];
export type Clip = S["Clip"];
export type WalletItem = S["WalletItem"];
export type Validation = S["Validation"];
export type ValidationResult = S["ValidationResult"];
export type ZoneForecast = S["ZoneForecast"];
export type BanditArm = S["BanditArm"];
export type Health = S["Health"];
export type ClaimResponse = S["ClaimResponse"];
export type QuestCreate = S["QuestCreate"];
export type ManualOffer = S["ManualOffer"];

export type ZoneId = "mainstage" | "south_bar" | "sponsor_arena" | "underground";
export type RewardType = "fasttrack" | "softdrink" | "credits" | "merch" | "discount";
export type ScanOutcome = ValidationResult["outcome"];

/** Mesajele de pe WebSocket (D7): { type, ts, data }. */
export type PulseMessage =
  | { type: "state"; ts: number; data: State }
  | { type: "offer.created" | "offer.rotated"; ts: number; data: Offer }
  | { type: "offer.expired"; ts: number; data: { offer_id: string; reason: string; claimed: number } }
  | { type: "validation"; ts: number; data: ValidationResult & { zone: ZoneId } }
  | { type: "decision"; ts: number; data: DecisionEntry }
  | { type: "decision.explained"; ts: number; data: { id: number; ai_text: string; ai_model: string; label: string } }
  | { type: "quest.created"; ts: number; data: Quest }
  | { type: "quest.expired"; ts: number; data: { quest_id: string; reason: string; visits: number } }
  | { type: "clip.created" | "clip.approved"; ts: number; data: Clip }
  | { type: "clip.flagged"; ts: number; data: Clip & { was_on_screens: boolean } }
  | { type: "clips.views"; ts: number; data: { clips: Pick<Clip, "clip_id" | "views" | "likes" | "views_prev">[] } }
  | { type: "wallet.reward"; ts: number; data: { device_id: string; item: WalletItem } }
  | { type: "sim.reset"; ts: number; data: { sim_time: string } };

export const ZONE_IDS: ZoneId[] = ["mainstage", "south_bar", "sponsor_arena", "underground"];
