import { getServerSupabase } from "@/lib/supabase";
import { isAdminSession } from "@/lib/admin-auth";

// Live overview numbers for the admin dashboard. Server-side only, behind the
// admin password session, using the server Supabase client. Each count is a
// head-only exact count, so no user rows ever leave the server. A count that
// fails comes back as null and the dashboard shows "—" for it.
export const dynamic = "force-dynamic";

export async function GET() {
  if (!isAdminSession()) return Response.json({ ok: false, error: "Admin sign-in required." }, { status: 401 });
  const supabase = getServerSupabase();
  if (!supabase) return Response.json({ ok: true, configured: false, stats: null });

  async function count(table: string, apply?: (q: any) => any): Promise<number | null> {
    let q: any = supabase!.from(table).select("*", { count: "exact", head: true });
    if (apply) q = apply(q);
    const { count: n, error } = await q;
    return error ? null : (n ?? 0);
  }

  const [totalUsers, verifiedStudents, pendingReviews, activeListings, activeJobs, openReports, suspendedUsers, auditEntries] = await Promise.all([
    count("hustly_profiles"),
    count("hustly_student_verifications", (q) => q.eq("status", "approved")),
    count("hustly_student_verifications", (q) => q.in("status", ["pending_manual_review", "resubmission_requested"])),
    count("hustly_listings", (q) => q.eq("status", "active")),
    count("hustly_job_requests", (q) => q.in("status", ["requested", "accepted", "in_progress"])),
    count("hustly_reports", (q) => q.eq("status", "open")),
    count("hustly_profiles", (q) => q.eq("account_status", "suspended")),
    count("hustly_admin_audit_logs"),
  ]);

  return Response.json({
    ok: true,
    configured: true,
    stats: { totalUsers, verifiedStudents, pendingReviews, activeListings, activeJobs, openReports, suspendedUsers, auditEntries },
  });
}
