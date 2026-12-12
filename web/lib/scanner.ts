/**
 * Scanner-ul barmanului: validează offline cu cheia publică, ține minte ce a scanat
 * și trimite scanările la backend când are semnal (POST /validations).
 * Serverul poate răspunde altfel decât local: `duplicate` (folosit pe alt scanner cât
 * erau offline) sau `revoked` (premiu anulat de anti-fraudă).
 */
import { postValidations } from "./client";
import { pulse } from "./live";
import type { Validation, ValidationResult, ZoneId } from "./types";
import { kvGet, kvSet, outboxAdd, outboxAll, outboxRemove } from "./vault";
import { checkVoucher, usedKey, type LocalCheck } from "./voucher";

export interface ScannerOptions {
  zone: ZoneId;
  scannerId: string;
  zoneName?: (z: ZoneId) => string;
}

export class Scanner {
  private forcedOffline = false;
  /** Comutatorul „Offline mode” din UI: nu trimite nimic, chiar dacă are semnal. */
  setForcedOffline(on: boolean) {
    this.forcedOffline = on;
  }
  private used = new Set<string>();
  private ready: Promise<void>;
  constructor(public o: ScannerOptions) {
    this.ready = kvGet<string[]>(`used:${o.scannerId}`).then((u) => void (this.used = new Set(u ?? [])));
  }

  async scan(raw: string, now = Math.floor(Date.now() / 1000)): Promise<LocalCheck> {
    await this.ready;
    const key = pulse().view.publicKey;
    if (!key) return { outcome: "bad_signature", detail: "Lipsește cheia publică. Conectează scanner-ul o dată la internet.", offer_id: null, device_id: null, fields: null };
    const r = await checkVoucher(raw, { zone: this.o.zone, publicKey: key, now, used: this.used, zoneName: this.o.zoneName });
    // stocul e semnat în ofertă: un QR copiat pe zeci de telefoane nu trece de el la bar
    if (r.outcome === "valid" && r.offer_id && r.fields && r.fields.stock > 0) {
      const taken = [...this.used].filter((k) => k.startsWith(`${r.offer_id}:`)).length;
      if (taken >= r.fields.stock) {
        r.outcome = "sold_out";
        r.detail = "Stocul ofertei s-a terminat aici.";
      }
    }
    if (r.outcome === "valid" && r.offer_id && r.device_id) {
      this.used.add(usedKey(r.offer_id, r.device_id));
      await kvSet(`used:${this.o.scannerId}`, [...this.used]);
    }
    if (r.outcome !== "bad_signature") {
      const v: Validation = { voucher: raw.trim(), scanner_id: this.o.scannerId, zone: this.o.zone, scanned_at: now, local_outcome: r.outcome };
      await outboxAdd(v);
      void this.sync();
    }
    return r;
  }

  async pending(): Promise<number> {
    return (await outboxAll<Validation>()).length;
  }

  get online(): boolean {
    return !this.forcedOffline && (typeof navigator === "undefined" || navigator.onLine);
  }

  /** Trimite coada. Pe demo, scanările apar în command center din același browser. */
  async sync(): Promise<ValidationResult[]> {
    if (!this.online) return [];
    const items = await outboxAll<Validation>();
    if (!items.length) return [];
    const live = pulse();
    if (live.view.source === "demo") {
      const now = Math.floor(Date.now() / 1000);
      const results = items.map(({ value: v }) => {
        const [, device_id, , offer_id] = v.voucher.split(".");
        const r: ValidationResult = { offer_id, device_id, scanner_id: v.scanner_id, outcome: v.local_outcome, detail: "Sincronizat (demo)." };
        live.broadcastDemo({ type: "validation", ts: now, data: { ...r, zone: v.zone as ZoneId } });
        return r;
      });
      await outboxRemove(items.map((i) => i.key));
      return results;
    }
    try {
      const results = await postValidations(items.map((i) => i.value));
      await outboxRemove(items.map((i) => i.key));
      return results;
    } catch {
      return []; // rămân în coadă
    }
  }
}
