// Rezultatele măsurate pe 10 seri simulate (seed 1–10, date fictive), copiate din docs/results/.
// Se regenerează cu ai/scripts/compare_forecast.py, compare_rewards.py și compare_quests.py.

/** docs/results/t12-forecast.json, coada peste 15 min */
export const FORECAST = {
  maeModel: 0.76,
  maeSchedule: 1.28,
  maePersistence: 1.23,
  /** din cozile de peste 10 min, câte au fost prevăzute cu 15 min înainte */
  recallModel: 0.854,
  recallSchedule: 0.756,
};

/** docs/results/t18-bandit.json, câștig net pe seară (vânzări salvate minus costul recompenselor) */
export const REWARD_POLICIES = [
  { id: "learned", label: "AI, cu ce a învățat", net: 69699 },
  { id: "zero", label: "AI, de la zero", net: 68198 },
  { id: "fixed", label: "Regulă fixă", net: 65407 },
  { id: "random", label: "La întâmplare", net: 64538 },
];

/** docs/results/summary.json, medie pe seară */
export const NIGHTS = {
  count: 10,
  abandonedWithout: 4422,
  abandonedWith: 1576,
  lostWithout: 150365,
  saved: 86324,
  savedPessimistic: 48713,
};
