/* Pulse offline (T24): /app, /scanner și /display se deschid și fără semnal după prima vizită.
   - paginile: rețeaua întâi (3 s), apoi copia salvată;
   - fișierele Next din /_next/static: din cache (au hash în nume, nu se schimbă);
   - restul fișierelor de pe site: rețeaua întâi, copia salvată fără semnal;
   - API-ul (alt domeniu) nu trece pe aici: datele live le ține web/lib. */
const VERSION = "pulse-v3";
const ZONES = ["mainstage", "south_bar", "sponsor_arena", "underground"];
const PAGES = ["/", "/app", "/scanner", "/display", "/command-center", ...ZONES.map((z) => "/display/" + z)];
const ASSETS = ["/demo/scenario.json", "/manifest.webmanifest", "/nibiru-25d.webp"];

// salvează pagina și fișierele /_next/static pe care le cere, ca să pornească fără semnal chiar dacă n-a fost deschisă
async function savePage(c, url) {
  const res = await fetch(url);
  if (!res.ok) return;
  await c.put(url, res.clone());
  const html = await res.text();
  const files = new Set([...html.matchAll(/\/_next\/static\/[^"'\\\s)]+/g)].map((m) => m[0]));
  await Promise.allSettled([...files].map((f) => c.match(f).then((hit) => hit || c.add(f))));
}

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(VERSION)
      .then((c) => Promise.allSettled([...PAGES.map((u) => savePage(c, u)), ...ASSETS.map((u) => c.add(u))]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const put = (req, res) => {
  if (res && res.ok && res.type === "basic") {
    const copy = res.clone();
    caches.open(VERSION).then((c) => c.put(req, copy));
  }
  return res;
};

const timeout = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms));

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    e.respondWith(
      Promise.race([fetch(req).then((r) => put(req, r)), timeout(3000)]).catch(async () => {
        const c = await caches.open(VERSION);
        // aceeași pagină, fără query (hash-ul #o=… nu ajunge oricum la server); altă pagină ar porni ruta greșită
        return (await c.match(req, { ignoreSearch: true })) || (await c.match(url.pathname)) || Response.error();
      }),
    );
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => put(req, r))));
    return;
  }

  // restul (date Next, imagini, scenario.json): rețeaua întâi, copia salvată doar fără semnal
  e.respondWith(fetch(req).then((r) => put(req, r)).catch(() => caches.match(req).then((hit) => hit || Response.error())));
});
