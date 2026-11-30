"use client";

import { createContext, useContext } from "react";
import { useRouter } from "next/navigation";
import { LANG_COOKIE, pick, type Lang } from "@/lib/i18n";
import { AR } from "@/lib/i18n-ar";

const Ctx = createContext<Lang>("de");

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <Ctx.Provider value={lang}>{children}</Ctx.Provider>;
}

export const useLang = () => useContext(Ctx);
export const useT = () => pick(useContext(Ctx));

/**
 * App UI (studio, dashboard, admin) is written in German; Arabic comes from the
 * dictionary in i18n-ar.ts, keyed by the German text. Unknown text stays German.
 */
const tr = (lang: Lang, s: string) => (lang === "ar" ? AR[s] ?? AR[s.trim()] ?? s : s);
export function useL() {
  const lang = useContext(Ctx);
  return <T,>(s: T): T => (typeof s === "string" ? (tr(lang, s) as T) : s);
}
export function L({ children }: { children?: React.ReactNode }) {
  const lang = useContext(Ctx);
  return <>{typeof children === "string" ? tr(lang, children) : children}</>;
}

/** DE | EN switch. Stores the choice for a year and re-renders on the server. */
export function saveLang(l: Lang) {
  document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
  document.documentElement.setAttribute("lang", l);
}

export function LangSwitch({ className = "" }: { className?: string }) {
  const current = useLang();
  const lang = current === "ar" ? "de" : current;
  const router = useRouter();
  const set = (l: Lang) => {
    if (l === lang) return;
    saveLang(l);
    router.refresh();
  };
  return (
    <div role="radiogroup" aria-label="Sprache / Language" className={`relative inline-flex h-9 items-center rounded-xl border border-edge p-0.5 text-[12px] font-bold ${className}`}>
      {(["de", "en"] as const).map((l) => (
        <button key={l} type="button" role="radio" aria-checked={lang === l} onClick={() => set(l)}
          className={`h-full rounded-[10px] px-2.5 transition ${lang === l ? "bg-fg text-bg" : "text-dim hover:text-fg"}`}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

/** Locale for dates and numbers in the app UI (Arabic months, Latin digits). */
export const appLocale = (lang: Lang) => (lang === "ar" ? "ar-u-nu-latn" : "de-DE");
export function AppDate({ value, opts }: { value: string | number | Date; opts: Intl.DateTimeFormatOptions }) {
  const lang = useContext(Ctx);
  return <>{new Intl.DateTimeFormat(appLocale(lang), opts).format(new Date(value))}</>;
}
