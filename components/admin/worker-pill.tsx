import { formatAgo, formatExact } from "@/components/admin/format";
import type { AdminOverview } from "@/lib/data/admin";

/** Background worker status: running (heartbeat within 90 s), stopped, or switched off in the env. */
export function WorkerPill({ worker }: { worker: AdminOverview["worker"] }) {
  const tone = worker.healthy ? "ok" : worker.enabled ? "danger" : "warn";
  const text = worker.healthy ? "Worker running" : worker.enabled ? "Worker not running" : "Worker off";
  const seen = worker.lastSeenAt ? `last seen ${formatAgo(worker.lastSeenAt)}` : "never seen";
  return (
    <span className="lk-admin-pill" data-tone={tone} title={worker.lastSeenAt ? `Last heartbeat ${formatExact(worker.lastSeenAt)}` : undefined}>
      <span className="lk-dot" aria-hidden />
      {text}
      {worker.healthy ? null : <span className="lk-admin-pill__sub">· {seen}</span>}
    </span>
  );
}
