"use client";

// Tab-ul Quests din /app: zonele festivalului, fiecare cu quest-urile ei TikTok de azi.
// Grilă de zone → zona aleasă (switcher orizontal, Zone Master Bonus, cardurile de quest).
// Flash-urile active se văd pe cardul zonei („⚡ FLASH QUEST LIVE”) și se deschid ca un challenge.

import { useState } from "react";
import type { AppChallenge, AppZone } from "@/data/mockPulseData";
import { AREAS, ZONE_BONUS_AT, type Area, type AreaId, type ClipState, type ZoneQuest } from "./zoneCatalog";
import { BassIcon, ChillIcon, FoodIcon, GateIcon, StageIcon } from "./icons";

const ICONS = { stage: StageIcon, bass: BassIcon, food: FoodIcon, chill: ChillIcon, gate: GateIcon } as const;
const HIGH = 0.75;

export type FlashChallenge = AppChallenge & { area?: string | null };

type Props = {
  quests: ZoneQuest[];
  flashes: FlashChallenge[];
  zones: AppZone[];
  /** starea clipurilor mele, pe quest */
  mine: Record<string, ClipState>;
  /** trimise din telefonul ăsta, încă fără răspuns de la server */
  sent: Record<string, true>;
  /** zona D1 → id-ul de pe hartă */
  mapOf: (wire: string) => string;
  onSubmit: (q: ZoneQuest) => void;
  onFlash: (c: AppChallenge) => void;
};

export function FestivalZones({ quests, flashes, zones, mine, sent, mapOf, onSubmit, onFlash }: Props) {
  const [open, setOpen] = useState<AreaId | null>(null);

  const questsIn = (a: AreaId) => quests.filter((q) => q.area === a);
  const flashIn = (a: AreaId) => flashes.find((f) => f.area === a);
  const busy = (a: Area) => (zones.find((z) => z.map_id === mapOf(a.wire))?.occupancy ?? 0) >= HIGH;
  const done = (a: AreaId) => questsIn(a).filter((q) => mine[q.quest_id] === "approved").length;

  const area = AREAS.find((a) => a.id === open);

  if (!area) {
    return (
      <div className="pa-scroll">
        <h2 className="pulse-display">Zone</h2>
        <p className="pa-fz__lead">Alege o zonă. Fiecare are quest-urile ei TikTok de azi și un premiu secret.</p>
        <div className="pa-fz__grid">
          {AREAS.map((a) => {
            const Icon = ICONS[a.icon];
            const flash = flashIn(a.id);
            const n = questsIn(a.id).length + (flash ? 1 : 0);
            const d = done(a.id);
            return (
              <button key={a.id} type="button" className="pa-fz__card" data-flash={flash ? "true" : undefined} onClick={() => setOpen(a.id)}>
                <span className="pa-fz__icon">
                  <Icon />
                </span>
                <b className="pa-fz__name">{a.name}</b>
                <span className="pa-fz__nick">{a.nick}</span>
                <span className="pa-pass pa-pass--sm pa-fz__vibe">{a.vibe}</span>
                <span className="pa-fz__count">
                  {n} {n === 1 ? "quest activ" : "quest-uri active"}
                  {d > 0 && ` · ${Math.min(d, ZONE_BONUS_AT)}/${ZONE_BONUS_AT}`}
                </span>
                {flash ? (
                  <span className="pa-fz__flash">⚡ FLASH QUEST LIVE</span>
                ) : busy(a) ? (
                  <span className="pa-fz__hot">🔥 High Activity</span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const list = questsIn(area.id);
  const flash = flashIn(area.id);
  const d = done(area.id);
  const pct = Math.round((Math.min(d, ZONE_BONUS_AT) / ZONE_BONUS_AT) * 100);
  const Icon = ICONS[area.icon];

  return (
    <div className="pa-scroll">
      <button type="button" className="pa-btn pa-btn--text pa-fz__back" onClick={() => setOpen(null)}>
        ← Înapoi la zone
      </button>
      <div className="pa-fz__switch" role="tablist" aria-label="Zone">
        {AREAS.map((a) => (
          <button key={a.id} type="button" role="tab" aria-selected={a.id === area.id} data-flash={flashIn(a.id) ? "true" : undefined} onClick={() => setOpen(a.id)}>
            {a.name}
          </button>
        ))}
      </div>

      <header className="pa-fz__head">
        <span className="pa-fz__icon">
          <Icon />
        </span>
        <div>
          <h2 className="pulse-display">{area.name}</h2>
          <p className="pa-fz__nick">
            {area.nick} · {area.vibe}
          </p>
        </div>
      </header>

      {flash && (
        <button type="button" className="pa-fz__flashcard" onClick={() => onFlash(flash)}>
          <span className="pa-fz__flash">⚡ FLASH QUEST LIVE</span>
          <b>{flash.title}</b>
          <span>
            {flash.reward_label} · {flash.slots_left} locuri
          </span>
        </button>
      )}

      <section className="pa-fz__bonus" aria-label="Zone Master Bonus">
        <div className="pa-fz__bonushead">
          <b>Zone Master Bonus</b>
          <span className="pa-fz__mono">
            {Math.min(d, ZONE_BONUS_AT)}/{ZONE_BONUS_AT}
          </span>
        </div>
        <div className="pa-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ width: `${pct}%` }} />
        </div>
        <p>
          {d >= ZONE_BONUS_AT
            ? "Ai deblocat premiul secret al zonei. Îl găsești în Vault."
            : `Completează ${ZONE_BONUS_AT}/${list.length} quest-uri în zona asta → premiu secret`}
        </p>
      </section>

      <div className="pa-fz__quests">
        {list.map((q) => {
          const st = mine[q.quest_id] ?? (sent[q.quest_id] ? "pending" : undefined);
          return (
            <article key={q.quest_id} className="pa-fz__quest">
              <div className="pa-fz__qhead">
                <b>{q.title}</b>
                <span className="pa-pass pa-pass--pop pa-pass--sm">{q.format_tag}</span>
              </div>
              <p className="pa-fz__prompt">{q.prompt}</p>
              <span className="pa-pass pa-pass--free pa-pass--sm pa-fz__reward">{q.reward_label}</span>
              {st === "approved" ? (
                <p className="pa-fz__state" data-st="ok">
                  Aprobat. Premiul e în Vault.
                </p>
              ) : st === "pending" ? (
                <p className="pa-fz__state">Clip trimis, se verifică.</p>
              ) : (
                <>
                  {st === "rejected" && (
                    <p className="pa-fz__state" data-st="no">
                      Clipul n-a trecut verificarea.
                    </p>
                  )}
                  <button type="button" className="pa-btn pa-btn--free pa-btn--wide" onClick={() => onSubmit(q)}>
                    Trimite TikTok
                  </button>
                </>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
