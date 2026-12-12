import {
  ApiError, activateVoucher, clearBotFlag, launchFlash, moderate, redeemToken, resetDemo,
  simBotAttack, simHomeTicketWin, simPostDelete, simViralSpike, submitVideo, unban,
} from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Body = Record<string, unknown>;
const str = (b: Body, k: string) => String(b[k] ?? "");

const actions: Record<string, (b: Body) => unknown> = {
  submit: (b) => submitVideo({ userId: str(b, "userId"), questId: str(b, "questId"), url: str(b, "url"), partner: str(b, "partner") }),
  activate: (b) => activateVoucher(str(b, "voucherId")),
  redeem: (b) => redeemToken(str(b, "token")),
  moderate: (b) => moderate(str(b, "submissionId"), Boolean(b.approve)),
  flash: (b) =>
    launchFlash({
      title: str(b, "title"),
      zone: str(b, "zone") as never,
      reward: str(b, "reward"),
      slots: Number(b.slots ?? 50),
      prompt: str(b, "prompt"),
    }),
  "clear-bot": (b) => clearBotFlag(str(b, "submissionId")),
  unban: (b) => unban(str(b, "userId")),
  "sim-spike": (b) => simViralSpike(str(b, "submissionId")),
  "sim-home-win": (b) => simHomeTicketWin(str(b, "submissionId")),
  "sim-post-delete": (b) => simPostDelete(str(b, "userId")),
  "sim-bot": (b) => simBotAttack(str(b, "submissionId")),
  reset: () => resetDemo(),
};

export async function POST(req: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  const fn = actions[name];
  if (!fn) return Response.json({ error: "Acțiune necunoscută" }, { status: 404 });
  let body: Body = {};
  try {
    body = (await req.json()) as Body;
  } catch {
    /* corp gol */
  }
  try {
    const result = await fn(body);
    return Response.json({ ok: true, result: result ?? null });
  } catch (e) {
    if (e instanceof ApiError) {
      const checks = (e as ApiError & { checks?: unknown }).checks;
      return Response.json({ ok: false, error: e.message, checks }, { status: e.status });
    }
    console.error(e);
    return Response.json({ ok: false, error: "Eroare internă" }, { status: 500 });
  }
}
