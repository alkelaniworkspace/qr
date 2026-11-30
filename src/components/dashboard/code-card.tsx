import { L } from "@/components/i18n/lang-provider";
import Link from "next/link";
import { trashDaysLeft } from "@/lib/time";
import { BarChart3 } from "lucide-react";
import { CODE_TYPES } from "@/lib/codes/types";
import { qrData } from "@/lib/codes/payload";
import type { QrCodeRow } from "@/lib/codes/model";
import { renderQrSvg } from "@/lib/qr/render";
import { normalizeStyle } from "@/lib/qr/style";
import { CodeActions, type CodeView } from "./code-actions";
import { TypeIcon } from "@/components/type-icon";
import { cn } from "@/lib/cn";

const nf = new Intl.NumberFormat("de-DE");
const df = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "short", year: "numeric" });

type Row = Pick<QrCodeRow, "id" | "name" | "slug" | "type" | "mode" | "content" | "style" | "status" | "scan_count" | "created_at" | "deleted_at" | "locked_at">;

/** One code as a card: badge, preview, name, scans, actions. */
export function CodeCard({ code, view = "active" }: { code: Row; view?: CodeView }) {
  const def = CODE_TYPES[code.type];
  const dynamic = code.mode === "dynamic";
  const svg = renderQrSvg(qrData(code), normalizeStyle(code.style), { size: 640, id: `c-${code.slug}` });
  const href = dynamic ? `/dashboard/codes/${code.id}` : `/dashboard/codes/${code.id}/edit`;
  const accent = view === "trash" || code.locked_at ? "border-s-rose" : code.status === "paused" ? "border-s-gold" : dynamic ? "border-s-brand" : "border-s-lime";
  const daysLeft = code.deleted_at ? trashDaysLeft(code.deleted_at) : 0;

  return (
    <div className={cn("card group relative flex flex-col overflow-visible border-s-[3px] p-5 transition duration-300 hover:-translate-y-1 hover:border-hi/20", accent, view === "trash" && "opacity-75 saturate-50 hover:opacity-100 hover:saturate-100")}>
      <div className="flex items-center justify-between gap-2">
        {view === "trash" ? (
          <span className="badge bg-rose/15 text-rose"><L>{"Noch"}</L> {daysLeft} <L>{daysLeft === 1 ? "Tag" : "Tage"}</L></span>
        ) : code.locked_at ? (
          <span className="badge bg-rose text-white"><L>{"Gesperrt"}</L></span>
        ) : code.status === "paused" ? (
          <span className="badge bg-gold text-night"><L>{"Pausiert"}</L></span>
        ) : dynamic ? (
          <span className="badge bg-brand text-on-brand"><L>{"Dynamisch"}</L></span>
        ) : (
          <span className="badge bg-hi/10 text-dim"><L>{"Statisch"}</L></span>
        )}
        <CodeActions id={code.id} name={code.name} svg={svg} status={code.status} dynamic={dynamic} compact view={view} locked={!!code.locked_at} />
      </div>
      <Link href={href} className="mt-4 flex items-center gap-4">
        <span className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-2xl bg-hi/[0.04] p-2 transition group-hover:scale-[1.04] [&>svg]:h-auto [&>svg]:max-h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
        <span className="min-w-0">
          <span className="block truncate font-display text-lg leading-tight">{code.name}</span>
          <span className="mt-1 flex items-center gap-1.5 text-xs text-dim"><TypeIcon name={def.icon} className="size-3.5" /> <L>{def.label}</L></span>
          <span className="mt-0.5 block text-xs text-faint">{df.format(new Date(code.created_at))}</span>
        </span>
      </Link>
      <div className="mt-4 flex items-end justify-between border-t border-edge pt-4">
        {dynamic ? (
          <div>
            <p className="font-display text-3xl leading-none tabular-nums">{nf.format(code.scan_count)}</p>
            <p className="mt-1 text-xs text-dim"><L>{"Scans"}</L></p>
          </div>
        ) : (
          <p className="text-xs text-dim"><L>{"Inhalt steckt im Code"}</L></p>
        )}
        <Link href={href} className="inline-flex items-center gap-1.5 rounded-xl bg-hi/[0.06] px-3 py-2 text-xs font-bold transition hover:bg-brand hover:text-on-brand">
          <L>{dynamic ? <><BarChart3 className="size-3.5" /> Statistik</> : "Bearbeiten"}</L>
        </Link>
      </div>
    </div>
  );
}
