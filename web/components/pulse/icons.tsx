// Iconițele din /app, copiate exact din SVG-urile primite (viewBox 24, fill none, stroke 2, fără alte atribute).

import type { SVGProps } from "react";

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  "aria-hidden": true,
} as const;

export const PulseIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}>
    <path d="M2 12h4l2-5 2.5 11L13 5l2.5 10 2-3H22" />
  </svg>
);

export const ZoneIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}>
    <path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" />
    <circle cx="12" cy="11" r="2" />
  </svg>
);

export const VaultIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}>
    <path d="M3 7h18v3.5a1.5 1.5 0 0 0 0 3V17H3v-3.5a1.5 1.5 0 0 0 0-3V7z" />
    <path d="M15 7v10" strokeDasharray="2 2" />
  </svg>
);

/** al patrulea tab, desenat în același stil (stroke 2, viewBox 24) */
export const ChallengeIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}>
    <path d="M5 21V4h12l-2.5 4.5L17 13H5" />
  </svg>
);

/** asistentul de pe hartă: bulă de chat cu linia de puls */
export const AssistIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}>
    <path d="M3 4h18v13H9l-4 4v-4H3z" />
    <path d="M6 11h2.5l1.5-3 2 6 1.5-3H18" />
  </svg>
);

export const CloseIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

export const OfflineIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} strokeWidth={1.8} {...p}>
    <path d="M2 8.5a15 15 0 0 1 20 0M5 12a10 10 0 0 1 14 0M8.5 15.5a5 5 0 0 1 7 0" />
    <path d="M3 3l18 18" />
  </svg>
);
