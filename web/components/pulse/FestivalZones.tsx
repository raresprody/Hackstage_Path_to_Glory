"use client";

// Tab-ul Quests din /app: În festival (zonele, fiecare cu quest-urile ei) sau Acasă (câștigi bilete).
// Fiecare quest are un nivel (Easy / Medium / Hard) și o scară de premii pe vizualizări: după ce trimiți
// clipul, bara se umple din vizualizările și like-urile lui, iar treptele deblocate au „Claim QR”.

import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import type { AppChallenge, AppZone } from "@/data/mockPulseData";
import {
  AREAS,
  ZONE_BONUS_AT,
  areaOf,
  milestoneId,
  type Area,
  type AreaId,
  type Difficulty,
  type QuestProgress,
  type ZoneQuest,
} from "./zoneCatalog";
import { BassIcon, ChillIcon, FoodIcon, GateIcon, StageIcon } from "./icons";

const ICONS = { stage: StageIcon, bass: BassIcon, food: FoodIcon, chill: ChillIcon, gate: GateIcon } as const;
const HIGH = 0.75;
const LEVELS: { id: Difficulty | "all"; label: string }[] = [
  { id: "all", label: "Toate" },
  { id: "easy", label: "🟢 Easy" },
  { id: "medium", label: "🟡 Medium" },
  { id: "hard", label: "🔴 Hard" },
];
const LEVEL_NAME: Record<Difficulty, string> = { easy: "Easy", medium: "Medium", hard: "Hard" };

export type FlashChallenge = AppChallenge & { area?: string | null };

type Props = {
  quests: ZoneQuest[];
  flashes: FlashChallenge[];
  zones: AppZone[];
  /** cel mai bun clip al meu, pe quest */
  progress: Record<string, QuestProgress>;
  /** trimise din telefonul ăsta, încă fără răspuns de la server */
  sent: Record<string, true>;
  /** voucherele din Vault, după id: starea lor */
  vault: Record<string, string>;
  /** zona D1 → id-ul de pe hartă */
  mapOf: (wire: string) => string;
  onSubmit: (q: ZoneQuest) => void;
  onFlash: (c: AppChallenge) => void;
  onClaim: (q: ZoneQuest, step: number) => void;
  /** deschide harta cu drumul până la locul quest-ului */
  onRoute: (q: ZoneQuest) => void;
};

const short = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1).replace(".0", "")}k` : String(Math.round(n)));

export function FestivalZones(props: Props) {
  const { quests, flashes, zones, progress, mapOf, onFlash } = props;
  const [mode, setMode] = useState<"festival" | "home">("festival");
  const [area, setArea] = useState<AreaId | null>(null);
  const [level, setLevel] = useState<Difficulty | "all">("all");

  const questsIn = (a: AreaId) => quests.filter((q) => q.area === a);
  const flashIn = (a: AreaId) => flashes.find((f) => f.area === a);
  const busy = (a: Area) => (zones.find((z) => z.map_id === mapOf(a.wire))?.occupancy ?? 0) >= HIGH;
  const done = (a: AreaId) => questsIn(a).filter((q) => progress[q.quest_id]?.status === "approved").length;

  const list =
    mode === "home"
      ? quests.filter((q) => q.mode === "home")
      : quests.filter((q) => q.mode === "festival" && (!area || q.area === area) && (level === "all" || q.difficulty === level));
  const open = AREAS.find((a) => a.id === area);
  const flash = open ? flashIn(open.id) : undefined;

  return (
    <div className="pa-scroll">
      <div className="pa-fz__mode" role="tablist" aria-label="Mod">
        <button type="button" role="tab" aria-selected={mode === "festival"} onClick={() => setMode("festival")}>
          🎪 În festival
        </button>
        <button type="button" role="tab" aria-selected={mode === "home"} onClick={() => setMode("home")}>
          🏠 Acasă · câștigi bilete
        </button>
      </div>

      {mode === "festival" ? (
        <>
          <div className="pa-fz__rail" role="tablist" aria-label="Zone">
            {AREAS.map((a) => {
              const Icon = ICONS[a.icon];
              const f = flashIn(a.id);
              const n = questsIn(a.id).length + (f ? 1 : 0);
              return (
                <button
                  key={a.id}
                  type="button"
                  role="tab"
                  aria-selected={area === a.id}
                  className="pa-fz__card"
                  data-flash={f ? "true" : undefined}
                  onClick={() => setArea(area === a.id ? null : a.id)}
                >
                  <span className="pa-fz__icon">
                    <Icon />
                  </span>
                  <b className="pa-fz__name">{a.name}</b>
                  <span className="pa-fz__nick">{a.nick}</span>
                  <span className="pa-pass pa-pass--sm pa-fz__vibe">{a.vibe}</span>
                  <span className="pa-fz__count">
                    {n} {n === 1 ? "quest" : "quest-uri"}
                  </span>
                  {f ? <span className="pa-fz__flash">⚡ FLASH QUEST LIVE</span> : busy(a) ? <span className="pa-fz__hot">🔥 High Activity</span> : null}
                </button>
              );
            })}
          </div>

          <div className="pa-fz__pills" role="tablist" aria-label="Nivel">
            {LEVELS.map((l) => (
              <button key={l.id} type="button" role="tab" aria-selected={level === l.id} onClick={() => setLevel(l.id)}>
                {l.label}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={area ?? "all"} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
              {open ? (
                <>
                  <header className="pa-fz__head">
                    <div>
                      <h2 className="pulse-display">{open.name}</h2>
                      <p className="pa-fz__nick">
                        {open.nick} · {open.vibe}
                      </p>
                    </div>
                    <button type="button" className="pa-btn pa-btn--text" onClick={() => setArea(null)}>
                      Toate zonele
                    </button>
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
                  <ZoneBonus done={done(open.id)} total={questsIn(open.id).length} />
                </>
              ) : (
                <h2 className="pulse-display pa-fz__all">Toate zonele</h2>
              )}
              <QuestList {...props} list={list} empty="Niciun quest la nivelul ăsta aici. Încearcă alt nivel sau altă zonă." />
            </motion.div>
          </AnimatePresence>
        </>
      ) : (
        <>
          <h2 className="pulse-display pa-fz__all">Acasă</h2>
          <p className="pa-fz__lead">N-ai ajuns azi? Postează de acasă și câștigă bilete pentru mâine.</p>
          <QuestList {...props} list={list} empty="Niciun quest de acasă acum." />
        </>
      )}
    </div>
  );
}

function ZoneBonus({ done, total }: { done: number; total: number }) {
  const pct = Math.round((Math.min(done, ZONE_BONUS_AT) / ZONE_BONUS_AT) * 100);
  return (
    <section className="pa-fz__bonus" aria-label="Zone Master Bonus">
      <div className="pa-fz__bonushead">
        <b>Zone Master Bonus</b>
        <span className="pa-fz__mono">
          {Math.min(done, ZONE_BONUS_AT)}/{ZONE_BONUS_AT}
        </span>
      </div>
      <div className="pa-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <i style={{ width: `${pct}%` }} />
      </div>
      <p>
        {done >= ZONE_BONUS_AT
          ? "Ai deblocat premiul secret al zonei. Îl găsești în Vault."
          : `Completează ${ZONE_BONUS_AT}/${total} quest-uri în zona asta → premiu secret`}
      </p>
    </section>
  );
}

function QuestList({ list, empty, progress, sent, vault, onSubmit, onClaim, onRoute }: Props & { list: ZoneQuest[]; empty: string }) {
  if (!list.length) return <p className="pa-empty">{empty}</p>;
  return (
    <div className="pa-fz__quests">
      {list.map((q) => {
        const p = progress[q.quest_id];
        const st = p?.status ?? (sent[q.quest_id] ? "pending" : undefined);
        return (
          <motion.article key={q.quest_id} layout className="pa-fz__quest">
            <div className="pa-fz__tags">
              {q.difficulty ? (
                <span className="pa-pass pa-pass--sm pa-fz__lvl" data-lvl={q.difficulty}>
                  {LEVEL_NAME[q.difficulty]}
                </span>
              ) : (
                <span className="pa-pass pa-pass--sm pa-fz__lvl" data-lvl="home">
                  Bilete
                </span>
              )}
              <span className="pa-fz__fmt">{q.format_tag}</span>
            </div>
            <b className="pa-fz__title">{q.title}</b>
            <p className="pa-fz__prompt">{q.prompt}</p>
            {q.mode === "home" ? (
              <p className="pa-fz__where">🏠 Se face de acasă</p>
            ) : (
              <button type="button" className="pa-fz__where pa-fz__route" onClick={() => onRoute(q)}>
                📍 Arată drumul · {areaOf(q.area)?.name ?? "festival"}
              </button>
            )}
            <Ladder q={q} p={p?.status === "approved" ? p : undefined} vault={vault} onClaim={onClaim} />
            {st === "approved" ? null : st === "pending" ? (
              <p className="pa-fz__state">Clip trimis, se verifică. Scara pornește după aprobare.</p>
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
          </motion.article>
        );
      })}
    </div>
  );
}

function Ladder({ q, p, vault, onClaim }: { q: ZoneQuest; p?: QuestProgress; vault: Record<string, string>; onClaim: (q: ZoneQuest, step: number) => void }) {
  const ms = q.milestones;
  const views = p?.views ?? 0;
  const likes = p?.likes ?? 0;
  const got = new Set(p?.unlocked ?? []);
  const top = p ? Math.max(-1, ...got) : -1;
  // umplerea barei: treptele deblocate + cât din drum spre următoarea (vizualizări și like-uri, cea mai mică parte)
  const next = ms[top + 1];
  const prev = ms[Math.max(top, 0)];
  const part =
    p && next ? Math.max(0, Math.min(1, (views - prev.views) / Math.max(1, next.views - prev.views), (likes - prev.min_likes) / Math.max(1, next.min_likes - prev.min_likes))) : 0;
  const fill = top < 0 ? 0 : Math.min(100, ((top + part) / (ms.length - 1)) * 100);
  const missing = p && next ? [next.views > views && `${short(next.views - views)} views`, next.min_likes > likes && `${short(next.min_likes - likes)} likes`].filter(Boolean).join(" și ") : "";

  return (
    <div className="pa-fz__ladder">
      {p && (
        <p className="pa-fz__mono pa-fz__stats">
          {short(views)} views · {short(likes)} likes
        </p>
      )}
      <div className="pa-fz__track" aria-hidden>
        <i style={{ width: `${fill}%` }} />
      </div>
      <ol className="pa-fz__steps">
        {ms.map((m, i) => {
          const on = got.has(i);
          const vs = vault[milestoneId(q.quest_id, i)];
          return (
            <li key={i} data-on={on ? "true" : undefined} data-sponsor={m.sponsor ? "true" : undefined}>
              <span className="pa-fz__dot" />
              <b>{i === 0 ? "Postat" : `${short(m.views)}${i === ms.length - 1 ? "+" : ""}`}</b>
              <span className="pa-fz__rw">{m.reward_label}</span>
              {on &&
                (vs === "revoked" ? (
                  <span className="pa-fz__claimed" data-st="no">
                    Anulat
                  </span>
                ) : vs === "redeemed" ? (
                  <span className="pa-fz__claimed">Folosit</span>
                ) : (
                  <button type="button" className="pa-fz__claim" onClick={() => onClaim(q, i)}>
                    Claim QR
                  </button>
                ))}
            </li>
          );
        })}
      </ol>
      {missing && <p className="pa-fz__need">Până la următorul premiu: mai ai nevoie de {missing}.</p>}
    </div>
  );
}
