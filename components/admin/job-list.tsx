"use client";

import { ArrowRotateRight, ChevronDown } from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import { useState, useTransition } from "react";
import { retryFailedJobsAction, retryJobAction } from "@/app/actions/admin";
import { Ago } from "@/components/admin/format";
import { ConfirmDialog, notify } from "@/components/ui";
import type { AdminJob } from "@/lib/data/admin";

function JobRow({ job }: { job: AdminJob }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const detailsId = `job-${job.id}`;

  const retry = () =>
    startTransition(async () => {
      const r = await retryJobAction(job.id);
      notify(r.ok ? { title: "Job queued again", description: job.type, tone: "success" } : { title: r.error, tone: "danger" });
    });

  return (
    <li className="lk-admin-job" data-open={open || undefined}>
      <div className="lk-admin-job__main">
        <div className="lk-admin-job__type lk-mono lk-ellipsis">{job.type}</div>
        <div className="lk-admin-job__meta">
          <span className="lk-num">
            Attempt {job.attempts}/{job.maxAttempts}
          </span>
          <span aria-hidden>·</span>
          <Ago iso={job.createdAt} prefix="created" />
          <span aria-hidden>·</span>
          {job.status === "PENDING" ? <Ago iso={job.runAt} prefix="runs" /> : <Ago iso={job.updatedAt} prefix="updated" />}
        </div>
        {job.lastError ? <div className="lk-admin-job__err lk-admin-err">{job.lastError}</div> : null}
        {open ? (
          <dl className="lk-admin-job__details" id={detailsId}>
            {job.lastError ? (
              <>
                <dt>Error</dt>
                <dd>
                  <pre>{job.lastError}</pre>
                </dd>
              </>
            ) : null}
            <dt>Payload</dt>
            <dd>
              <pre>{job.payload}</pre>
            </dd>
            <dt>Job ID</dt>
            <dd className="lk-mono">{job.id}</dd>
          </dl>
        ) : null}
      </div>
      <div className="lk-admin-job__actions">
        <Button size="sm" variant="ghost" aria-expanded={open} aria-controls={detailsId} onPress={() => setOpen(!open)}>
          {open ? "Less" : "Details"}
          <ChevronDown className="lk-icon lk-admin-job__chev" aria-hidden />
        </Button>
        {job.status === "FAILED" ? (
          <Button size="sm" variant="secondary" isPending={pending} onPress={retry}>
            <ArrowRotateRight className="lk-icon" aria-hidden />
            Retry
          </Button>
        ) : null}
      </div>
    </li>
  );
}

export function JobList({ jobs }: { jobs: AdminJob[] }) {
  return (
    <ul className="card lk-card lk-card--flush lk-admin-jobs">
      {jobs.map((j) => (
        <JobRow key={j.id} job={j} />
      ))}
    </ul>
  );
}

export function RetryAllButton({ count }: { count: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="primary" onPress={() => setOpen(true)}>
        <ArrowRotateRight className="lk-icon" aria-hidden />
        Retry all failed
      </Button>
      <ConfirmDialog
        isOpen={open}
        onOpenChange={setOpen}
        title={`Retry ${count} failed ${count === 1 ? "job" : "jobs"}?`}
        description="They go back to Pending with fresh attempts and run as soon as the worker picks them up. Jobs that fail for a lasting reason will fail again."
        confirmLabel="Retry all"
        pendingLabel="Queuing…"
        icon={<ArrowRotateRight />}
        onConfirm={async () => {
          const r = await retryFailedJobsAction();
          if (!r.ok) {
            notify({ title: r.error, tone: "danger" });
            return false;
          }
          notify({ title: `${r.data.retried} ${r.data.retried === 1 ? "job" : "jobs"} queued again`, tone: "success" });
        }}
      />
    </>
  );
}
