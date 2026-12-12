"""Jurnalul de decizii explicat de Claude (T19).

Motorul scrie fiecare decizie dintr-un șablon fix (cifre exacte, fără LLM). Aici, în fundal,
Claude rescrie decizia ca explicație scurtă pentru organizatori. Explicația:
- apare doar în command center, etichetată „Generat de AI” (D12; nu ajunge niciodată în /app);
- folosește doar cifrele din șablon (promptul interzice altele, iar dacă apare una nouă, o aruncăm);
- se salvează într-un cache pe disc, ca seara de demo să aibă explicații și fără rețea sau cheie.

Apelurile se fac doar din backend. Cheia stă în ANTHROPIC_API_KEY pe server (sau un profil
`ant auth login` local). Fără cheie, motorul merge la fel, doar fără explicații noi.

Trimitem la Claude doar textul șablonului și numele fictive ale zonelor: fără handle-uri,
fără device_id, fără date personale. Intrările „system” (anti-fraudă) nu se trimit deloc.
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import logging
import os
import re
from pathlib import Path
from typing import TYPE_CHECKING, Callable

if TYPE_CHECKING:
    from .models import DecisionEntry

log = logging.getLogger("pulse.explain")

MODEL = "claude-opus-5-5"
CACHE_PATH = Path(__file__).resolve().parents[1] / "cache" / "explanations.json"
SOURCES = ("engine", "operator")
MAX_WORDS = 60

SYSTEM = """Ești analistul de operațiuni al unui festival de muzică (date simulate, fictive).
Primești o decizie luată de sistemul care mută oamenii de la cozile lungi spre zonele libere.
Decizia e deja scrisă tehnic, cu cifre exacte. Rescrie-o pentru organizatorii din camera de comandă:

- română, 1-2 propoziții, maximum 45 de cuvinte, text simplu fără markdown sau ghilimele în jur;
- spune ce se întâmplă și de ce e o mișcare bună (sau ce trebuie să facă echipa), în cuvinte obișnuite;
- folosește DOAR cifrele care apar în decizie; nu inventa cifre, procente, nume sau rezultate;
- nu promite rezultate și nu exagera; dacă e o avertizare, spune ce să pregătească echipa;
- nu folosi cuvinte ca „algoritm”, „model”, „bandit”, „AI”."""


def _key(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()[:24]


_NUM = re.compile(r"\d+(?:[.,]\d+)?")


def numbers_ok(source: str, out: str) -> bool:
    """Orice număr din explicație trebuie să existe în decizia originală."""
    allowed = {n.replace(",", ".") for n in _NUM.findall(source)}
    return all(n.replace(",", ".") in allowed for n in _NUM.findall(out))


def clean(text: str) -> str:
    text = text.strip().strip('"„”').strip()
    text = re.sub(r"[*_#`]", "", text)
    words = text.split()
    return " ".join(words[:MAX_WORDS])


class Explainer:
    """Coadă de decizii explicate în fundal. `submit` e apelat sincron din motor."""

    def __init__(self, on_ready: Callable[["DecisionEntry"], None] | None = None, cache_path: Path = CACHE_PATH):
        self.cache_path = cache_path
        self.cache: dict[str, str] = {}
        if cache_path.exists():
            try:
                self.cache = json.loads(cache_path.read_text())
            except json.JSONDecodeError:
                log.warning("Cache-ul de explicații e stricat, pornesc gol.")
        self.on_ready = on_ready
        self.queue: asyncio.Queue | None = None
        self.client = None
        self.enabled = False
        self.stats = {"cache_hits": 0, "calls": 0, "rejected": 0, "errors": 0}

    # ---------- pornire ----------

    def start(self) -> None:
        """Pornește clientul dacă există credențiale. Fără ele, rămân doar explicațiile din cache."""
        has_creds = os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN")
        if os.environ.get("PULSE_EXPLAIN", "1") == "0":
            log.info("Explicațiile LLM sunt oprite (PULSE_EXPLAIN=0); folosesc doar cache-ul.")
        elif has_creds or os.environ.get("PULSE_EXPLAIN_FORCE") == "1":
            import anthropic

            self.client = anthropic.AsyncAnthropic(timeout=30.0)
            self.enabled = True
        else:
            log.info("Fără ANTHROPIC_API_KEY: jurnalul folosește doar explicațiile din cache.")
        self.queue = asyncio.Queue(maxsize=200)

    # ---------- din motor (sincron) ----------

    def cached(self, text: str) -> str | None:
        return self.cache.get(_key(text))

    def submit(self, entry: "DecisionEntry") -> None:
        if entry.source not in SOURCES:
            return
        hit = self.cached(entry.text)
        if hit:
            self.stats["cache_hits"] += 1
            entry.ai_text = hit
            entry.ai_model = MODEL
            return
        if not self.enabled or self.queue is None:
            return
        try:
            self.queue.put_nowait(entry)
        except asyncio.QueueFull:
            pass  # în derulare rapidă (jump) se pot aduna prea multe; sărim peste

    # ---------- în fundal ----------

    async def run(self) -> None:
        assert self.queue is not None
        while True:
            entry = await self.queue.get()
            try:
                text = await self.explain(entry.text)
                if text:
                    entry.ai_text = text
                    entry.ai_model = MODEL
                    if self.on_ready:
                        self.on_ready(entry)
            except Exception as e:  # un apel ratat nu oprește jurnalul
                self.stats["errors"] += 1
                log.warning("Explicația pentru decizia %s a eșuat: %s", entry.id, e)
            finally:
                self.queue.task_done()

    async def explain(self, decision: str) -> str | None:
        key = _key(decision)
        if key in self.cache:
            return self.cache[key]
        if self.client is None:
            return None
        import anthropic

        safe = re.sub(r"@\w[\w.]*", "un creator", decision)
        try:
            response = await self.client.beta.messages.create(
                model=MODEL,
                max_tokens=2000,
                output_config={"effort": "low"},
                betas=["server-side-fallback-2026-07-01"],
                fallbacks="default",
                system=SYSTEM,
                messages=[{"role": "user", "content": f"Decizia:\n{safe}"}],
            )
        except anthropic.RateLimitError:
            self.stats["errors"] += 1
            return None
        except anthropic.APIStatusError as e:
            self.stats["errors"] += 1
            log.warning("Claude a răspuns %s: %s", e.status_code, e.message)
            return None
        except anthropic.APIConnectionError:
            self.stats["errors"] += 1
            return None
        self.stats["calls"] += 1
        if response.stop_reason in ("refusal", "max_tokens"):
            self.stats["rejected"] += 1
            return None
        out = clean("".join(b.text for b in response.content if b.type == "text"))
        if not out or not numbers_ok(decision, out):
            self.stats["rejected"] += 1
            return None
        self.cache[key] = out
        return out

    def save(self) -> None:
        self.cache_path.parent.mkdir(parents=True, exist_ok=True)
        self.cache_path.write_text(json.dumps(self.cache, ensure_ascii=False, indent=1, sort_keys=True) + "\n")
