"use client";

import { L, useL } from "@/components/i18n/lang-provider";
import { useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Camera, Check, FileText, Loader2, Plus, Sparkles, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { MenuSectionData } from "@/lib/codes/types";
import type { PageResult, PageSection } from "@/lib/menu-import";

export interface FileImportResult {
  name?: string;
  phone?: string;
  address?: string;
  hours?: string;
  sections: MenuSectionData[];
  source: string;
}

type Row = PageSection["items"][number] & { key: string };
type Sec = { key: string; title: string; note: string; items: Row[] };
type Phase = { kind: "pick" } | { kind: "done"; sections: number; dishes: number; checks: string[] } | { kind: "work"; step: number; msg: string; thumbs: string[]; done: number; total: number } | { kind: "review" };

let seq = 0;
function toMenu(secs: Sec[]): MenuSectionData[] {
  return secs
    .filter((x) => x.items.some((i) => i.name.trim()))
    .map((x) => ({ title: x.title.trim() || "Weitere Gerichte", note: x.note, layout: "auto" as const, items: x.items.filter((i) => i.name.trim()).map(strip) }));
}
function strip(row: Row) {
  const it: Partial<Row> = { ...row };
  delete it.key;
  delete it.check;
  return it as MenuSectionData["items"][number];
}
const key = () => `k${++seq}`;

const STEPS = ["Dateien vorbereiten", "Karte lesen", "Kategorien & Preise ordnen"];

export function MenuFileImport({ onImport, autoApply = false, onClose }: { onImport: (menu: FileImportResult, mode: "replace" | "append") => void; autoApply?: boolean; onClose?: () => void }) {
  const l$ = useL();
  const [phase, setPhase] = useState<Phase>({ kind: "pick" });
  const [error, setError] = useState<{ msg: string; upgrade?: boolean } | null>(null);
  const [drag, setDrag] = useState(false);
  const [sections, setSections] = useState<Sec[]>([]);
  const [info, setInfo] = useState<PageResult["restaurant"]>({});
  const [source, setSource] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);

  async function start(list: FileList | File[] | null) {
    const files = Array.from(list ?? []).filter((f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name) || f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    if (!files.length) { setError({ msg: "Bitte eine PDF oder Fotos auswählen." }); return; }
    setError(null);
    setPhase({ kind: "work", step: 0, msg: "Dateien werden vorbereitet …", thumbs: [], done: 0, total: 0 });
    const { filesToPages, mergePages } = await import("@/lib/menu-pages");
    let pages;
    try {
      pages = await filesToPages(files, (msg) => setPhase((p) => (p.kind === "work" ? { ...p, msg } : p)));
    } catch (e) {
      setPhase({ kind: "pick" });
      setError({ msg: e instanceof Error ? e.message : "Die Datei konnte nicht gelesen werden." });
      return;
    }
    if (!pages.length) { setPhase({ kind: "pick" }); setError({ msg: "In der Datei wurde keine Seite gefunden." }); return; }

    const total = pages.length;
    const thumbs = pages.map((p) => p.preview);
    setPhase({ kind: "work", step: 1, msg: total > 1 ? `Seite 1 von ${total} wird gelesen …` : "Die Karte wird gelesen …", thumbs, done: 0, total });

    const results: (PageResult | null)[] = new Array(total).fill(null);
    let done = 0;
    let fatal: { msg: string; upgrade?: boolean } | null = null;
    let next = 0;
    const worker = async () => {
      while (next < total && !fatal) {
        const i = next++;
        const p = pages[i];
        const res = await fetch("/api/menu-import/page", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ image: p.image, mediaType: p.mediaType, text: p.text, page: i + 1, total }),
        }).then((r) => r.json()).catch(() => ({ ok: false, message: "Verbindung fehlgeschlagen." }));
        if (res.ok) results[i] = res.page;
        else if (res.upgrade || res.fatal || i === 0) fatal = { msg: res.message || "Die Karte konnte nicht gelesen werden.", upgrade: res.upgrade };
        done++;
        setPhase((ph) => (ph.kind === "work" ? { ...ph, done, msg: done < total ? `Seite ${Math.min(done + 1, total)} von ${total} wird gelesen …` : "Fast fertig …" } : ph));
      }
    };
    await Promise.all(Array.from({ length: Math.min(3, total) }, worker));
    const ok = results.filter((r): r is PageResult => !!r);
    if (fatal && !ok.length) { setPhase({ kind: "pick" }); setError(fatal); return; }

    setPhase((ph) => (ph.kind === "work" ? { ...ph, step: 2, msg: "Kategorien werden zusammengeführt …" } : ph));
    const merged = mergePages(ok);
    const flat = merged.sections.flatMap((s) => s.items);
    const org = await fetch("/api/menu-import/organize", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sections: merged.sections.map((s) => ({ title: s.title, items: s.items.map((i) => [i.name, i.description].filter(Boolean).join(" – ")) })) }),
    }).then((r) => r.json()).catch(() => null) as { ok?: boolean; categories?: { title: string; items: number[] }[] } | null;
    if (org?.ok && org.categories?.length) {
      const notes = new Map(merged.sections.map((s) => [s.title.toLowerCase(), s.note]));
      merged.sections = org.categories.map((c) => ({ title: c.title, note: notes.get(c.title.toLowerCase()) ?? "", continued: false, items: c.items.map((i) => flat[i]).filter(Boolean) }));
    }
    const secs = merged.sections
      .map((s) => ({ key: key(), title: s.title, note: s.note, items: s.items.map((it) => ({ ...it, key: key() })) }))
      .filter((s) => s.items.length);
    if (!secs.length) { setPhase({ kind: "pick" }); setError({ msg: "Auf den Seiten wurden keine Gerichte erkannt. Ist das Foto scharf und die ganze Karte zu sehen?" }); return; }
    const missed = total - ok.length;
    setSections(secs);
    setInfo(merged.restaurant);
    setSource(files.length === 1 ? files[0].name : `${files.length} Dateien`);
    setError(missed ? { msg: `${missed} von ${total} Seiten konnten nicht gelesen werden. Der Rest ist unten.` } : null);
    if (autoApply) {
      // Empty menu: put everything straight into the menu, the editor below is the place to fix things.
      const name = files.length === 1 ? files[0].name : `${files.length} Dateien`;
      onImport({ ...merged.restaurant, sections: toMenu(secs), source: name }, "replace");
      setPhase({ kind: "done", sections: secs.length, dishes: secs.reduce((n, x) => n + x.items.length, 0), checks: secs.flatMap((x) => x.items.filter((i) => i.check).map((i) => `${i.name}: ${i.check}`)) });
      return;
    }
    setPhase({ kind: "review" });
  }

  const upd = (sk: string, fn: (s: Sec) => Sec) => setSections((all) => all.map((s) => (s.key === sk ? fn(s) : s)));
  const updItem = (sk: string, ik: string, patch: Partial<Row>) => upd(sk, (s) => ({ ...s, items: s.items.map((it) => (it.key === ik ? { ...it, ...patch } : it)) }));

  function finish(mode: "replace" | "append") {
    onImport({ ...info, sections: toMenu(sections), source }, mode);
    setPhase({ kind: "pick" });
    setSections([]);
    onClose?.();
  }

  // ── Done (applied straight into an empty menu) ──
  if (phase.kind === "done") {
    return (
      <div className="mt-3 rounded-2xl border border-brand/40 bg-brand/[0.06] p-4">
        <p className="flex items-center gap-2 font-semibold"><Check className="size-4 text-brand" /> {phase.dishes} <L>{"Gerichte in"}</L> {phase.sections} <L>{"Kategorien übernommen"}</L></p>
        <p className="mt-1 text-sm text-dim"><L>{"Sie stehen jetzt unten in deiner Karte. Dort kannst du alles ändern, Fotos ergänzen oder löschen."}</L></p>
        {phase.checks.length > 0 && (
          <div className="mt-3 rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm">
            <p className="flex items-center gap-1.5 font-semibold text-gold"><AlertTriangle className="size-4" /> {phase.checks.length} <L>{"zum Prüfen"}</L></p>
            <ul className="mt-1.5 space-y-0.5 text-xs text-dim">{phase.checks.slice(0, 12).map((c, i) => <li key={i}>{c}</li>)}</ul>
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" onClick={() => { setPhase({ kind: "pick" }); onClose?.(); }}><L>{"Fertig"}</L></Button>
          <Button type="button" variant="secondary" onClick={() => setPhase({ kind: "pick" })}><L>{"Neu hochladen"}</L></Button>
        </div>
      </div>
    );
  }

  // ── Pick ──
  if (phase.kind === "pick") {
    return (
      <div className="mt-3">
        <div
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); start(e.dataTransfer.files); }}
          className={cn("flex flex-col items-center rounded-2xl border-2 border-dashed px-4 py-8 text-center transition", drag ? "border-brand bg-brand/5" : "border-edge-strong bg-hi/[0.03]")}
        >
          <span className="grid size-12 place-items-center rounded-2xl bg-lime text-night"><Sparkles className="size-5" /></span>
          <p className="mt-3 font-semibold"><L>{"PDF oder Fotos der Speisekarte"}</L></p>
          <p className="mt-1 max-w-sm text-sm text-dim"><L>{"Kategorien, Gerichte, Beschreibungen und Preise werden automatisch erkannt. Du prüfst alles, bevor es übernommen wird."}</L></p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button type="button" onClick={() => fileRef.current?.click()}><Upload className="size-4" /> <L>{"Datei wählen"}</L></Button>
            <Button type="button" variant="secondary" onClick={() => camRef.current?.click()}><Camera className="size-4" /> <L>{"Foto aufnehmen"}</L></Button>
          </div>
          <p className="mt-3 text-xs text-faint"><L>{"PDF bis 20 Seiten oder mehrere Fotos · JPG, PNG, HEIC"}</L></p>
          <input ref={fileRef} type="file" accept="application/pdf,image/*" multiple hidden onChange={(e) => { start(e.target.files); e.target.value = ""; }} />
          <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { start(e.target.files); e.target.value = ""; }} />
        </div>
        <L>{error && (
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-rose/30 bg-rose/10 px-3 py-2 text-sm text-rose">
            <span className="min-w-0 flex-1">{error.msg}</span>
            {error.upgrade && <Link href="/dashboard/billing" className="font-semibold text-fg underline underline-offset-4">Tarife ansehen</Link>}
          </div>
        )}</L>
      </div>
    );
  }

  // ── Working ──
  if (phase.kind === "work") {
    const pct = phase.step === 0 ? 8 : phase.step === 1 ? 12 + Math.round((phase.done / Math.max(1, phase.total)) * 78) : 96;
    return (
      <div className="mt-3 rounded-2xl border border-edge-strong bg-hi/[0.03] p-4 sm:p-5">
        {phase.thumbs.length > 0 && (
          <div className="mb-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
            {phase.thumbs.map((t, i) => (
              <div key={i} className="relative shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={t} alt="" className={cn("h-24 w-auto rounded-lg border border-edge object-cover transition", i < phase.done ? "opacity-100" : "opacity-50")} />
                {i < phase.done && <span className="absolute end-1 top-1 grid size-5 place-items-center rounded-full bg-lime text-night"><Check className="size-3" /></span>}
              </div>
            ))}
          </div>
        )}
        <div className="h-1.5 overflow-hidden rounded-full bg-hi/10">
          <div className="h-full rounded-full bg-brand transition-[width] duration-700" style={{ width: `${pct}%` }} />
        </div>
        <ul className="mt-4 space-y-2 text-sm">
          {STEPS.map((s, i) => (
            <li key={s} className={cn("flex items-center gap-2.5", i > phase.step ? "text-faint" : "text-fg")}>
              {i < phase.step ? <Check className="size-4 text-brand" /> : i === phase.step ? <Loader2 className="size-4 animate-spin" /> : <span className="size-4 rounded-full border border-edge" />}
              {s}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-dim"><L>{phase.msg}</L></p>
      </div>
    );
  }

  // ── Review ──
  const count = sections.reduce((n, s) => n + s.items.length, 0);
  const open = sections.reduce((n, s) => n + s.items.filter((i) => i.check).length, 0);
  const infoRows = ([["name", "Name"], ["phone", "Telefon"], ["address", "Adresse"], ["hours", "Öffnungszeiten"]] as const).filter(([k]) => info[k]);

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-edge-strong bg-hi/[0.03] px-4 py-3">
        <FileText className="size-4 text-dim" />
        <p className="min-w-0 flex-1 text-sm"><b>{sections.length} <L>{"Kategorien ·"}</L> {count} <L>{"Gerichte"}</L></b>{open > 0 && <span className="text-gold"> · {open} <L>{"zum Prüfen"}</L></span>}</p>
        <button type="button" onClick={() => { setPhase({ kind: "pick" }); setSections([]); setError(null); }} className="text-xs font-semibold text-dim hover:text-fg"><L>{"Neu hochladen"}</L></button>
      </div>
      <L>{error && <p className="mt-2 rounded-xl border border-gold/40 bg-gold/10 px-3 py-2 text-sm">{error.msg}</p>}</L>

      {infoRows.length > 0 && (
        <div className="mt-3 rounded-2xl border border-edge p-3">
          <p className="text-xs font-semibold text-dim"><L>{"Restaurant (wird nur in leere Felder übernommen)"}</L></p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {infoRows.map(([k, label]) => (
              <label key={k} className="block text-xs text-faint">
                <L>{label}</L>
                <input value={info[k] ?? ""} onChange={(e) => setInfo((v) => ({ ...v, [k]: e.target.value }))} className="mt-0.5 w-full rounded-lg border border-edge bg-bg/60 px-2.5 py-1.5 text-sm text-fg outline-none focus:border-brand" />
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="mt-3 max-h-[62vh] space-y-3 overflow-y-auto pe-1">
        {sections.map((s) => (
          <div key={s.key} className="rounded-2xl border border-edge">
            <div className="flex items-center gap-2 border-b border-edge px-3 py-2">
              <input value={s.title} onChange={(e) => upd(s.key, (x) => ({ ...x, title: e.target.value }))} className="min-w-0 flex-1 bg-transparent font-semibold outline-none" aria-label={l$("Kategorie")} />
              <span className="text-xs text-faint">{s.items.length}</span>
              <button type="button" onClick={() => setSections((all) => all.filter((x) => x.key !== s.key))} aria-label={l$("Kategorie entfernen")} className="grid size-7 place-items-center rounded-lg text-faint hover:bg-hi/5 hover:text-rose"><Trash2 className="size-3.5" /></button>
            </div>
            <ul className="divide-y divide-edge">
              {s.items.map((it) => (
                <li key={it.key} className={cn("flex gap-2 px-3 py-2", it.check && "bg-gold/10")}>
                  <div className="min-w-0 flex-1">
                    <div className="flex gap-2">
                      <input value={it.name} onChange={(e) => updItem(s.key, it.key, { name: e.target.value })} placeholder={l$("Name")} className="min-w-0 flex-1 bg-transparent text-sm font-medium outline-none" />
                      {it.variants?.length ? (
                        <span className="shrink-0 text-xs text-dim">{it.variants.map((v) => `${v.label} ${v.price}`).join(" · ")}</span>
                      ) : (
                        <input value={it.price ?? ""} onChange={(e) => updItem(s.key, it.key, { price: e.target.value, check: e.target.value ? undefined : it.check })} placeholder={l$("Preis")} className="w-20 shrink-0 bg-transparent text-end text-sm tabular-nums outline-none" />
                      )}
                    </div>
                    <input value={it.description ?? ""} onChange={(e) => updItem(s.key, it.key, { description: e.target.value })} placeholder={l$("Beschreibung")} className="w-full bg-transparent text-xs text-dim outline-none" />
                    {it.check && (
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-gold">
                        <AlertTriangle className="size-3.5" /> {it.check}
                        <button type="button" onClick={() => updItem(s.key, it.key, { check: undefined })} className="ms-1 font-semibold underline underline-offset-2"><L>{"Passt"}</L></button>
                      </p>
                    )}
                  </div>
                  <button type="button" onClick={() => upd(s.key, (x) => ({ ...x, items: x.items.filter((i) => i.key !== it.key) }))} aria-label={l$("Gericht entfernen")} className="grid size-7 shrink-0 place-items-center rounded-lg text-faint hover:bg-hi/5 hover:text-rose"><Trash2 className="size-3.5" /></button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => upd(s.key, (x) => ({ ...x, items: [...x.items, { key: key(), name: "", description: "", price: "", tags: "", image: "", variants: [], badges: [], soldOut: false }] }))} className="flex w-full items-center gap-1.5 px-3 py-2 text-xs font-semibold text-dim hover:text-fg">
              <Plus className="size-3.5" /> <L>{"Gericht"}</L>
            </button>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button type="button" onClick={() => finish("replace")}><L>{"Karte ersetzen"}</L></Button>
        <Button type="button" variant="secondary" onClick={() => finish("append")}><L>{"Ergänzen"}</L></Button>
        <p className="w-full text-xs text-faint sm:ms-2 sm:w-auto sm:flex-1"><L>{"Fotos und Allergene kannst du danach im Editor ergänzen."}</L></p>
      </div>
    </div>
  );
}
