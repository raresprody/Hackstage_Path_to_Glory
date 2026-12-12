"use client";

// „Ce a învățat AI-ul”: prognoza cozilor, alegerea recompensei (bandit) și vânzările salvate.
// Live din backend (state.forecast, state.bandit, KPI-uri) + rezultatele pe 10 seri din docs/results.
// Tot panoul e conținut produs de modele, etichetat prin titlu (regula din CLAUDE.md).
import { REWARD_TITLES, kpi, usePulse, type BanditArm, type Zone, type ZoneForecast, type ZoneId } from "@/lib";
import { FORECAST, NIGHTS, REWARD_POLICIES } from "@/data/aiResults";
import { ZONE_NAMES } from "@/data/mockPulseData";

const lei = (n: number) => `${Math.round(n).toLocaleString("ro-RO")} lei`;
const pct = (x: number) => `${Math.round(x * 100)}%`;
const min = (x: number) => `${x.toLocaleString("ro-RO", { maximumFractionDigits: 2 })} min`;
const tone = (q: number) => (q >= 10 ? "text-crowd" : q < 4 ? "text-free" : "");

export function AiPanel({ onClose }: { onClose: () => void }) {
  const view = usePulse();
  const state = view.state;
  const zones: Zone[] = state?.zones ?? [];
  const forecast = new Map<string, ZoneForecast>((state?.forecast ?? []).map((f) => [f.zone, f]));
  const arms: BanditArm[] = [...(state?.bandit ?? [])].sort((a, b) => b.shown - a.shown || b.accept_rate - a.accept_rate);
  const saved = Number(kpi(view, "saved_sales")?.value ?? 0);
  const abandoned = Number(kpi(view, "abandoned")?.value ?? 0);
  const best = REWARD_POLICIES[0].net;
  const gain = best - REWARD_POLICIES.find((p) => p.id === "fixed")!.net;

  return (
    <section className="cc-ai" aria-label="Ce a învățat AI-ul">
      <header className="cc-ai__head">
        <h2 className="cc-ai__title">
          Ce a învățat <span className="pulse-accent">AI-ul</span>
        </h2>
        <button type="button" className="cc-btn" onClick={onClose}>
          Înapoi la hartă
        </button>
      </header>

      <div className="cc-ai__grid">
        {/* 1. Prognoza */}
        <article className="cc-ai__card">
          <h3>Unde se face coadă peste 15 minute</h3>
          <div className="cc-stats">
            <div>
              <span>Eroarea AI-ului, min</span>
              <b className="text-free">{FORECAST.maeModel.toLocaleString("ro-RO")}</b>
            </div>
            <div>
              <span>Doar programul, min</span>
              <b>{FORECAST.maeSchedule.toLocaleString("ro-RO")}</b>
            </div>
            <div>
              <span>Cozi prinse dinainte</span>
              <b>{pct(FORECAST.recallModel)}</b>
            </div>
          </div>
          <p className="cc-row">
            Pe 10 seri de test, prognoza greșește coada cu {min(FORECAST.maeModel)} în medie, față de {min(FORECAST.maeSchedule)} dacă te uiți
            doar în program. Din cozile de peste 10 minute, vede {pct(FORECAST.recallModel)} cu un sfert de oră înainte (programul: {pct(FORECAST.recallSchedule)}).
          </p>
          <table className="cc-ai__table">
            <thead>
              <tr>
                <th>Zona</th>
                <th>Acum</th>
                <th>+15 min</th>
                <th>+30 min</th>
              </tr>
            </thead>
            <tbody>
              {zones.map((z) => {
                const f = forecast.get(z.id);
                return (
                  <tr key={z.id}>
                    <td>{ZONE_NAMES[z.id as ZoneId] ?? z.name}</td>
                    <td className={tone(z.queue_minutes)}>{Math.round(z.queue_minutes)} min</td>
                    <td className={f ? tone(f.queue_15) : ""}>{f ? `${Math.round(f.queue_15)} min` : "–"}</td>
                    <td className={f ? tone(f.queue_30) : ""}>{f ? `${Math.round(f.queue_30)} min` : "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </article>

        {/* 2. Recompensa */}
        <article className="cc-ai__card">
          <h3>Ce recompensă îi convinge</h3>
          {arms.length > 0 ? (
            <ul className="cc-ai__arms">
              {arms.map((a) => (
                <li key={a.reward_type}>
                  <div className="cc-row cc-row--split">
                    <b>{REWARD_TITLES[a.reward_type] ?? a.reward_type}</b>
                    <span className="cc-mono">{a.shown > 0 ? pct(a.accept_rate) : "neîncercată"}</span>
                  </div>
                  <div className="cc-ai__bar" aria-hidden>
                    <i className="cc-ai__range" style={{ left: pct(a.low), width: pct(Math.max(0.01, a.high - a.low)) }} />
                    {a.shown > 0 && <i className="cc-ai__fill" style={{ width: pct(a.accept_rate) }} />}
                  </div>
                  <p className="cc-ai__meta">
                    {a.shown > 0 ? `${a.accepted.toLocaleString("ro-RO")} din ${a.shown.toLocaleString("ro-RO")} oameni au acceptat` : "Încă nu a arătat-o în seara asta"} · costă{" "}
                    {lei(a.cost_ron)}, aduce {lei(a.value_ron)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="cc-muted">Datele despre recompense apar când command center-ul e legat la backend.</p>
          )}
          <table className="cc-ai__table">
            <thead>
              <tr>
                <th>Cine alege recompensa</th>
                <th>Câștig net pe seară</th>
              </tr>
            </thead>
            <tbody>
              {REWARD_POLICIES.map((p) => (
                <tr key={p.id}>
                  <td>{p.label}</td>
                  <td className={p.net === best ? "text-free" : ""}>{lei(p.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="cc-row">
            Încearcă recompensele, vede cine le acceptă și o alege pe cea care aduce cel mai mult după cost: <b>+{lei(gain)}</b> pe seară față de o regulă fixă.
          </p>
        </article>

        {/* 3. Rezultatul */}
        <article className="cc-ai__card">
          <h3>Vânzări salvate din cozi</h3>
          <div className="cc-stats cc-stats--2">
            <div>
              <span>În seara asta</span>
              <b className="text-free">{lei(saved)}</b>
            </div>
            <div>
              <span>Au renunțat la coadă</span>
              <b>{abandoned.toLocaleString("ro-RO")}</b>
            </div>
          </div>
          <table className="cc-ai__table">
            <thead>
              <tr>
                <th>Medie pe {NIGHTS.count} seri</th>
                <th>Fără Pulse</th>
                <th>Cu Pulse</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Au renunțat la coadă</td>
                <td className="text-crowd">{NIGHTS.abandonedWithout.toLocaleString("ro-RO")}</td>
                <td className="text-free">{NIGHTS.abandonedWith.toLocaleString("ro-RO")}</td>
              </tr>
              <tr>
                <td>Vânzări salvate</td>
                <td>0 lei</td>
                <td className="text-free">{lei(NIGHTS.saved)}</td>
              </tr>
            </tbody>
          </table>
          <p className="cc-row">
            Fără Pulse se pierd {lei(NIGHTS.lostWithout)} pe seară din cozi abandonate. Și dacă oamenii ascultă de oferte de două ori mai rar decât în
            simulare, rămân {lei(NIGHTS.savedPessimistic)} salvați pe seară.
          </p>
        </article>
      </div>
    </section>
  );
}
