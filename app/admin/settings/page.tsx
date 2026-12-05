import { CircleCheckFill, CircleXmarkFill } from "@gravity-ui/icons";
import type { Metadata } from "next";
import { Ago } from "@/components/admin/format";
import { SettingsForm } from "@/components/admin/settings-form";
import { serverConfigStatus } from "@/lib/data/admin";
import { requireAdmin } from "@/lib/data/session";
import { getAppSettings } from "@/lib/data/settings";

export const metadata: Metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  await requireAdmin();
  const settings = await getAppSettings();
  const config = serverConfigStatus();

  return (
    <div className="lk-admin-page lk-admin-settings">
      <header className="lk-admin-head">
        <div>
          <h1 className="lk-h1">Settings</h1>
          <p className="lk-sub">
            Apply to every account within a few seconds.{" "}
            {settings.updatedAt ? (
              <>
                Last saved <Ago iso={settings.updatedAt} />.
              </>
            ) : (
              "Using the defaults."
            )}
          </p>
        </div>
      </header>

      <SettingsForm initial={settings} envModel={config.openAiModel} aiConfigured={config.aiConfigured} />

      <section aria-labelledby="config-title">
        <div className="lk-admin-sechead">
          <h2 className="lk-h3" id="config-title">
            Server config
          </h2>
          <p className="lk-small lk-muted">Read-only. Set in the server environment (.env); changing it needs a restart.</p>
        </div>
        <div className="card lk-card lk-card--flush">
          {config.rows.map((r) => (
            <div key={r.label} className="lk-setrow lk-admin-config">
              <div className="lk-setrow__title">{r.label}</div>
              <div className="lk-admin-config__value" data-ok={r.ok === null ? undefined : String(r.ok)}>
                <span className="lk-ellipsis" title={r.value ?? undefined}>
                  {r.value}
                </span>
                {r.ok === null ? null : r.ok ? (
                  <CircleCheckFill className="lk-icon" aria-label="OK" />
                ) : (
                  <CircleXmarkFill className="lk-icon" aria-label="Missing" />
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
