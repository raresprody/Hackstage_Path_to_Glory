// Link-uri TikTok: formatul acceptat și link-uri demo pentru prezentare.
const URL_RE = /^https?:\/\/(www\.|m\.)?tiktok\.com\/@([A-Za-z0-9._]{2,24})\/video\/(\d{15,21})/;

export function parseTikTokUrl(url: string): { handle: string; videoId: string } | null {
  const m = url.trim().match(URL_RE);
  return m ? { handle: m[2], videoId: m[3] } : null;
}

/** Link de test pentru demo; ID-urile încep cu 7512 ca să se vadă că nu sunt reale. */
export function demoUrl(handle: string) {
  const digits = Array.from({ length: 15 }, () => Math.floor(Math.random() * 10)).join("");
  return `https://www.tiktok.com/@${handle}/video/7512${digits}`;
}

export function profileUrl(handle: string) {
  return `https://www.tiktok.com/@${handle}`;
}

export function compact(n: number) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 10_000) return Math.round(n / 1000) + "k";
  if (n >= 1_000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "k";
  return String(Math.round(n));
}
