import { gzipSync } from "node:zlib";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { adminClient } from "@/lib/supabase/admin";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** Every table of the app. Keep in sync with supabase/migrations. */
const TABLES = ["profiles", "qr_codes", "scans", "forms", "form_responses", "event_rsvps", "poll_votes", "plan_grants", "admin_emails", "admin_audit"] as const;

/**
 * Full read-only backup for the owner: all rows of all tables, the list of
 * accounts (no passwords) and a list of all stored files. Only admins.
 * Download: GET /api/admin/backup → qlick-backup-YYYY-MM-DD.json.gz
 */
export async function GET() {
  await requireAdmin();
  const db = adminClient();
  const out: Record<string, unknown> = { created_at: new Date().toISOString(), project: process.env.NEXT_PUBLIC_SUPABASE_URL, tables: {}, counts: {} };
  const tables = out.tables as Record<string, unknown[]>;
  const counts = out.counts as Record<string, number | string>;

  for (const t of TABLES) {
    const rows: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db.from(t).select("*").range(from, from + 999);
      if (error) { counts[t] = `error: ${error.message}`; break; }
      rows.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    tables[t] = rows;
    if (typeof counts[t] !== "string") counts[t] = rows.length;
  }

  // Accounts (login data stays with Supabase; passwords are never exported).
  const users: unknown[] = [];
  for (let page = 1; page < 100; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) { counts.auth_users = `error: ${error.message}`; break; }
    users.push(...data.users.map((u) => ({ id: u.id, email: u.email, phone: u.phone, created_at: u.created_at, last_sign_in_at: u.last_sign_in_at, email_confirmed_at: u.email_confirmed_at, providers: u.app_metadata?.providers ?? [u.app_metadata?.provider], user_metadata: u.user_metadata })));
    if (data.users.length < 1000) break;
  }
  out.auth_users = users;
  if (typeof counts.auth_users !== "string") counts.auth_users = users.length;

  // Stored files: every path with its size, so they can be copied later.
  const files: { bucket: string; path: string; size: number | null; public: boolean }[] = [];
  const { data: buckets } = await db.storage.listBuckets();
  for (const b of buckets ?? []) {
    const walk = async (prefix: string): Promise<void> => {
      for (let offset = 0; ; offset += 1000) {
        const { data } = await db.storage.from(b.id).list(prefix, { limit: 1000, offset });
        for (const f of data ?? []) {
          const path = prefix ? `${prefix}/${f.name}` : f.name;
          if (f.id === null) await walk(path);
          else files.push({ bucket: b.id, path, size: (f.metadata as { size?: number } | null)?.size ?? null, public: b.public });
        }
        if (!data || data.length < 1000) break;
      }
    };
    await walk("");
  }
  out.storage = { buckets: (buckets ?? []).map((b) => ({ id: b.id, public: b.public })), files };
  counts.files = files.length;

  const body = gzipSync(Buffer.from(JSON.stringify(out)));
  const day = new Date().toISOString().slice(0, 10);
  return new NextResponse(new Uint8Array(body), {
    headers: {
      "Content-Type": "application/gzip",
      "Content-Disposition": `attachment; filename="qlick-backup-${day}.json.gz"`,
      "Cache-Control": "no-store",
    },
  });
}
