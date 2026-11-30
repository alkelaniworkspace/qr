import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/supabase/server";
import { getAccount } from "@/lib/account";
import { organizeMenu } from "@/lib/menu-import";

export const maxDuration = 60;
const PRO = new Set(["pro", "business"]);

/** Sorts an imported menu into clean categories. Body: {sections:[{title, items:[name]}]}. */
export async function POST(request: NextRequest) {
  const noStore = { "Cache-Control": "no-store" };
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401, headers: noStore });
  const account = await getAccount(user.id);
  if (!PRO.has(account.plan) && account.role !== "admin") return NextResponse.json({ ok: false }, { status: 403, headers: noStore });
  const body = (await request.json().catch(() => ({}))) as { sections?: unknown };
  const sections = (Array.isArray(body.sections) ? body.sections : []).slice(0, 80).map((s) => {
    const o = (s ?? {}) as { title?: unknown; items?: unknown };
    return { title: String(o.title ?? "").slice(0, 80), items: (Array.isArray(o.items) ? o.items : []).slice(0, 200).map((x) => String(x).slice(0, 160)) };
  });
  const total = sections.reduce((n, s) => n + s.items.length, 0);
  if (!total || total > 1500) return NextResponse.json({ ok: false }, { headers: noStore });
  const categories = await organizeMenu(sections);
  return NextResponse.json(categories ? { ok: true, categories } : { ok: false }, { headers: noStore });
}
