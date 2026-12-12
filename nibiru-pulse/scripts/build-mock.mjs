// Builds a single self-contained HTML mockup (no server needed) into mock-dist/index.html
import { build } from "esbuild";
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

mkdirSync("mock-dist", { recursive: true });
const js = await build({
  entryPoints: ["mock/entry.tsx"],
  bundle: true,
  minify: true,
  format: "iife",
  target: "es2020",
  jsx: "automatic",
  write: false,
  define: { "process.env.NODE_ENV": '"production"' },
  logLevel: "warning",
});
execSync("npx tailwindcss -i src/app/globals.css -o mock-dist/mock.css --minify", { stdio: "inherit" });
const css = readFileSync("mock-dist/mock.css", "utf8");
const code = js.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const html = `<!DOCTYPE html>
<html lang="ro">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Nibiru Pulse mockup</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet" />
<style>${css}</style>
</head>
<body>
<div id="root"><div style="min-height:100vh;display:grid;place-items:center;background:#000000;color:#888;font:12px monospace">NIBIRU PULSE • se încarcă…</div></div>
<script>${code}</script>
</body>
</html>`;
writeFileSync("mock-dist/index.html", html);
console.log(`mock-dist/index.html ${(html.length / 1024).toFixed(0)} KB`);
