// Verificarea unui link TikTok.
// Pentru link-uri reale încercăm oEmbed-ul public al TikTok (nu cere cheie).
// Pentru link-urile demo (sau dacă rețeaua pică) folosim metadate simulate,
// ca demo-ul să meargă și fără internet. Sursa e marcată pe fiecare clip.

const URL_RE = /^https?:\/\/(www\.|m\.)?tiktok\.com\/@([A-Za-z0-9._]{2,24})\/video\/(\d{15,21})/;

export interface ParsedUrl {
  handle: string;
  videoId: string;
  demo: boolean;
}

export function parseTikTokUrl(url: string): ParsedUrl | null {
  const m = url.trim().match(URL_RE);
  if (!m) return null;
  const videoId = m[3];
  // ID-urile generate de butonul „link demo” încep cu 7512
  return { handle: m[2], videoId, demo: videoId.startsWith("7512") };
}

export interface Meta {
  ok: boolean; // video public și găsit
  caption: string;
  source: "demo" | "tiktok-oembed";
  note?: string;
}

export async function fetchMeta(url: string, demoCaption: string): Promise<Meta> {
  const parsed = parseTikTokUrl(url);
  if (!parsed || parsed.demo) return { ok: true, caption: demoCaption, source: "demo" };
  try {
    const res = await fetch("https://www.tiktok.com/oembed?url=" + encodeURIComponent(url), {
      signal: AbortSignal.timeout(3500),
      cache: "no-store",
    });
    if (res.status === 400 || res.status === 404) {
      return { ok: false, caption: "", source: "tiktok-oembed", note: "Clipul nu e public sau nu există." };
    }
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = (await res.json()) as { title?: string };
    return { ok: true, caption: data.title ?? "", source: "tiktok-oembed" };
  } catch {
    // fără rețea: nu blocăm demo-ul, dar marcăm sursa ca simulată
    return { ok: true, caption: demoCaption, source: "demo", note: "TikTok indisponibil, verificare simulată." };
  }
}

/** Verificarea „just in time”: clipul mai e public? null = nu știm (rețea), nu pedepsim pe incertitudine. */
export async function stillPublic(url: string): Promise<boolean | null> {
  try {
    const res = await fetch("https://www.tiktok.com/oembed?url=" + encodeURIComponent(url), {
      signal: AbortSignal.timeout(3500),
      cache: "no-store",
    });
    if (res.status === 400 || res.status === 404) return false;
    if (res.ok) return true;
    return null;
  } catch {
    return null;
  }
}
