import { TriangleExclamation } from "@gravity-ui/icons";
import type { Metadata } from "next";
import { formatAgo } from "@/components/admin/format";
import { JobList, RetryAllButton } from "@/components/admin/job-list";
import { Pager } from "@/components/admin/pager";
import { UrlTabs } from "@/components/admin/url-tabs";
import { getWorkerStatus, JOB_STATUSES, listJobs, type JobStatus } from "@/lib/data/admin";
import { requireAdmin } from "@/lib/data/session";

export const metadata: Metadata = { title: "Jobs" };

const LABEL: Record<JobStatus, string> = { FAILED: "Failed", PENDING: "Pending", RUNNING: "Running", DONE: "Done" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

function jobsHref(status: JobStatus, page = 1) {
  const params = new URLSearchParams({ status });
  if (page > 1) params.set("page", String(page));
  return `/admin/jobs?${params}`;
}

export default async function AdminJobsPage({ searchParams }: PageProps<"/admin/jobs">) {
  await requireAdmin();
  const sp = await searchParams;
  const status = JOB_STATUSES.find((s) => s === first(sp.status).toUpperCase()) ?? "FAILED";
  const [{ jobs, counts, total, page, pageSize }, worker] = await Promise.all([
    listJobs({ status, page: Number(first(sp.page)) || 1 }),
    getWorkerStatus(),
  ]);

  return (
    <div className="lk-admin-page">
      <header className="lk-admin-head">
        <div>
          <h1 className="lk-h1">Jobs</h1>
          <p className="lk-sub">Background work: syncing Instagram, AI categories, Auto-reply, automations, publishing. Done and failed jobs are kept 14 days.</p>
        </div>
        {counts.FAILED ? <RetryAllButton count={counts.FAILED} /> : null}
      </header>

      {worker.healthy ? null : (
        <div className="lk-admin-banner" role="status">
          <TriangleExclamation className="lk-icon" aria-hidden />
          <div>
            <strong>{worker.enabled ? "The worker isn't running." : "The worker is switched off on this server."}</strong>{" "}
            {worker.enabled
              ? `Pending jobs wait until it's back. Last heartbeat: ${worker.lastSeenAt ? formatAgo(worker.lastSeenAt) : "never"}.`
              : "WORKER_ENABLED=false: another process must run the worker, or pending jobs never run."}
          </div>
        </div>
      )}

      <UrlTabs
        label="Status"
        value={status}
        tabs={JOB_STATUSES.map((s) => ({ id: s, label: LABEL[s], count: counts[s], href: jobsHref(s) }))}
      />

      {jobs.length ? (
        <JobList jobs={jobs} />
      ) : (
        <div className="card lk-card">
          <div className="lk-empty">
            <h2>No {LABEL[status].toLowerCase()} jobs</h2>
            <p>{status === "FAILED" ? "Nothing has failed. All good." : "Nothing here right now."}</p>
          </div>
        </div>
      )}

      <Pager page={page} pageSize={pageSize} total={total} hrefFor={(p) => jobsHref(status, p)} />
    </div>
  );
}
