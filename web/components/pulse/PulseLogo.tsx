// Wordmark-ul provizoriu: NIBIRU în text + PULSE tăiat de linia de puls.
// Emblema oficială Nibiru înlocuiește textul când primim fișierul de la organizator.

const CUT = "M-2 12.5H38L41 4L45 20L48 12.5H96";
const SPIKE = "M38 12.5L41 4L45 20L48 12.5";

/** PULSE cu linia de puls. Culoarea tăieturii vine din --cut (fundalul pe care stă). */
export function PulseWordmark({ className, drawLine = false }: { className?: string; drawLine?: boolean }) {
  return (
    <svg className={className} viewBox="0 0 92 24" role="img" aria-label="Pulse">
      <text
        x="0"
        y="21"
        fontSize="27"
        fontWeight="700"
        letterSpacing="-1.2"
        style={{ fontFamily: "var(--pulse-font-display)", fill: "var(--pulse-fg)" }}
      >
        PULSE
      </text>
      <path d={CUT} fill="none" strokeWidth="1.6" style={{ stroke: "var(--cut, var(--pulse-base))" }} />
      {drawLine ? (
        <path className="pa-cutline" d={CUT} fill="none" strokeWidth="1" style={{ stroke: "var(--pulse-pop)" }} />
      ) : (
        <path d={SPIKE} fill="none" strokeWidth="1.4" style={{ stroke: "var(--pulse-fg)" }} />
      )}
    </svg>
  );
}

export function PulseLogo() {
  return (
    <span className="pa-logo">
      <span className="pa-logo__nb">Nibiru</span>
      <span className="pa-logo__sep" />
      <PulseWordmark />
    </span>
  );
}
