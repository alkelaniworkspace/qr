import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/supabase/server";
import { getAccount } from "@/lib/account";
import { aiConfigured, extractMenuPage } from "@/lib/menu-import";

export const maxDuration = 60;

const PRO = new Set(["pro", "business"]);
const MEDIA = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_B64 = 4 * 1024 * 1024; // under Vercel's 4.5 MB body limit
const hits = new Map<string, number[]>();

/** One page of a PDF (rendered in the browser) or one photo → sections and dishes. */
export async function POST(request: NextRequest) {
  const noStore = { "Cache-Control": "no-store" };
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, message: "Bitte melde dich an.", fatal: true }, { status: 401, headers: noStore });
  const account = await getAccount(user.id);
  if (!PRO.has(account.plan) && account.role !== "admin") {
    return NextResponse.json({ ok: false, upgrade: true, message: "Der KI-Import ist im Pro-Tarif enthalten." }, { status: 403, headers: noStore });
  }
  if (!aiConfigured()) return NextResponse.json({ ok: false, message: "Der KI-Import wird gerade eingerichtet. Bitte versuche es später noch einmal.", fatal: true }, { status: 503, headers: noStore });

  const now = Date.now();
  const recent = (hits.get(user.id) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= 120) return NextResponse.json({ ok: false, message: "Zu viele Seiten in kurzer Zeit. Bitte in einer Stunde erneut.", fatal: true }, { status: 429, headers: noStore });
  hits.set(user.id, [...recent, now]);

  const body = (await request.json().catch(() => ({}))) as { image?: unknown; mediaType?: unknown; text?: unknown; page?: unknown; total?: unknown };
  const image = typeof body.image === "string" ? body.image : "";
  const mediaType = typeof body.mediaType === "string" && MEDIA.has(body.mediaType) ? body.mediaType : "image/jpeg";
  if (!image || image.length > MAX_B64 || !/^[A-Za-z0-9+/=]+$/.test(image.slice(0, 200))) {
    return NextResponse.json({ ok: false, message: "Diese Seite konnte nicht gelesen werden." }, { status: 400, headers: noStore });
  }
  const page = Math.max(1, Math.min(50, Number(body.page) || 1));
  const total = Math.max(page, Math.min(50, Number(body.total) || page));
  const result = await extractMenuPage({ image, mediaType, text: typeof body.text === "string" ? body.text.slice(0, 20000) : "", page, total });
  if (!result) return NextResponse.json({ ok: false, message: `Seite ${page} konnte nicht ausgewertet werden.` }, { headers: noStore });
  return NextResponse.json({ ok: true, page: result }, { headers: noStore });
}
