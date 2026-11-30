"use client";

import type { PageItem, PageResult, PageSection } from "@/lib/menu-import";

/** One page ready for the server: base64 image (no data: prefix) + text layer of PDFs. */
export interface PageInput { image: string; mediaType: "image/jpeg"; text: string; preview: string }

export const MAX_PAGES = 20;
const MAX_SIDE = 2000;

async function canvasToJpeg(canvas: HTMLCanvasElement): Promise<{ image: string; preview: string }> {
  let q = 0.85;
  let url = canvas.toDataURL("image/jpeg", q);
  while (url.length > 3_800_000 && q > 0.45) { q -= 0.12; url = canvas.toDataURL("image/jpeg", q); }
  const thumb = document.createElement("canvas");
  const k = 220 / Math.max(canvas.width, canvas.height);
  thumb.width = Math.round(canvas.width * k);
  thumb.height = Math.round(canvas.height * k);
  thumb.getContext("2d")!.drawImage(canvas, 0, 0, thumb.width, thumb.height);
  return { image: url.slice(url.indexOf(",") + 1), preview: thumb.toDataURL("image/jpeg", 0.7) };
}

async function photoToPage(file: File): Promise<PageInput> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!bmp) throw new Error(`„${file.name}“ kann nicht geöffnet werden. Bitte als JPG oder PNG speichern.`);
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return { ...(await canvasToJpeg(c)), mediaType: "image/jpeg", text: "" };
}

async function pdfToPages(file: File, onPage: (done: number, total: number) => void): Promise<PageInput[]> {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerPort) {
    pdfjs.GlobalWorkerOptions.workerPort = new Worker(new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url), { type: "module" });
  }
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise.catch(() => null);
  if (!doc) throw new Error("Diese PDF lässt sich nicht öffnen. Ist sie passwortgeschützt?");
  const total = Math.min(doc.numPages, MAX_PAGES);
  const pages: PageInput[] = [];
  for (let n = 1; n <= total; n++) {
    const page = await doc.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(3, MAX_SIDE / Math.max(base.width, base.height));
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    await page.render({ canvas, viewport, background: "#ffffff" }).promise;
    const content = await page.getTextContent().catch(() => null);
    const text = content ? content.items.map((it) => ("str" in it ? it.str + (it.hasEOL ? "\n" : " ") : "")).join("").replace(/[ \t]+/g, " ").trim() : "";
    pages.push({ ...(await canvasToJpeg(canvas)), mediaType: "image/jpeg", text });
    page.cleanup();
    onPage(n, total);
  }
  await task.destroy();
  return pages;
}

/** PDFs become one image per page; photos stay one page each. */
export async function filesToPages(files: File[], onProgress: (msg: string) => void): Promise<PageInput[]> {
  const out: PageInput[] = [];
  for (const f of files) {
    if (out.length >= MAX_PAGES) break;
    if (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) {
      const pages = await pdfToPages(f, (d, t) => onProgress(`PDF wird vorbereitet … Seite ${d} von ${t}`));
      out.push(...pages.slice(0, MAX_PAGES - out.length));
    } else {
      onProgress(`Foto ${out.length + 1} wird vorbereitet …`);
      out.push(await photoToPage(f));
    }
  }
  return out;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-zäöüß0-9]/g, "");

/** Joins page results in order: dishes at the top of a page continue the last section of the page before. */
export function mergePages(results: PageResult[]) {
  const sections: PageSection[] = [];
  const restaurant: PageResult["restaurant"] = {};
  for (const r of results) {
    for (const k of ["name", "phone", "address", "hours"] as const) if (!restaurant[k] && r.restaurant[k]) restaurant[k] = r.restaurant[k];
    r.sections.forEach((s, i) => {
      const last = sections[sections.length - 1];
      const same = last && (norm(last.title) === norm(s.title) || (i === 0 && s.continued && (!s.title || norm(s.title) === norm(last.title))));
      if (same) {
        const seen = new Set(last.items.map((x) => norm(x.name)));
        last.items.push(...s.items.filter((x) => !seen.has(norm(x.name))));
        if (!last.note && s.note) last.note = s.note;
      } else {
        sections.push({ ...s, title: s.title || "Weitere Gerichte", items: [...s.items] });
      }
    });
  }
  return { restaurant, sections };
}

export type { PageItem, PageResult, PageSection };
