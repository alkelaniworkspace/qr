"use client";

import { L, useL } from "@/components/i18n/lang-provider";
import { useState, useTransition } from "react";
import { Ban, Check, Crown, Gift, Infinity as Inf, Loader2, QrCode, RotateCcw, ShieldCheck, ShieldOff } from "lucide-react";
import { giftPlan, setCodeLimit, setRole, suspendUser } from "@/app/admin/actions";
import { PLANS, planOf } from "@/lib/plans";
import { cn } from "@/lib/cn";

const PLAN_CHOICES = [
  { id: "start", label: "Start", hint: "15 dynamische Codes" },
  { id: "pro", label: "Pro", hint: "50 dynamische Codes" },
  { id: "business", label: "Business", hint: "150 dynamische Codes" },
];
const DURATIONS = [
  { id: "1m", label: "1 Monat", months: 1 },
  { id: "3m", label: "3 Monate", months: 3 },
  { id: "6m", label: "6 Monate", months: 6 },
  { id: "12m", label: "1 Jahr", months: 12 },
  { id: "forever", label: "Unbegrenzt", months: 0 },
  { id: "date", label: "Bis Datum", months: -1 },
];

function addMonths(m: number) {
  const d = new Date();
  d.setMonth(d.getMonth() + m);
  d.setHours(23, 59, 59, 0);
  return d.toISOString();
}

export function UserPanel({ id, self, role, suspended, suspendedReason, plan, effectivePlan, gift, codeLimit, used }: {
  id: string; self: boolean; role: "user" | "admin"; suspended: boolean; suspendedReason: string | null; plan: string; effectivePlan: string; gift: boolean;
  codeLimit: number | null; used: number;
}) {
  const l$ = useL();
  const [notify, setNotify] = useState(true);
  const [message, setMessage] = useState("");
  const [limitMode, setLimitMode] = useState<"plan" | "custom" | "unlimited">(codeLimit === null ? "plan" : codeLimit === -1 ? "unlimited" : "custom");
  const [custom, setCustom] = useState(String(codeLimit !== null && codeLimit >= 0 ? codeLimit : 100));
  const planDefault = PLANS[planOf(effectivePlan)].dynamic;
  const [pick, setPick] = useState("pro");
  const [dur, setDur] = useState("1m");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<string | null>, ok: string) => start(async () => {
    const err = await fn();
    setMsg(err ? { ok: false, text: err } : { ok: true, text: ok });
  });
  const until = () => {
    const d = DURATIONS.find((x) => x.id === dur)!;
    if (d.months === 0) return null;
    if (d.months === -1) return date ? new Date(`${date}T23:59:59`).toISOString() : null;
    return addMonths(d.months);
  };
  const chip = (on: boolean) => cn("rounded-xl border px-3 py-2 text-start text-[13px] font-semibold transition", on ? "border-lime bg-lime/10 text-fg ring-1 ring-lime/40" : "border-edge text-dim hover:border-edge-strong hover:text-fg");

  return (
    <div className="space-y-4">
      <div className="card p-5">
        <p className="flex items-center gap-2 text-[15px] font-semibold"><Gift className="size-4 text-lime" /> <L>{"Tarif verschenken"}</L></p>
        <p className="mt-1 text-[13px] text-dim"><L>{"Gilt sofort. Nach Ablauf fällt das Konto automatisch auf Free zurück, die Codes bleiben erhalten."}</L></p>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {PLAN_CHOICES.map((p) => (
            <button key={p.id} type="button" onClick={() => setPick(p.id)} className={chip(pick === p.id)}>
              <span className="block"><L>{p.label}</L></span><span className="block text-[11px] font-medium text-faint"><L>{p.hint}</L></span>
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {DURATIONS.map((d) => <button key={d.id} type="button" onClick={() => setDur(d.id)} className={cn(chip(dur === d.id), "py-1.5")}><L>{d.label}</L></button>)}
        </div>
        {dur === "date" && <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="mt-3 h-11 w-full rounded-xl border border-edge bg-surface px-3 text-sm outline-none focus:border-brand/60" />}
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={l$("Notiz (nur intern), z. B. Pilotkunde, Freund, Gewinnspiel")} className="mt-3 h-11 w-full rounded-xl border border-edge bg-surface px-3 text-sm outline-none placeholder:text-faint focus:border-brand/60" />
        <label className="mt-3 flex cursor-pointer items-center gap-3">
          <span className={cn("relative h-6 w-11 shrink-0 rounded-full transition", notify ? "bg-lime" : "bg-hi/20")}>
            <span className={cn("absolute top-0.5 size-5 rounded-full bg-white shadow transition-all", notify ? "start-[22px]" : "start-0.5")} />
          </span>
          <input type="checkbox" className="sr-only" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
          <span className="text-[13px] font-semibold"><L>{"Geschenk-E-Mail senden"}</L></span>
        </label>
        {notify && <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={2} maxLength={400} placeholder={l$("Persönliche Nachricht (optional, steht in der E-Mail)")} className="mt-3 w-full resize-none rounded-xl border border-edge bg-surface px-3 py-2.5 text-sm outline-none placeholder:text-faint focus:border-brand/60" />}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" disabled={pending || (dur === "date" && !date)} onClick={() => run(() => giftPlan(id, pick, until(), note, notify, message), notify ? "Tarif verschenkt, E-Mail gesendet." : "Tarif verschenkt.")} className="btn-cta inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-bold disabled:opacity-50">
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Crown className="size-4" />} <L>{"Verschenken"}</L>
          </button>
          {(plan !== "free" || gift) && (
            <button type="button" disabled={pending} onClick={() => run(() => giftPlan(id, "free", null, ""), "Auf Free zurückgesetzt.")} className="inline-flex h-11 items-center gap-2 rounded-xl border border-edge px-4 text-sm font-semibold text-dim hover:text-fg">
              <RotateCcw className="size-4" /> <L>{"Auf Free setzen"}</L>
            </button>
          )}
        </div>
      </div>

      <div className="card p-5">
        <p className="flex items-center gap-2 text-[15px] font-semibold"><QrCode className="size-4" /> <L>{"Dynamische Codes"}</L></p>
        <p className="mt-1 text-[13px] text-dim"><L>{"Genutzt:"}</L> <b className="text-fg">{used}</b> <L>{"von"}</L> <L>{codeLimit === -1 ? "unbegrenzt" : codeLimit ?? planDefault}</L>{codeLimit !== null && <span className="text-faint"> <L>{"(eigenes Limit)"}</L></span>}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <button type="button" onClick={() => setLimitMode("plan")} className={cn(chip(limitMode === "plan"), "py-1.5")}><L>{"Wie im Tarif ("}</L>{planDefault})</button>
          <button type="button" onClick={() => setLimitMode("custom")} className={cn(chip(limitMode === "custom"), "py-1.5")}><L>{"Eigene Anzahl"}</L></button>
          <button type="button" onClick={() => setLimitMode("unlimited")} className={cn(chip(limitMode === "unlimited"), "inline-flex items-center gap-1.5 py-1.5")}><Inf className="size-4" /> <L>{"Unbegrenzt"}</L></button>
        </div>
        {limitMode === "custom" && <input type="number" min={0} max={100000} value={custom} onChange={(e) => setCustom(e.target.value)} aria-label={l$("Anzahl")} className="mt-3 h-11 w-36 rounded-xl border border-edge bg-surface px-3 text-sm outline-none focus:border-brand/60" />}
        <button type="button" disabled={pending} onClick={() => run(() => setCodeLimit(id, limitMode === "plan" ? null : limitMode === "unlimited" ? -1 : Math.max(0, Math.floor(Number(custom) || 0))), "Limit gespeichert.")} className="mt-3 inline-flex h-11 items-center gap-2 rounded-xl bg-fg px-5 text-sm font-bold text-bg">
          <Check className="size-4" /> <L>{"Limit speichern"}</L>
        </button>
      </div>

      <div className="card p-5">
        <p className="flex items-center gap-2 text-[15px] font-semibold"><Ban className="size-4 text-rose" /> <L>{"Konto sperren"}</L></p>
        <p className="mt-1 text-[13px] text-dim"><L>{"Gesperrt: keine neuen Codes, alle Codes zeigen eine Pause-Seite. Nichts wird gelöscht."}</L></p>
        {suspended ? (
          <>
            <p className="mt-3 rounded-xl bg-rose/10 px-3 py-2 text-[13px] text-rose"><L>{"Gesperrt"}</L>{suspendedReason ? `: ${suspendedReason}` : ""}</p>
            <button type="button" disabled={pending} onClick={() => run(() => suspendUser(id, false, ""), "Konto entsperrt.")} className="mt-3 inline-flex h-11 items-center gap-2 rounded-xl bg-fg px-5 text-sm font-bold text-bg">
              <Check className="size-4" /> <L>{"Entsperren"}</L>
            </button>
          </>
        ) : (
          <>
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={l$("Grund (sieht der Nutzer)")} className="mt-3 h-11 w-full rounded-xl border border-edge bg-surface px-3 text-sm outline-none placeholder:text-faint focus:border-brand/60" disabled={self} />
            <button type="button" disabled={pending || self} onClick={() => run(() => suspendUser(id, true, reason), "Konto gesperrt.")} className="mt-3 inline-flex h-11 items-center gap-2 rounded-xl bg-rose px-5 text-sm font-bold text-white disabled:opacity-40">
              <Ban className="size-4" /> <L>{"Sperren"}</L>
            </button>
          </>
        )}
      </div>

      <div className="card p-5">
        <p className="flex items-center gap-2 text-[15px] font-semibold"><ShieldCheck className="size-4" /> <L>{"Rolle"}</L></p>
        <p className="mt-1 text-[13px] text-dim"><L>{"Admins sehen diese Verwaltung und können alles ändern."}</L></p>
        <button type="button" disabled={pending || self} onClick={() => run(() => setRole(id, role === "admin" ? "user" : "admin"), role === "admin" ? "Admin-Rechte entfernt." : "Ist jetzt Admin.")} className="mt-3 inline-flex h-11 items-center gap-2 rounded-xl border border-edge px-4 text-sm font-semibold disabled:opacity-40">
          {role === "admin" ? <><ShieldOff className="size-4" /> <L>{"Admin-Rechte entfernen"}</L></> : <><ShieldCheck className="size-4" /> <L>{"Zum Admin machen"}</L></>}
        </button>
      </div>

      <L>{msg && <p className={cn("rounded-xl px-4 py-3 text-sm font-semibold", msg.ok ? "bg-lime/15 text-fg" : "bg-rose/10 text-rose")}>{msg.text}</p>}</L>
    </div>
  );
}
