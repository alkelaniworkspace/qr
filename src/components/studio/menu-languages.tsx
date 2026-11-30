"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Languages, Loader2, Sparkles } from "lucide-react";
import { L, useL } from "@/components/i18n/lang-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { MenuItemData, MenuSectionData, PromoData } from "@/lib/codes/types";
import { MENU_LANGS, MENU_LANG_LABEL, menuLangs, type MenuLang } from "@/lib/menu-i18n";

type Tr = Record<string, Record<string, string | undefined> | undefined>;
type Item = Omit<MenuItemData, "i18n"> & { i18n?: Tr };
type Sec = Omit<MenuSectionData, "i18n" | "items"> & { i18n?: Tr; items: Item[] };
type Promo = Omit<PromoData, "i18n"> & { i18n?: Tr };
const has = (tr: Tr | undefined, lang: string, k: string) => !!tr?.[lang]?.[k]?.trim();
const setTr = (tr: Tr | undefined, lang: string, patch: Record<string, string>): Tr => ({ ...(tr ?? {}), [lang]: { ...(tr?.[lang] ?? {}), ...patch } });

/** Languages of a menu: base language, extra languages and one-click natural translation. */
export function MenuLanguages({ value, onChange }: { value: Record<string, unknown>; onChange: (patch: Record<string, unknown>) => void }) {
  const l$ = useL();
  const { base, all } = menuLangs(value);
  const extra = all.slice(1);
  const sections = (value.sections as Sec[]) ?? [];
  const promos = (value.promos as Promo[]) ?? [];
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ msg: string; upgrade?: boolean } | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const dishes = sections.reduce((n, s) => n + s.items.filter((i) => i.name.trim()).length, 0);
  const translated = (lang: string) => sections.reduce((n, s) => n + s.items.filter((i) => i.name.trim() && has(i.i18n, lang, "name")).length, 0);

  const setBase = (l: MenuLang) => onChange({ baseLang: l, langs: all.filter((x) => x !== l) });
  const toggle = (l: MenuLang) => onChange({ langs: extra.includes(l) ? extra.filter((x) => x !== l) : [...extra, l] });

  async function translate(all: boolean) {
    setError(null);
    setDone(null);
    // Parts of at most ~45 dishes, so long menus stay well within one request each.
    const parts: number[][] = [];
    let cur: number[] = [];
    let n = 0;
    sections.forEach((s, i) => {
      if (n && n + s.items.length > 45) { parts.push(cur); cur = []; n = 0; }
      cur.push(i);
      n += s.items.length;
    });
    if (cur.length) parts.push(cur);

    let next: { sections: Sec[]; promos: Promo[]; i18n: Tr } = { sections: sections.map((s) => ({ ...s, items: s.items.map((i) => ({ ...i })) })), promos: promos.map((p) => ({ ...p })), i18n: (value.i18n as Tr) ?? {} };
    for (const lang of extra) {
      if (!all && dishes > 0 && translated(lang) === dishes) continue;
      setBusy(`${MENU_LANG_LABEL[lang]} …`);
      const results = await Promise.all(parts.map((idx, k) => fetch("/api/menu-import/translate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          base, target: lang,
          sections: idx.map((i) => ({ title: sections[i].title, note: sections[i].note, items: sections[i].items.map((it) => ({ name: it.name, description: it.description })) })),
          promos: k === 0 ? promos.map((p) => ({ kicker: p.kicker, title: p.title, text: p.text, tag: p.tag })) : [],
          subtitle: k === 0 ? String(value.subtitle ?? "") : "",
          footer: k === 0 ? String(value.footer ?? "") : "",
        }),
      }).then((r) => r.json()).catch(() => ({ ok: false, message: "Verbindung fehlgeschlagen." }))));
      const bad = results.find((r) => !r.ok);
      if (bad) { setBusy(null); setError({ msg: bad.message || "Die Übersetzung hat nicht geklappt.", upgrade: bad.upgrade }); return; }
      results.forEach((r, k) => {
        const out = r.result as { sections: { title: string; note: string; items: { name: string; description: string }[] }[]; promos: { kicker: string; title: string; text: string; tag: string }[]; subtitle: string; footer: string };
        parts[k].forEach((si, j) => {
          const o = out.sections[j];
          if (!o) return;
          const sec = next.sections[si];
          sec.i18n = setTr(sec.i18n, lang, { title: o.title, note: o.note });
          sec.items = sec.items.map((it, q) => (o.items[q] ? { ...it, i18n: setTr(it.i18n, lang, { name: o.items[q].name, description: o.items[q].description }) } : it));
        });
        if (k === 0) {
          next = { ...next, promos: next.promos.map((p, q) => (out.promos[q] ? { ...p, i18n: setTr(p.i18n, lang, out.promos[q]) } : p)), i18n: setTr(next.i18n, lang, { subtitle: out.subtitle, footer: out.footer }) };
        }
      });
    }
    onChange({ sections: next.sections, promos: next.promos, i18n: next.i18n });
    setBusy(null);
    setDone(extra.map((x) => MENU_LANG_LABEL[x]).join(", "));
  }

  return (
    <div className="card mb-4 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-hi/[0.07]"><Languages className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold"><L>{"Sprachen der Karte"}</L></p>
          <p className="text-sm text-dim"><L>{"Gäste wählen die Sprache oben auf der Seite. Die Übersetzung schreibt Gerichte so, wie man sie im Land kennt, nicht Wort für Wort."}</L></p>
        </div>
      </div>

      <p className="mt-4 text-xs font-semibold text-dim"><L>{"Deine Karte ist geschrieben auf"}</L></p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {MENU_LANGS.map((x) => (
          <button key={x} type="button" onClick={() => setBase(x)} className={cn("rounded-full border px-3.5 py-1.5 text-sm font-semibold transition", base === x ? "border-brand bg-brand text-on-brand" : "border-edge text-dim hover:text-fg")}>{MENU_LANG_LABEL[x]}</button>
        ))}
      </div>

      <p className="mt-4 text-xs font-semibold text-dim"><L>{"Zusätzlich anzeigen auf"}</L></p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {MENU_LANGS.filter((x) => x !== base).map((x) => {
          const on = extra.includes(x);
          const n = translated(x);
          return (
            <button key={x} type="button" onClick={() => toggle(x)} aria-pressed={on} className={cn("inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition", on ? "border-fg bg-fg text-bg" : "border-edge text-dim hover:text-fg")}>
              {on && <Check className="size-3.5" />} {MENU_LANG_LABEL[x]}
              {on && dishes > 0 && <span className={cn("rounded-md px-1.5 text-[11px]", n === dishes ? "bg-lime text-night" : "bg-bg/20")}>{n}/{dishes}</span>}
            </button>
          );
        })}
      </div>

      {extra.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button type="button" onClick={() => translate(false)} disabled={!!busy || !dishes}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />} {busy ? <><L>{"Übersetze"}</L> {busy}</> : <L>{"Jetzt übersetzen"}</L>}
          </Button>
          {extra.some((x) => translated(x) > 0) && !busy && (
            <button type="button" onClick={() => translate(true)} className="text-xs font-semibold text-dim underline-offset-4 hover:text-fg hover:underline"><L>{"Alles neu übersetzen"}</L></button>
          )}
          {!dishes && <span className="text-xs text-faint"><L>{"Erst Gerichte hinzufügen."}</L></span>}
        </div>
      )}
      {done && <p className="mt-3 flex items-center gap-1.5 text-sm text-fg"><Check className="size-4 text-brand" /> <L>{"Übersetzt:"}</L> {done}. <L>{"Einzelne Texte kannst du bei jedem Gericht anpassen."}</L></p>}
      {error && (
        <p className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-rose/30 bg-rose/10 px-3 py-2 text-sm text-rose">
          <span className="min-w-0 flex-1"><L>{error.msg}</L></span>
          {error.upgrade && <Link href="/dashboard/billing" className="font-semibold text-fg underline underline-offset-4">{l$("Tarife ansehen")}</Link>}
        </p>
      )}
    </div>
  );
}
