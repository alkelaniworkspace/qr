import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/supabase/server";
import { getAccount } from "@/lib/account";
import { aiConfigured, translateMenu, type TranslateInput } from "@/lib/menu-import";
import { isMenuLang } from "@/lib/menu-i18n";

export const maxDuration = 60;
const PRO = new Set(["pro", "business"]);
const hits = new Map<string, number[]>();

/** Translates one menu (one part of it) into one language. */
export async function POST(request: NextRequest) {
  const noStore = { "Cache-Control": "no-store" };
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, message: "Bitte melde dich an." }, { status: 401, headers: noStore });
  const account = await getAccount(user.id);
  if (!PRO.has(account.plan) && account.role !== "admin") {
    return NextResponse.json({ ok: false, upgrade: true, message: "Übersetzen ist im Pro-Tarif enthalten." }, { status: 403, headers: noStore });
  }
  if (!aiConfigured()) return NextResponse.json({ ok: false, message: "Die Übersetzung wird gerade eingerichtet." }, { status: 503, headers: noStore });
  const now = Date.now();
  const recent = (hits.get(user.id) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= 60) return NextResponse.json({ ok: false, message: "Zu viele Übersetzungen in kurzer Zeit. Bitte später erneut." }, { status: 429, headers: noStore });
  hits.set(user.id, [...recent, now]);

  const b = (await request.json().catch(() => ({}))) as Partial<TranslateInput>;
  if (!isMenuLang(b.base) || !isMenuLang(b.target) || b.base === b.target || !Array.isArray(b.sections)) {
    return NextResponse.json({ ok: false, message: "Ungültige Anfrage." }, { status: 400, headers: noStore });
  }
  const s = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
  const input: TranslateInput = {
    base: b.base,
    target: b.target,
    subtitle: s(b.subtitle, 120),
    footer: s(b.footer, 600),
    sections: b.sections.slice(0, 40).map((x) => ({ title: s(x?.title, 80), note: s(x?.note, 160), items: (Array.isArray(x?.items) ? x.items : []).slice(0, 120).map((i) => ({ name: s(i?.name, 120), description: s(i?.description, 300) })) })),
    promos: (Array.isArray(b.promos) ? b.promos : []).slice(0, 6).map((p) => ({ kicker: s(p?.kicker, 40), title: s(p?.title, 60), text: s(p?.text, 160), tag: s(p?.tag, 30) })),
  };
  const out = await translateMenu(input);
  if (!out) return NextResponse.json({ ok: false, message: "Die Übersetzung hat nicht geklappt. Bitte erneut versuchen." }, { headers: noStore });
  return NextResponse.json({ ok: true, result: out }, { headers: noStore });
}
