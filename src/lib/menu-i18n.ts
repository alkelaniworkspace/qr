/**
 * Menu languages: the owner writes the menu in one language (base) and adds
 * translations. Texts live next to the original (`i18n` on items, sections and
 * promos, `i18n` on the menu for subtitle/footer), so reordering or deleting
 * dishes keeps everything in sync. Guests switch the language on the page.
 */
import type { MenuItemData, MenuSectionData, PromoData } from "@/lib/codes/types";

export const MENU_LANGS = ["de", "ar", "tr"] as const;
export type MenuLang = (typeof MENU_LANGS)[number];
export const MENU_LANG_LABEL: Record<MenuLang, string> = { de: "Deutsch", ar: "العربية", tr: "Türkçe" };
export const MENU_LANG_SHORT: Record<MenuLang, string> = { de: "DE", ar: "عربي", tr: "TR" };
export const isMenuLang = (v: unknown): v is MenuLang => typeof v === "string" && (MENU_LANGS as readonly string[]).includes(v);

type Tr = Record<string, Record<string, string> | undefined> | undefined;
const pick = (tr: Tr, lang: string, key: string, fallback: string) => (tr?.[lang]?.[key]?.trim() ? tr[lang]![key]! : fallback);

/** Base language and all languages a guest can choose (base first). */
export function menuLangs(c: Record<string, unknown>): { base: MenuLang; all: MenuLang[] } {
  const base = isMenuLang(c.baseLang) ? c.baseLang : "de";
  const extra = (Array.isArray(c.langs) ? c.langs : []).filter(isMenuLang).filter((l) => l !== base);
  return { base, all: [base, ...extra] };
}

/** Content with all translatable texts switched to `lang` (falls back to the original per text). */
export function localizeMenu(c: Record<string, unknown>, lang: MenuLang): Record<string, unknown> {
  const { base } = menuLangs(c);
  if (lang === base) return c;
  const top = c.i18n as Tr;
  const sections = ((c.sections as (MenuSectionData & { i18n?: Tr })[]) ?? []).map((s) => ({
    ...s,
    srcTitle: s.title,
    title: pick(s.i18n, lang, "title", s.title),
    note: pick(s.i18n, lang, "note", s.note),
    items: (s.items as (MenuItemData & { i18n?: Tr })[]).map((it) => ({
      ...it,
      name: pick(it.i18n, lang, "name", it.name),
      description: pick(it.i18n, lang, "description", it.description),
    })),
  }));
  const promos = ((c.promos as (PromoData & { i18n?: Tr })[]) ?? []).map((p) => ({
    ...p,
    kicker: pick(p.i18n, lang, "kicker", p.kicker),
    title: pick(p.i18n, lang, "title", p.title),
    text: pick(p.i18n, lang, "text", p.text),
    tag: pick(p.i18n, lang, "tag", p.tag),
  }));
  return { ...c, sections, promos, subtitle: pick(top, lang, "subtitle", String(c.subtitle ?? "")), footer: pick(top, lang, "footer", String(c.footer ?? "")) };
}

/** Fixed words on the menu page. Keyed by the German text. */
const UI: Record<Exclude<MenuLang, "de">, Record<string, string>> = {
  ar: {
    "Lieferung": "توصيل", "Abholung": "استلام", "Online": "اطلب", "bestellen →": "أونلاين ←", "Anrufen": "اتصال", "Route": "الطريق", "Bewertungen": "التقييمات",
    "Öffnungszeiten": "أوقات الدوام", "Gericht suchen": "ابحث عن طبق", "Suche löschen": "مسح البحث", "Beliebt": "الأكثر طلباً", "Was unsere Gäste am liebsten bestellen": "ما يطلبه ضيوفنا أكثر",
    "Top": "الأفضل", "Neu": "جديد", "Merken": "حفظ", "Gericht": "طبق", "Gerichte": "أطباق", "Heute ausverkauft": "نفد اليوم", "Heute": "اليوم",
    "So findest du uns": "كيف تصل إلينا", "Karte öffnen": "افتح الخريطة", "Anrufen & bestellen": "اتصل واطلب", "Per WhatsApp bestellen": "اطلب عبر واتساب",
    "Was unsere Gäste sagen": "ماذا يقول ضيوفنا", "Alle Bewertungen auf Google": "كل التقييمات على Google", "Portion": "حصة", "Schließen": "إغلاق",
    "Größe wählen": "اختر الحجم", "Allergene": "مسببات الحساسية", "Teilen": "مشاركة", "Hell oder dunkel": "فاتح أو داكن", "Kategorie": "القسم",
    "Vegan": "نباتي صرف", "Vegetarisch": "نباتي", "Scharf": "حار", "Hausgemacht": "صنع منزلي", "Nichts gefunden": "لا توجد نتائج",
    "Geöffnet · bis": "مفتوح · حتى", "Geschlossen · öffnet": "مغلق · يفتح", "morgen": "غداً", "Sprache": "اللغة", "ab": "من", "aus": "نفد", "Hier erscheinen bald deine Gerichte.": "ستظهر أطباقنا هنا قريباً.",
    "Gluten": "غلوتين", "Krebstiere": "قشريات", "Eier": "بيض", "Fisch": "سمك", "Erdnüsse": "فول سوداني", "Soja": "صويا", "Milch": "حليب", "Schalenfrüchte": "مكسرات",
    "Sellerie": "كرفس", "Senf": "خردل", "Sesam": "سمسم", "Sulfite": "كبريتيت", "Lupinen": "ترمس", "Weichtiere": "رخويات",
  },
  tr: {
    "Lieferung": "Teslimat", "Abholung": "Gel-al", "Online": "Online", "bestellen →": "sipariş →", "Anrufen": "Ara", "Route": "Yol tarifi", "Bewertungen": "Yorumlar",
    "Öffnungszeiten": "Çalışma saatleri", "Gericht suchen": "Yemek ara", "Suche löschen": "Aramayı temizle", "Beliebt": "Popüler", "Was unsere Gäste am liebsten bestellen": "Misafirlerimizin en sevdikleri",
    "Top": "Favori", "Neu": "Yeni", "Merken": "Kaydet", "Gericht": "yemek", "Gerichte": "yemek", "Heute ausverkauft": "Bugün tükendi", "Heute": "Bugün",
    "So findest du uns": "Bize ulaşın", "Karte öffnen": "Haritayı aç", "Anrufen & bestellen": "Ara ve sipariş ver", "Per WhatsApp bestellen": "WhatsApp ile sipariş",
    "Was unsere Gäste sagen": "Misafirlerimiz ne diyor", "Alle Bewertungen auf Google": "Tüm Google yorumları", "Portion": "Porsiyon", "Schließen": "Kapat",
    "Größe wählen": "Boyut seç", "Allergene": "Alerjenler", "Teilen": "Paylaş", "Hell oder dunkel": "Açık veya koyu", "Kategorie": "Kategori",
    "Vegan": "Vegan", "Vegetarisch": "Vejetaryen", "Scharf": "Acı", "Hausgemacht": "Ev yapımı", "Nichts gefunden": "Sonuç yok",
    "Geöffnet · bis": "Açık · kapanış", "Geschlossen · öffnet": "Kapalı · açılış", "morgen": "yarın", "Sprache": "Dil", "ab": "", "aus": "tükendi", "Hier erscheinen bald deine Gerichte.": "Yemekler yakında burada.",
    "Gluten": "Gluten", "Krebstiere": "Kabuklular", "Eier": "Yumurta", "Fisch": "Balık", "Erdnüsse": "Yer fıstığı", "Soja": "Soya", "Milch": "Süt", "Schalenfrüchte": "Kabuklu yemişler",
    "Sellerie": "Kereviz", "Senf": "Hardal", "Sesam": "Susam", "Sulfite": "Sülfit", "Lupinen": "Acı bakla", "Weichtiere": "Yumuşakçalar",
  },
};
export const menuUi = (lang: MenuLang) => (de: string) => (lang === "de" ? de : UI[lang][de] ?? de);
const DAY: Record<MenuLang, string[]> = { de: ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"], ar: ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"], tr: ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"] };
/** Translates the German open-state label of lib/hours ("Geöffnet · bis 22:00", "Geschlossen · öffnet Mo 11:00"). */
export function localizeOpenLabel(label: string, lang: MenuLang): string {
  if (lang === "de") return label;
  const t = menuUi(lang);
  let m = label.match(/^Geöffnet · bis (.+)$/);
  if (m) return `${t("Geöffnet · bis")} ${m[1]}`;
  m = label.match(/^Geschlossen · öffnet (?:(morgen|So|Mo|Di|Mi|Do|Fr|Sa) )?(\d\d:\d\d)$/);
  if (m) {
    const day = m[1] === "morgen" ? t("morgen") : m[1] ? DAY[lang][DAY.de.indexOf(m[1])] : "";
    return `${t("Geschlossen · öffnet")} ${day ? day + " " : ""}${m[2]}`;
  }
  return label;
}
