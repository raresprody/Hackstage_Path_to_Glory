"use client";

// Tab-ul Quests din /app: În festival (zonele, fiecare cu quest-urile ei) sau Acasă (câștigi bilete).
// Fiecare quest are un nivel (Easy / Medium / Hard) și o scară de premii pe vizualizări: după ce trimiți
// clipul, bara se umple din vizualizările și like-urile lui, iar treptele deblocate au QR pentru bar/intrare.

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
import {
  ArrowRightIcon,
  BassIcon,
  BoltIcon,
  CheckIcon,
  ChillIcon,
  CopyIcon,
  FoodIcon,
  GateIcon,
  HomeIcon,
  RouteIcon,
  StageIcon,
} from "./icons";

const ICONS = { stage: StageIcon, bass: BassIcon, food: FoodIcon, chill: ChillIcon, gate: GateIcon } as const;
const HIGH = 0.75;
const FREE = 0.4;
const LEVELS: { id: Difficulty | "all"; label: string; bars: number }[] = [
  { id: "all", label: "Toate", bars: 0 },
  { id: "easy", label: "Easy", bars: 1 },
  { id: "medium", label: "Medium", bars: 2 },
  { id: "hard", label: "Hard", bars: 3 },
];
const LEVEL_NAME: Record<Difficulty, string> = { easy: "Easy", medium: "Medium", hard: "Hard" };
const LEVEL_BARS: Record<Difficulty, number> = { easy: 1, medium: 2, hard: 3 };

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

function LevelBars({ active }: { active: number }) {
  return (
    <span className="pa-fz__bars" aria-hidden>
      <i data-on={active >= 1 || undefined} />
      <i data-on={active >= 2 || undefined} />
      <i data-on={active >= 3 || undefined} />
    </span>
  );
}

export function FestivalZones(props: Props) {
  const { quests, flashes, zones, progress, mapOf, onFlash } = props;
  const [mode, setMode] = useState<"festival" | "home">("festival");
  const [area, setArea] = useState<AreaId | null>(null);
  const [level, setLevel] = useState<Difficulty | "all">("all");

  const festivalQuests = quests.filter((q) => q.mode === "festival");
  const homeQuests = quests.filter((q) => q.mode === "home");
  const questsIn = (a: AreaId) => festivalQuests.filter((q) => q.area === a);
  const flashIn = (a: AreaId) => flashes.find((f) => f.area === a);
  const zoneInfo = (a: Area) => zones.find((z) => z.map_id === mapOf(a.wire));
  const done = (a: AreaId) => questsIn(a).filter((q) => progress[q.quest_id]?.status === "approved").length;
  const totalApproved = quests.filter((q) => progress[q.quest_id]?.status === "approved").length;

  const baseFestival = festivalQuests.filter((q) => !area || q.area === area);

  const list =
    mode === "home"
      ? homeQuests
      : baseFestival.filter((q) => level === "all" || q.difficulty === level);
  const open = AREAS.find((a) => a.id === area);
  const flash = open ? flashIn(open.id) : flashes[0];

  return (
    <div className="pa-scroll pa-fz">
      <div className="pa-fz__top">
        <div className="pa-fz__mode" role="tablist" aria-label="Mod quest-uri">
          <button type="button" role="tab" aria-selected={mode === "festival"} onClick={() => setMode("festival")}>
            <StageIcon />
            <span>În festival</span>
            <small>{festivalQuests.length}</small>
          </button>
          <button type="button" role="tab" aria-selected={mode === "home"} onClick={() => setMode("home")}>
            <HomeIcon />
            <span>Acasă · Bilete</span>
            <small>{homeQuests.length}</small>
          </button>
        </div>
        {totalApproved > 0 && (
          <div className="pa-fz__summary" role="status">
            <span className="pa-dot pa-dot--free" />
            <span>
              <b>{totalApproved}</b> {totalApproved === 1 ? "clip aprobat" : "clipuri aprobate"}
            </span>
          </div>
        )}
      </div>

      {mode === "festival" ? (
        <>
          <div className="pa-fz__rail" role="tablist" aria-label="Zonele festivalului">
            {AREAS.map((a) => {
              const Icon = ICONS[a.icon];
              const f = flashIn(a.id);
              const z = zoneInfo(a);
              const occ = z?.occupancy ?? 0.5;
              const tone = occ >= HIGH ? "crowd" : occ <= FREE ? "free" : "mid";
              const completed = done(a.id);
              const total = questsIn(a.id).length;
              const selected = area === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className="pa-fz__card"
                  data-flash={f ? "true" : undefined}
                  onClick={() => setArea(selected ? null : a.id)}
                >
                  <div className="pa-fz__cardtop">
                    <span className="pa-fz__icon">
                      <Icon />
                    </span>
                    <span className="pa-fz__zstat" data-tone={tone}>
                      <span className={`pa-dot pa-dot--${tone}`} />
                      {z ? `${z.queue_minutes} min` : a.vibe}
                    </span>
                  </div>
                  <b className="pa-fz__name">{a.name}</b>
                  <span className="pa-fz__nick">{a.nick}</span>
                  <div className="pa-fz__cardfoot">
                    <span className="pa-fz__count">
                      {completed > 0 ? `${completed}/${total} gata` : `${total + (f ? 1 : 0)} ${total + (f ? 1 : 0) === 1 ? "quest" : "quest-uri"}`}
                    </span>
                    {f ? (
                      <span className="pa-fz__flash">
                        <BoltIcon />
                        Flash
                      </span>
                    ) : tone === "crowd" ? (
                      <span className="pa-fz__hot">Coadă</span>
                    ) : tone === "free" ? (
                      <span className="pa-fz__free">Liber</span>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>

          {!open && flash && (
            <button type="button" className="pa-fz__flashcard" onClick={() => onFlash(flash)}>
              <div className="pa-fz__flashhead">
                <span className="pa-pass pa-pass--sm pa-pass--crowd">
                  <BoltIcon />
                  Flash live · {areaOf(flash.area)?.name ?? flash.host}
                </span>
                <span className="pa-fz__mono">{flash.slots_left} locuri</span>
              </div>
              <b className="pa-fz__flashtitle">{flash.title}</b>
              <span className="pa-fz__flashsub">
                {flash.reward_label}
                <ArrowRightIcon />
              </span>
            </button>
          )}

          <div className="pa-fz__pills" role="tablist" aria-label="Dificultate">
            {LEVELS.map((l) => (
              <button key={l.id} type="button" role="tab" aria-selected={level === l.id} onClick={() => setLevel(l.id)}>
                {l.bars > 0 && <LevelBars active={l.bars} />}
                <span>{l.label}</span>
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${area ?? "all"}-${level}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
            >
              {open ? (
                <>
                  <header className="pa-fz__head">
                    <div className="pa-fz__headmain">
                      <h2 className="pulse-display pa-fz__all">{open.name}</h2>
                      <span className="pa-pass pa-pass--sm pa-fz__vibe">{open.vibe}</span>
                    </div>
                    <button type="button" className="pa-btn pa-btn--text pa-fz__reset" onClick={() => setArea(null)}>
                      Toate
                    </button>
                  </header>
                  {flash && flash.area === open.id && (
                    <button type="button" className="pa-fz__flashcard" onClick={() => onFlash(flash)}>
                      <div className="pa-fz__flashhead">
                        <span className="pa-pass pa-pass--sm pa-pass--crowd">
                          <BoltIcon />
                          Flash live
                        </span>
                        <span className="pa-fz__mono">{flash.slots_left} locuri</span>
                      </div>
                      <b className="pa-fz__flashtitle">{flash.title}</b>
                      <span className="pa-fz__flashsub">
                        {flash.reward_label}
                        <ArrowRightIcon />
                      </span>
                    </button>
                  )}
                  <ZoneBonus done={done(open.id)} total={questsIn(open.id).length} areaName={open.name} />
                </>
              ) : (
                <header className="pa-fz__head">
                  <h2 className="pulse-display pa-fz__all">Toate zonele</h2>
                  <span className="pa-fr pa-fz__total">{list.length}</span>
                </header>
              )}
              <QuestList {...props} showArea={!open} list={list} empty="Niciun quest la nivelul selectat în această zonă." />
            </motion.div>
          </AnimatePresence>
        </>
      ) : (
        <>
          <header className="pa-fz__head">
            <h2 className="pulse-display pa-fz__all">Acasă</h2>
            <span className="pa-pass pa-pass--sm pa-pass--free">Câștigi bilete</span>
          </header>
          <p className="pa-fz__lead">Nu ai ajuns azi la festival? Filmează un clip de acasă cu #NibiruPulse și deblochezi reduceri sau bilete pentru mâine.</p>
          <QuestList {...props} showArea={false} list={list} empty="Niciun quest de acasă activ în acest moment." />
        </>
      )}
    </div>
  );
}

function ZoneBonus({ done, total, areaName }: { done: number; total: number; areaName: string }) {
  const clamped = Math.min(done, ZONE_BONUS_AT);
  const unlocked = done >= ZONE_BONUS_AT;
  return (
    <section className="pa-fz__bonus" data-done={unlocked ? "true" : undefined} aria-label="Zone Master Bonus">
      <div className="pa-fz__bonushead">
        <div className="pa-fz__bonustitle">
          <b>Premiu secret · {areaName}</b>
          <span>Merch Nibiru în Vault</span>
        </div>
        <span className="pa-fr pa-fz__bonusfr">
          {clamped}/{ZONE_BONUS_AT}
        </span>
      </div>
      <div className="pa-fz__segments" role="progressbar" aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={ZONE_BONUS_AT}>
        {Array.from({ length: ZONE_BONUS_AT }, (_, i) => (
          <i key={i} data-on={i < clamped || undefined} />
        ))}
      </div>
      <p>
        {unlocked
          ? "Deblocat. Voucherul pentru merch te așteaptă în Vault."
          : `Aprobă ${ZONE_BONUS_AT} din cele ${total} quest-uri ale zonei ca să deblochezi premiul secret.`}
      </p>
    </section>
  );
}

function QuestList({
  list,
  empty,
  showArea,
  progress,
  sent,
  vault,
  onSubmit,
  onClaim,
  onRoute,
}: Props & { list: ZoneQuest[]; empty: string; showArea: boolean }) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!list.length) return <p className="pa-empty">{empty}</p>;

  const copyTag = (questId: string, tag: string) => {
    try {
      void navigator.clipboard?.writeText(`#${tag}`);
    } catch {
      // clipboard indisponibil
    }
    setCopiedId(questId);
    setTimeout(() => setCopiedId((cur) => (cur === questId ? null : cur)), 1800);
  };

  return (
    <div className="pa-fz__quests">
      {list.map((q) => {
        const p = progress[q.quest_id];
        const st = p?.status ?? (sent[q.quest_id] ? "pending" : undefined);
        const areaInfo = areaOf(q.area);
        const copied = copiedId === q.quest_id;

        return (
          <motion.article
            key={q.quest_id}
            layout
            className="pa-fz__quest"
            data-status={st}
          >
            <div className="pa-fz__qtop">
              <div className="pa-fz__tags">
                {q.difficulty ? (
                  <span className="pa-pass pa-pass--sm pa-fz__lvl" data-lvl={q.difficulty}>
                    <LevelBars active={LEVEL_BARS[q.difficulty]} />
                    {LEVEL_NAME[q.difficulty]}
                  </span>
                ) : (
                  <span className="pa-pass pa-pass--sm pa-fz__lvl" data-lvl="home">
                    Bilete
                  </span>
                )}
                <span className="pa-fz__fmt">{q.format_tag}</span>
              </div>
              {st === "approved" ? (
                <span className="pa-fz__stbadge" data-st="ok">
                  <span className="pa-dot pa-dot--free" />
                  Activ
                </span>
              ) : st === "pending" ? (
                <span className="pa-fz__stbadge" data-st="wait">
                  Verificare
                </span>
              ) : st === "rejected" ? (
                <span className="pa-fz__stbadge" data-st="no">
                  Respins
                </span>
              ) : showArea && areaInfo ? (
                <span className="pa-fz__areatag">{areaInfo.name}</span>
              ) : null}
            </div>

            <h3 className="pa-fz__title">{q.title}</h3>
            <p className="pa-fz__prompt">{q.prompt}</p>

            <div className="pa-fz__bar">
              {q.mode === "home" ? (
                <span className="pa-fz__where">
                  <HomeIcon />
                  <span>De acasă · la intrare</span>
                </span>
              ) : (
                <button type="button" className="pa-fz__route" onClick={() => onRoute(q)}>
                  <RouteIcon />
                  <span>Drumul · {areaInfo?.name ?? "Festival"}</span>
                  <ArrowRightIcon />
                </button>
              )}
              <button
                type="button"
                className="pa-fz__copy"
                data-copied={copied || undefined}
                onClick={() => copyTag(q.quest_id, q.hashtag)}
                aria-label={`Copiază hashtagul #${q.hashtag}`}
              >
                {copied ? <CheckIcon /> : <CopyIcon />}
                <span>{copied ? "Copiat" : `#${q.hashtag}`}</span>
              </button>
            </div>

            <Ladder q={q} p={p?.status === "approved" ? p : undefined} vault={vault} onClaim={onClaim} />

            {st === "approved" ? null : st === "pending" ? (
              <div className="pa-fz__pendingbox" role="status">
                <span className="pa-live__dot" />
                <span>Clip trimis la moderare. Treapta 1 pornește imediat după aprobare.</span>
              </div>
            ) : (
              <>
                {st === "rejected" && (
                  <p className="pa-fz__state" data-st="no">
                    Clipul nu a trecut verificarea. Poți trimite un alt clip valid.
                  </p>
                )}
                <button type="button" className="pa-btn pa-btn--free pa-btn--wide pa-fz__submit" onClick={() => onSubmit(q)}>
                  {st === "rejected" ? "Trimite alt clip" : "Trimite clipul"}
                </button>
              </>
            )}
          </motion.article>
        );
      })}
    </div>
  );
}

function Ladder({
  q,
  p,
  vault,
  onClaim,
}: {
  q: ZoneQuest;
  p?: QuestProgress;
  vault: Record<string, string>;
  onClaim: (q: ZoneQuest, step: number) => void;
}) {
  const ms = q.milestones;
  const views = p?.views ?? 0;
  const likes = p?.likes ?? 0;
  const got = new Set(p?.unlocked ?? []);
  const top = p ? Math.max(-1, ...got) : -1;
  const next = ms[top + 1];
  const prev = ms[Math.max(top, 0)];
  const part =
    p && next
      ? Math.max(
          0,
          Math.min(
            1,
            (views - prev.views) / Math.max(1, next.views - prev.views),
            (likes - prev.min_likes) / Math.max(1, next.min_likes - prev.min_likes),
          ),
        )
      : 0;
  const fill = top < 0 ? 0 : Math.min(100, ((top + part) / Math.max(1, ms.length - 1)) * 100);
  const missing =
    p && next
      ? [next.views > views && `${short(next.views - views)} viz.`, next.min_likes > likes && `${short(next.min_likes - likes)} like-uri`]
          .filter(Boolean)
          .join(" + ")
      : "";

  return (
    <div className="pa-fz__ladder">
      {p && (
        <div className="pa-fz__metrics">
          <span className="pa-fr">
            {short(views)}
            <small>viz.</small>
          </span>
          <span className="pa-fr">
            {short(likes)}
            <small>like-uri</small>
          </span>
          <span className="pa-fz__stepcount">
            {got.size}/{ms.length} trepte
          </span>
        </div>
      )}

      <div className="pa-fz__railwrap">
        <div className="pa-fz__vtrack" aria-hidden>
          <i style={{ height: `${fill}%` }} />
        </div>
        <ol className="pa-fz__vsteps">
          {ms.map((m, i) => {
            const on = got.has(i);
            const isNext = p && !on && i === top + 1;
            const vs = vault[milestoneId(q.quest_id, i)];
            return (
              <li
                key={i}
                data-on={on ? "true" : undefined}
                data-next={isNext ? "true" : undefined}
                data-sponsor={m.sponsor ? "true" : undefined}
              >
                <span className="pa-fz__node" aria-hidden />
                <div className="pa-fz__thresh">
                  <b>{i === 0 ? "POSTAT" : `${short(m.views)}${i === ms.length - 1 ? "+" : ""}`}</b>
                  {m.min_likes > 0 && <small>{short(m.min_likes)} like</small>}
                </div>
                <div className="pa-fz__rwcol">
                  <span className="pa-fz__rw">{m.reward_label}</span>
                  {m.sponsor && <span className="pa-fz__sp">Marele premiu</span>}
                </div>
                <div className="pa-fz__act">
                  {on ? (
                    vs === "revoked" ? (
                      <span className="pa-fz__claimed" data-st="no">
                        Anulat
                      </span>
                    ) : vs === "redeemed" ? (
                      <span className="pa-fz__claimed">Folosit</span>
                    ) : (
                      <button type="button" className="pa-fz__claim" onClick={() => onClaim(q, i)}>
                        Arată QR
                      </button>
                    )
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      {missing && <p className="pa-fz__need">Următoarea treaptă: mai ai nevoie de {missing}.</p>}
    </div>
  );
}
