"use client";

import { useEffect, useMemo, useState } from "react";
import { MenuPage } from "./menu-page";
import { MENU_LANG_SHORT, isMenuLang, localizeMenu, menuLangs, type MenuLang } from "@/lib/menu-i18n";

/** Language switch for the classic menu engine (the Showcase menu has its own in the cover). */
export function ClassicMenu({ c }: { c: Record<string, unknown> }) {
  const { base, all } = menuLangs(c);
  const [lang, setLang] = useState<MenuLang>(base);
  const key = all.join(",");
  useEffect(() => {
    const offered = key.split(",");
    let pick: string | null = null;
    try { pick = localStorage.getItem("qlick.menuLang"); } catch { /* private mode */ }
    if (!pick || !offered.includes(pick)) pick = (navigator.languages ?? [navigator.language]).map((x) => x.slice(0, 2)).find((x) => offered.includes(x)) ?? null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the guest's language is only known in the browser
    if (pick && isMenuLang(pick)) setLang(pick);
  }, [key]);
  const local = useMemo(() => localizeMenu(c, lang), [c, lang]);
  if (all.length < 2) return <MenuPage c={c} />;
  return (
    <div dir={lang === "ar" ? "rtl" : "ltr"} lang={lang}>
      <div className="mb-4 flex justify-center">
        <div className="inline-flex gap-1 rounded-full border border-[var(--pg-line)] bg-[var(--pg-card)] p-1 text-[13px] font-bold">
          {all.map((l) => (
            <button key={l} type="button" onClick={() => { setLang(l); try { localStorage.setItem("qlick.menuLang", l); } catch { /* ignore */ } }}
              className={`rounded-full px-3 py-1.5 transition ${l === lang ? "bg-[var(--pg-fg)] text-[var(--pg-bg)]" : "text-[var(--pg-muted)]"}`}>{MENU_LANG_SHORT[l]}</button>
          ))}
        </div>
      </div>
      <MenuPage c={local} />
    </div>
  );
}
