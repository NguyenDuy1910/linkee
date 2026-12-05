import type { IgStatus } from "@/lib/data/admin";

const LABEL: Record<IgStatus, string> = { NONE: "Not connected", ACTIVE: "Connected", NEEDS_RECONNECT: "Needs Reconnect" };
/** Without a column header saying "Instagram" (phone cards). */
const SHORT: Record<IgStatus, string> = { NONE: "No Instagram", ACTIVE: "Instagram", NEEDS_RECONNECT: "Instagram: Reconnect" };
const TONE: Record<IgStatus, string> = { NONE: "none", ACTIVE: "ok", NEEDS_RECONNECT: "warn" };

/** Instagram connection status: colored dot + words. */
export function IgStatusDot({ status, short = false }: { status: IgStatus; short?: boolean }) {
  return (
    <span className="lk-admin-status" data-tone={TONE[status]} title={`Instagram: ${LABEL[status]}`}>
      <span className="lk-dot" aria-hidden />
      {short ? SHORT[status] : LABEL[status]}
    </span>
  );
}
