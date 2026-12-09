# Handoff: Qlick (QR-Code SaaS)

This file explains the current state of the project and how to continue work.
Read it before starting a task. Update the "Last state" and "Open items" sections at the end of every session.

---

## 1. The product

**Qlick** (working name, earlier "Scanwerk"; change in one place: `src/lib/site.ts`) is a QR-code SaaS for small businesses in the DACH region (restaurants, cafés, shops, events).

- The UI is **German**. The public site (header, home, `/preise`, footer) is also available in **English**.
- **Static codes** are free and unlimited. They work without an account, stored in the browser.
- **Dynamic codes** use a short link (`/r/[slug]`): the content can be changed later and scans are counted.
- **Hosted mobile pages**: menu, link page, vCard, Google review, coupon, PDF, event (with sign-up), mini website, poll, forms.
- **Print & video**: posters A6 to A0 (PDF), stickers with a cut line (SVG/PNG/JPG/PDF), animation as MP4 (WebCodecs + mp4-muxer).

## 2. Talking to the owner

- The owner writes **Arabic (Levantine dialect)**. Reply in the same dialect, short and direct. Technical terms may stay in English.
- The owner cares about strong, professional design. Earlier feedback:
  - **No overload.** Simple, clean, strong.
  - **No all-caps and no letter spacing** in the app UI.
  - **No green in the app.** The brand colour is **lime** (`#bdfb04` / CTA `#c8ff2e`) with black/white, in light and dark mode.
  - Pricing page: stays in the site theme. Pro = black card with a lime halo, Business = **pomegranate red** (`#c8102e` / `#e2294f`). The 150+ quote also uses red. Gold and navy were tried and **rejected**.
  - Fonts: professional ones only (Inter, Plus Jakarta Sans, Poppins, Fraunces, Playfair, Cormorant, DM Serif Display). No handwriting and no Bebas.
- Before showing a visual change, render it yourself (Playwright screenshot, see §6) and check it.

## 3. Stack & infrastructure

- **Next.js 16** (App Router, Turbopack), React 19, Tailwind 4 (tokens in `src/app/globals.css` → `@theme`), motion/react, lucide-react.
  - ⚠️ `AGENTS.md`: Next 16 differs from your training data. Read `node_modules/next/dist/docs/` before using a Next API.
- **Supabase** (Postgres + Auth + Storage), project ref `qcpjgmdzlhauydkangqh`.
  - Migrations live in `supabase/migrations/`. Apply new ones to the live project with the Supabase MCP (`apply_migration`).
  - Writes go through security-definer RPCs and RLS.
- **Vercel**: project `qr`, team `alkelani-workspace`.
  - Production alias: `qr-woad-three.vercel.app`.
  - **Every push to `main` deploys production.**
- **Resend** for email (RSVP confirmation). See `src/lib/email.ts`, env vars `RESEND_API_KEY` and `MAIL_FROM`.

### Env vars (Vercel)
- **Present:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_APP_URL` (= `https://www.qlickqr.com`), `VISITOR_SALT`, `SUPABASE_SECRET_KEY`, `RESEND_API_KEY` (sending-only, domain qlickqr.com), `MAIL_FROM` (`Qlick <info@qlickqr.com>`).
- **Also present:** `SEND_EMAIL_HOOK_SECRET` (Supabase Send Email hook, enabled).
- `STRIPE_WEBHOOK_SECRET` is set (webhook `we_1UcuBDRs50zEu6yi7xY4uDUB` in the **3LedMaker sandbox**, test mode, created by the owner's request for testing).
- **Missing:** `STRIPE_SECRET_KEY` (owner pastes the sandbox `sk_test_` for testing; for real money a separate Qlick Stripe account with live keys and a new live webhook), optional `STRIPE_AUTOMATIC_TAX=1`, `ANTHROPIC_API_KEY` (needed for the AI menu import from links, PDFs and photos).

### Domain & mail
- Domain **qlickqr.com** (DNS at Hostinger; apex redirects to `www`). Mailbox `info@qlickqr.com` (Hostinger) = contact + admin e-mail.
- Resend domain `qlickqr.com` (id `4b5eaf77-2ec7-421e-9fc4-e705b50a441b`); DNS records set at Hostinger, verified.
- **Never** print, commit or ask for secrets in chat.

## 4. Git workflow

- Working branch: `design-polish-studios-auth`. After each finished piece of work, push to **both**:
  `git push origin HEAD:design-polish-studios-auth HEAD:main`
- Before committing, run `npm run verify` (typecheck, lint, QR decode test, SQL test with PGlite, import test) and `npx next build`.
- Delete temporary test images (e.g. `public/_shot/`) before committing.
- Never put model names into commits or code.

## 5. Code map (the most important files)

| Area | Files |
|---|---|
| Code types, fields, schemas, defaults | `src/lib/codes/types.ts` |
| Studio (4 steps: Type → Content → Design → Print) | `src/components/studio/wizard.tsx`, `content-form.tsx`, `design-panel.tsx` (QR design), `design-editor.tsx` (page colours/font), `preview.tsx`, `step-dock.tsx` (floating back/next + mobile preview sheet) |
| Date/time picker | `src/components/ui/date-time-field.tsx` (used for `datetime`/`date` fields) |
| App frame with sidebar | `src/components/shell/app-shell.tsx`, `studio-nav.tsx`, `src/lib/shell-data.ts` (calls `connection()`, rendered per request) |
| Hosted pages | `src/components/pages/hosted-pages.tsx` (shell + switch), `pages-v2.tsx` (site, links, vCard, review, coupon, event, PDF in the Showcase style), `menu-showcase.tsx` + `menu-showcase.css` (Showcase menu and all shared `sc-`/`pv-` styles), `menu-page.tsx` (classic menu engine), `poll-page.tsx`, `smart-img.tsx`, `rsvp-card.tsx` |
| Opening hours | `src/lib/hours.ts` parses free text ("Mo–Fr 11–22 Uhr") for the live "Geöffnet · bis 22:00" state and today's line |
| Page looks | `PAGE_LOOKS` in `src/lib/page-design.ts` (14 looks), picker `src/components/studio/page-look-picker.tsx` (live previews, all types except menu). Heroes: card, full, cover (= card), centered, minimal |
| Page design system | `src/lib/page-design.ts` (FONTS, PRESETS, `resolveDesign`, `designVars`); CSS `.pg …` in `globals.css` |
| 20 menu templates | `src/lib/menu-templates.ts` (header/nav/heading/items/texture + design; retired IDs are mapped in `RETIRED`), picker `src/components/studio/menu-template-picker.tsx` |
| Menu import | `src/lib/menu-import.ts`, `menu-dom.ts`, `menu-capture.ts` (bookmarklet), `src/app/import/` |
| Images | `src/app/api/img/route.ts` (sharp WebP proxy), `src/lib/image-url.ts`, `src/lib/safe-fetch.ts` (SSRF-safe) |
| Print/sticker/video | `src/components/print/*`, `src/lib/print/*`, `src/lib/video/mp4.ts` |
| Plans & limits | `src/lib/plans.ts`: Free 1, Start 15, Pro 50, Business 150 dynamic codes, 150+ on request. **Keep in sync with** `plan_dynamic_limit()` in `supabase/migrations/20261116100000_plan_limits_v2.sql` |
| Pricing | `src/app/preise/page.tsx`, `src/components/marketing/pricing-plans.tsx` (cards + ruler calculator); also used on the home page |
| Public site | `src/app/page.tsx`, `src/components/marketing/*` (header, footer, hero …) |
| i18n (app, Arabic) | Studio, dashboard and admin are written in German and wrapped: `<L>{"Text"}</L>` for text, `l$("Text")` (`const l$ = useL()`) for attributes. Arabic comes from `src/lib/i18n-ar.ts` (keyed by the German text; missing keys stay German). Cookie `qlick.lang=ar` (settings → Sprache) sets `lang="ar" dir="rtl"` on the app shell only. Hosted pages and form views force `dir="ltr" lang="de"`. Use logical classes (`ms-/me-/ps-/pe-/start-/end-`) in app UI; arrows get `rtl:-scale-x-100`. New UI text: wrap it and add the Arabic line to `i18n-ar.ts`. |
| i18n | `src/lib/i18n.ts` (`pick`), `src/lib/i18n-server.ts` (`getT()` for server components), `src/components/i18n/lang-provider.tsx` (`useT()`, `LangSwitch`). Texts are pairs: `T("Deutsch", "English")`. Cookie `qlick.lang`. |
| Events/RSVP | `src/app/api/rsvp/*`, `supabase/migrations/20261115160000_event_rsvp.sql`, `src/components/dashboard/rsvp-list.tsx` |
| Polls | `supabase/migrations/20261115150000_polls.sql`, `src/components/dashboard/poll-results.tsx` |
| Forms 2.0 | `src/lib/forms/types.ts` (fields, settings, `isVisible` logic, `validateAnswers`), `looks.ts` (14 looks × light/dark, `FORM_FONTS`), `templates.ts` (23 templates, 6 categories); `src/components/forms/form-view.tsx` (renderer: classic + steps, thumb/preview/select modes), `form-builder.tsx` (Inhalt/Design/Einstellungen + Advanced, autosave, drag reorder), `form-thumb.tsx` (tilted paper preview), `template-gallery.tsx`; submit + mails in `src/app/f/[slug]/actions.ts` |
| Tests | `scripts/verify-qr.mts`, `verify-sql.mts`, `verify-import.mts` |

## 6. Testing & pitfalls

- **Dev server:** `npx next dev -p 3000`.
  - If new CSS rules don't show up, Turbopack has a stale cache: `pkill -f "next dev"; rm -rf .next`, then restart.
- **Screenshots:** Playwright is preinstalled (`require('playwright')`, `chromium.launch()`).
  - Theme: `localStorage.setItem('scanwerk.theme','dark'|'light')` via `addInitScript`.
  - Language: cookie `qlick.lang=en`.
  - Menu previews without a database: `/v#…` URLs via `encodePage` from `src/lib/codes/page-link.ts`.
- **Network:** the cloud session only reaches hosts that are allowed (package registries, Pinterest). Other sites (Unsplash, the owner's sites) are blocked here.
- The React-Compiler ESLint rules are strict (e.g. no assignments to `document.*` inside a component; move them into a helper function).
- `verify-qr` imports `sticker-studio` → `content-form`. Anything that pulls in page CSS must be loaded lazily (`next/dynamic`), see `menu-template-picker.tsx`.

## 7. Last state (2026-12-09)

Done and pushed (commits "Menu: Showcase templates …" and "Hosted pages: new Showcase-style designs …"):

- The owner rejected the old menu designs as too plain and approved a delivery-app style preview ("Rocco's"). It is now the **Showcase menu** (`menu-showcase.tsx`):
  - 10 templates at the top of the picker (Feuer = default, Glut, Granatapfel, Trattoria, Schwarz & Gold, Street, Meer, Kaffeehaus, Rosé, Lime Night); `engine: "showcase"`, `hero: "card" | "full"`.
  - Cover with parallax, profile card (logo, rating, live open state), delivery/pickup/online chips, actions (call, WhatsApp, route, reviews), auto promo slider, search, sticky category chips with icons from the title, "Beliebt" carousel, per-category layout (auto/list/grid/cards/compact, set in the menu builder), dish sheet (portal) with sizes and allergens, reviews with count-up, hours with "Heute", map card, socials, floating call bar, light/dark switch.
  - New menu fields: whatsapp, orderUrl, delivery, pickup, instagram/tiktok/facebook, promos[], rating, ratingCount, reviewUrl, reviews[]; section `layout`.
- All other hosted pages except the poll were rebuilt in the same language (`pages-v2.tsx`). New fields: site (whatsapp, gallery[], rating, reviews), review (`feedback` = e-mail/WhatsApp for direct feedback; the Google button always stays visible, no review gating).
- 14 "Looks" with live previews above "Farben & Schrift" for every non-menu type.
- Shell uses `overflow-x-clip` (not hidden) so sticky nav and the floating bar work.
- Studio round 2 (owner feedback: empty strip beside previews, old starter designs, step dock too weak):
  - `live-thumb.tsx` scales a live page to exactly the box width (used by both pickers and the starter gallery).
  - Pickers and starters show **demo content with photos** (`src/lib/samples.ts`, Unsplash hot-links, placeholder on failure). Picking a template/look only changes the design; starters copy texts **without photos and contact data** (`withoutPhotos` in `templates.ts`).
  - `STARTERS` rebuilt: 15 starters in 3 categories (Gastronomie, Geschäft & Kontakt, Aktionen & Events) with filter tabs (`starter-gallery.tsx`), all on the new templates/looks.
  - Editor: right column `live-pane.tsx` = sticky phone that fits the window height (uses CSS `zoom`, so scrolling inside is exact), toggle Handy-Seite / QR-Code (step 2 opens on the phone, step 3 on the code).
  - New step bar (`step-dock.tsx`): sticky at the bottom of the editor column, back, clickable steps 1–4, big next button; on phones "Vorschau" opens a sheet (portal to body).
  - Unsplash photo IDs in `samples.ts` were not all verified from the cloud session (Unsplash is blocked there). Check the studio once in production and swap any that do not load.
- Round 3: preview cards smaller again; hovering/touching a card glides slowly down through the whole page (`live-thumb.tsx`).
- Link page: 52 platforms with real brand icons and colours (`src/lib/platforms.ts`, paths in `brand-paths.ts` generated from simple-icons, CC0; LinkedIn/Lieferando/Wolt/Amazon/E-Mail/Telefon/Website drawn or lucide). Links now have `icon` (platform key or auto), `image` (own icon) and `highlight`. New editor `links-editor.tsx` (quick-add chips, icon menu with search + upload). Six link styles (`linkStyle`: cards, brand, tiles, glass, outline, spotlight) with live preview picker `link-style-picker.tsx`. `brandOf()` now uses the platform list everywhere.
- Test images for screenshots: put photos into `public/_shot/` and use `http://localhost:3000/_shot/x.jpg` in `/v#` payloads (the proxy 404s, the image then loads directly). Delete before committing.

### Session 2026-11-17 (late): accounts, admin, trash
- Migration `20261117200000_admin_trash.sql` + `20261117201000_admin_user.sql` (both applied live):
  - profiles: `role`, `plan_until`, `plan_source` (free/paid/gift), `plan_note`, `suspended_at/_reason`. `admin_emails` table (seeded `info@qlickqr.com`): signing up with that address makes the account admin.
  - `effective_plan()` (gift expires → free). Codes: `archived_at`, `deleted_at` (trash, purged after 30 days by pg_cron `purge-qr-trash`), `locked_at/_reason` (admin lock, owner cannot undo). Locked codes / suspended owners show the pause page; trashed codes 404.
  - Admin RPCs (all call `require_admin()`): `admin_overview`, `admin_users`, `admin_user`, `admin_codes`, `admin_audit_log`, `admin_set_plan`, `admin_suspend_user`, `admin_set_role`, `admin_code_action`. Every action is written to `admin_audit`.
- User side: `/dashboard/codes` has tabs Aktiv / Archiv / Papierkorb; delete = trash, restore, delete forever only from trash.
- Admin UI `/admin` (only visible to admins, sidebar "Verwaltung"): Übersicht (KPIs, 30-day bars), Nutzer (search/filter, detail page with gift plan + duration, suspend, role, user's codes), Codes (filters incl. trash/locked/guest, actions menu), Protokoll.
- The admin pages were not screenshot-checked (needs a logged-in admin). Check once in production after the owner signs up.
- Google sign-in works (Google Cloud project "My First Project", app published, External). Branding verification: first attempt failed (domain not verified, privacy page empty). Fixed: full `/datenschutz` (with "Anmeldung mit Google" + Limited Use), Search Console domain property verified via TXT at Hostinger (keep that record). Owner re-submits after 24 h ("I have fixed the issues").
- Branded auth e-mails: Supabase "Send Email" hook → `POST /api/auth/email` (verifies the standard-webhooks signature with `SEND_EMAIL_HOOK_SECRET`, renders `src/lib/auth-email.ts`, sends via Resend from `MAIL_FROM`; logo `public/email/qlick-logo.png`). Links go to `/auth/confirm?token_hash=…&type=…&next=…`. New pages `/forgot` and `/reset-password` (+ "Passwort vergessen?" on login).
- Gifts & limits (migration `20261117210000_gifts_limits.sql`, applied live): `profiles.code_limit` (null = plan default, -1 = unlimited, n), `dynamic_limit(uid)` used by the triggers and the app (`dynamicLimit()` in `src/lib/account.ts`). `plan_grants`: gift any e-mail (`admin_gift_email`); applied at once if the account exists, else in `handle_new_user` on sign-up (months count from activation). Admin page `/admin/gifts` (form with live preview + open gifts with revoke), user detail has "Dynamische Codes" limit card and "Geschenk-E-Mail senden". Gift e-mail `src/lib/gift-email.ts`; CTA for new people → `/signup?gift=1&email=…` (prefilled, gift banner).
- All e-mails share `src/lib/mail-layout.ts` (auth, gift, RSVP).
- Billing & settings (migrations `20261117220000_billing_settings.sql`, `20261117221000_user_by_email.sql`, applied live):
  - Stripe (`src/lib/billing.ts`, stripe-node v23, API 2026-10-28; `current_period_end` lives on subscription items). Products `qlick_{plan}` and prices with lookup key `qlick_{plan}_{month|year}_v1` are created on first use; founder coupon `QLICK_FOUNDER` (40 % forever, 100 seats). 14-day trial on the first subscription. Server actions in `src/app/dashboard/billing/actions.ts` (checkout, change plan with proration, cancel/resume at period end, customer portal). Webhook `POST /api/billing/webhook` syncs the profile (`subscription_*`, `billing_interval`, `current_period_end`, `cancel_at_period_end`; paid plan → `plan_source='paid'`, ended → Free) and sends a welcome mail. Everything shows a friendly "kommt gleich" error until `STRIPE_SECRET_KEY` exists.
  - `/dashboard/billing` = `BillingView` (current plan card, usage meters, plans with monthly/yearly toggle, payment method, invoices from Stripe, FAQ).
  - `/dashboard/settings`: profile name, e-mail change, password (handles re-authentication code), login methods, sign out everywhere, notification toggles (`notify_product`, `notify_reports`), theme + site language, JSON export (`/api/account/export`), delete account (ends subscription, `auth.admin.deleteUser`).
  - Legal: `/agb`, `/widerruf` (with model form), `/impressum` (reads `site.owner`), `/kuendigen` (§ 312k BGB, no login: confirms by mail with timestamp, mails info@, sets cancel_at_period_end if the e-mail has a live subscription), `/hilfe` (FAQ). Footer + sidebar link to them. Legal texts are drafts, not lawyer-reviewed.
- Settings: profile photo with round crop (`avatar-editor.tsx`: drag, wheel/pinch, slider; 512 px WebP to `assets/<uid>/avatar-*.webp`; `profiles.avatar_url`, migration `20261117222000_avatar.sql`), shown in the sidebar. Password change only via e-mail link (`sendPasswordLink` → recovery mail → `/reset-password`). Portal config is created in code (`ensurePortalConfig`, metadata app=qlick). The webhook re-reads subscriptions with the SDK API version.
- Forms 2.0 (migration `20261117230000_forms_v2.sql`, applied live): new field types (time, url, yesno, slider, statement), field options (half width, min/max/step, other, shuffle, maxSelect, slider labels) and conditional logic (`logic: {field, op, value}`; server skips hidden fields). Settings: look/mode(light|dark|auto)/font/accent/layout(classic|steps)/cover/logo/progress, thank-you title, and Advanced (closeAt + maxResponses enforced in `submit_form_response` → CLOSED/FULL, oncePerDevice via localStorage, notifyOwner via `form_owner_email` RPC, confirmField copy to respondent, redirectUrl, closedMessage). Mails are sent with `after()`. Old forms (settings.theme) still render (mapped to lime/paper). Builder autosaves after 1.1 s; the server drops empty options and fills empty labels.
- Google branding verification is approved (Qlick name + logo on the Google consent screen).
- `site.owner` (name/street/city/phone) in `src/lib/site.ts` is still empty; Impressum is still a placeholder. Needs the owner's legal name and address.

### Session 2026-11-30: AI menu import from PDF / photos
- New first tab "PDF / Foto" in the menu import (`src/components/studio/menu-file-import.tsx`): drop zone, "Datei wählen" (PDF + images, multiple), "Foto aufnehmen" (`capture="environment"`), progress with page thumbs, review screen (editable categories/items/prices, yellow rows = `check` reason from the AI, "Passt", delete, add), restaurant info (name/phone/address/hours, only fills empty fields), then "Karte ersetzen" / "Ergänzen".
- Browser side `src/lib/menu-pages.ts`: pdfjs-dist renders each PDF page (max 20) to JPEG ≤2000 px + text layer; photos via `createImageBitmap` (EXIF rotation). One request per page (3 in parallel) to stay under Vercel's 4.5 MB body limit. `mergePages` joins sections that continue across pages.
- Server: `POST /api/menu-import/page` → `extractMenuPage` in `src/lib/menu-import.ts` (vision). Only Pro/Business/admin (else `upgrade: true`), 120 pages/hour per user. Model is configurable via env `ANTHROPIC_MODEL`.
- Tested locally with a real PDF and a mocked AI response (no key here). **Needs `ANTHROPIC_API_KEY` on Vercel** (owner sets it), then test with a real menu.

### Session 2026-11-30 (late): import categories, cover, Arabic UI
- Menu import now runs a second AI step (`organizeMenu` + `POST /api/menu-import/organize`, text only) that sorts all dishes into clean, navigable categories (keeps good printed ones, splits mixed ones, merges duplicates). The page prompt also asks for sensible categories.
- Showcase menu: wide cover banners (ratio ≥ 1.3) are shown whole (`data-wide`, aspect-ratio of the image) instead of cropped into a tall box; profile card overlaps less.
- Arabic app UI (studio, dashboard, settings, billing, admin, forms builder) with RTL. ~1180 strings in `i18n-ar.ts`. Font: IBM Plex Sans Arabic (fontsource) as fallback; CSS already lists "Thmanyah Sans" first. The owner wants **Thmanyah (خط ثمانية)**: its licence forbids redistributing the files, so the owner downloads it (thmanyah.com, sent by e-mail) and uploads the files; then add `@font-face` for "Thmanyah Sans" (self-hosted woff2 in `public/fonts/`).
- PDF/photo import into an **empty** menu is applied straight away (no review step): a green card shows the counts and the items to check; the menu builder is the place to fix things. With an existing menu the review with Ersetzen/Ergänzen stays.
- Phone preview fills placeholders only for required fields (name). Optional extras (rating, delivery, pickup, hours, subtitle) no longer show fake values.
- Menus start empty: menu defaults and restaurant starters keep only the look (no sample dishes, offers, reviews, ratings, hours). Empty menu builder shows "Deine Karte ist noch leer" and the import box opens by itself. The showcase page shows a soft placeholder when there are no categories.
- Showcase scrolling calmer: dishes no longer fade/slide in one by one (only blocks do, 10 px, 0.45 s, off with reduced motion); cover parallax runs once per frame with translate3d and no scaling; the scroll spy pauses 0.9 s after a chip tap.
- Arabic font everywhere: every font stack (app, hosted pages, menus, forms) lists "Thmanyah Sans" (serif stacks also "Thmanyah Serif Display") and then "IBM Plex Sans Arabic" (loaded globally from fontsource). **Thmanyah files are still missing**: once the owner uploads them, convert to woff2 into `public/fonts/thmanyah/` and add the `@font-face` rules in `globals.css` (font-display: swap, unicode-range Arabic).
- Not translated yet: the public site (de/en only), print step (`src/components/print/*`, keeps poster texts German on purpose), toast/error texts built with template strings.

### Session 2026-12-01: steadier guest pages, menu languages
- Shaky guest pages: removed the scroll-linked cover parallax, block reveals are opacity only, the page background layer no longer animates (it is page-tall, animating it repainted everything), `image` backgrounds use a sticky viewport-high img, and on touch screens (`hover: none`) all `backdrop-filter` inside `.pg` is off (glass becomes a near-solid surface). Floating call bar is solid.
- Category chip row (Showcase): no longer slides sideways while the page scrolls; the active chip is only scrolled into view (by the pixels needed) 180 ms after scrolling stops. Section headings have no reveal fade. Measured with Playwright: chip-row movements during a scroll went from 78 to 9 (highlight changes only).
- Menu languages (`src/lib/menu-i18n.ts`): menu content has `baseLang` (de|ar|tr), `langs` and translations stored next to the originals (`i18n.{lang}` on items {name, description}, sections {title, note}, promos, menu {subtitle, footer}); schema in `types.ts` (`trMap`). `localizeMenu(c, lang)` swaps texts (falls back per text), `menuUi(lang)` translates the fixed words of the Showcase page, `localizeOpenLabel` the open/closed label.
- Editor: `menu-languages.tsx` (card under the menu builder: base language, extra languages with n/m counter, "Jetzt übersetzen" / "Alles neu übersetzen"); per-dish translation inputs in the expanded dish of `MenuBuilder` (`langs` prop).
- AI: `translateMenu` + `POST /api/menu-import/translate` (Pro/Business/admin, 60/h). Natural menu language per country (prompt has examples per language), not word by word. Client sends parts of ~45 dishes in parallel per language.
- Guest page: Showcase has a language switch top-left on the cover (DE / عربي / TR); choice saved in localStorage `qlick.menuLang`, else the phone language if offered. Arabic switches the menu (and the dish sheet) to `dir="rtl"`; prices, times and chips are bidi-isolated. Category icons use the original title (`srcTitle`). Classic menu engine: `ClassicMenu` in `menu-lang.tsx` adds a small switch above the menu.
- Not tested against the live AI (no key here); mocked locally. Test a real translation in production.

### Session 2026-12-09: lost Supabase access, backup
- **Nobody can open the Supabase project `qcpjgmdzlhauydkangqh` (name "QrCodes") right now.** The Supabase connector is on a7mad.kelani@gmail.com (orgs: MyBrand, a7mad.kelani's Org [Pro]); the owner checked alkelaniworkspace (GitHub), a7mad.kelani, "Ahmad Alkelani" and GitHub zaatarinow9: the project is in none of them. The site itself runs fine (keys in Vercel). Support ticket SU-577749 (free plan, no guaranteed answer); advised to re-file from the dashboard support form under the Pro org.
- `SUPABASE_SECRET_KEY` is a Vercel "sensitive" env var: it cannot be read back, only used by the running app.
- New read-only backup: `GET /api/admin/backup` (admin only, `requireAdmin`) returns `qlick-backup-YYYY-MM-DD.json.gz` with all tables, auth users (no passwords) and the storage file list. Button "Sicherung herunterladen" on `/admin`.
- If access does not come back: plan = new project "Qlick" in a known org, apply all migrations from `supabase/migrations`, import the backup (same slugs, so printed codes keep working), copy storage files, test on a preview deployment, then switch the Vercel env vars (old project stays untouched for rollback).

## 8. Open items / ideas

1. **Owner setup:** in Google Cloud OAuth add origins `https://www.qlickqr.com`, `https://qlickqr.com`; in Supabase Auth set Site URL `https://www.qlickqr.com` + redirect `https://www.qlickqr.com/**`; sign up with `info@qlickqr.com` (becomes admin). Resend domain is verified. Enable the Supabase Send Email hook (Auth → Hooks, HTTPS, URL `https://www.qlickqr.com/api/auth/email`), put its secret into Vercel env `SEND_EMAIL_HOOK_SECRET` and redeploy.
   - **Payments go live** once the owner has Qlick's own Stripe account: set `STRIPE_SECRET_KEY`, add webhook endpoint `https://www.qlickqr.com/api/billing/webhook` (events: checkout.session.completed, customer.subscription.*, invoice.paid, invoice.payment_failed) → `STRIPE_WEBHOOK_SECRET`, activate the customer portal in the Stripe dashboard. Before that, still needed: Gewerbe, Stripe account, tax decision (Kleinunternehmer or MwSt), final prices/trial, legal pages (AGB, Widerruf, Impressum, Datenschutz).
2. **English for studio/dashboard**: the Arabic mechanism (`<L>`/`l$` + dictionary) can take an `EN` dictionary the same way. Arabic: check the logged-in pages (dashboard, admin) in RTL in production and fix leftovers; add Thmanyah once the owner uploads it.
3. **Guests (no account)** can still create unlimited dynamic codes server-side (the limit only applies to accounts). Close that if the owner wants it.
4. **More QR design options** (design panel), requested earlier.
5. **Test the menu import on real sites and real PDFs/photos** once `ANTHROPIC_API_KEY` is set (needs a link from the owner, e.g. Kepizza).
6. **Poll page** still has the older look; bring it to the Showcase style.
7. Owner feedback on the new pages is pending (only the menu was approved explicitly).
8. Ideas I proposed (the owner has not decided yet):
   - ordering at the table via WhatsApp;
   - daily dish / happy hour by time;
   - one code per table with statistics;
   - review prompt after visiting the menu;
   - printable table displays in the template style.
