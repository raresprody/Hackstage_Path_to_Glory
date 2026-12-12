import { getState, subscribe } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Server-Sent Events: trimite starea completă la fiecare schimbare (e mică, câțiva KB).
export function GET(req: Request) {
  const enc = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream({
    start(controller) {
      const send = () => {
        try {
          controller.enqueue(enc.encode(`data: ${JSON.stringify(getState())}\n\n`));
        } catch {
          cleanup();
        }
      };
      send();
      const unsub = subscribe(send);
      const ping = setInterval(() => {
        try {
          controller.enqueue(enc.encode(`: ping\n\n`));
        } catch {
          cleanup();
        }
      }, 15000);
      cleanup = () => {
        unsub();
        clearInterval(ping);
        try {
          controller.close();
        } catch {
          /* deja închis */
        }
      };
      req.signal.addEventListener("abort", () => cleanup());
    },
    cancel() {
      cleanup();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
