"use client";

import { Button } from "@heroui/react";
import { PlugConnection } from "@gravity-ui/icons";
import { useState } from "react";
import { LogoFacebook, LogoInstagram } from "@/components/icons/brand-icons";
import { ConfirmDialog, notify, useConnect } from "@/components/ui";
import { disconnectConnection } from "@/app/actions/connections";
import type { Connection } from "@/lib/data/types";

export function ConnectionsSection({ connections }: { connections: Connection[] }) {
  const connect = useConnect();
  const [target, setTarget] = useState<Connection | null>(null);
  const [open, setOpen] = useState(false);
  const label = (c: Connection) => (c.provider === "INSTAGRAM" ? `@${c.handle ?? c.name}` : c.name);

  /** Resolves false (dialog stays open) on failure; the dialog shows "Disconnecting…" meanwhile. */
  const disconnect = async () => {
    if (!target) return false;
    const r = await disconnectConnection(target.id);
    if (!r.ok) {
      notify({ title: r.error, tone: "danger" });
      return false;
    }
    notify({ title: `${target.provider === "INSTAGRAM" ? "Instagram" : "Facebook Page"} disconnected` });
  };

  return (
    <section id="connections" className="lk-settings__section" aria-labelledby="connections-title">
      <div className="lk-settings__sechead">
        <h2 className="lk-h3" id="connections-title">
          Connections
        </h2>
        <div className="lk-conn-add">
          <Button variant="tertiary" size="sm" onPress={() => connect.open("INSTAGRAM")}>
            <LogoInstagram aria-hidden />
            Connect Instagram
          </Button>
          <Button variant="tertiary" size="sm" onPress={() => connect.open("FACEBOOK")}>
            <LogoFacebook aria-hidden />
            Connect Facebook Page
          </Button>
        </div>
      </div>
      <div className="card lk-card lk-card--flush">
        {connections.length ? (
          connections.map((c) => {
            const ig = c.provider === "INSTAGRAM";
            const ok = c.status === "CONNECTED";
            return (
              <div key={c.id} className="lk-conn">
                <span className={`lk-conn__logo ${ig ? "lk-net-ig lk-conn__logo--ig" : "lk-net-fb lk-conn__logo--fb"}`}>
                  {ig ? <LogoInstagram aria-hidden /> : <LogoFacebook aria-hidden />}
                </span>
                <div style={{ minWidth: 0 }}>
                  <div className="lk-ellipsis lk-conn__name">{label(c)}</div>
                  <div className={ok ? "lk-conn__sub" : "lk-conn__sub lk-conn__sub--warn"}>
                    {ok ? (ig ? "Instagram" : "Facebook Page") : "Needs reconnecting"}
                  </div>
                </div>
                <div className="lk-conn__actions">
                  {!ok && (
                    <Button variant="primary" size="sm" onPress={() => connect.open(c.provider, { reconnect: true })}>
                      Reconnect
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Disconnect ${label(c)}`}
                    onPress={() => {
                      setTarget(c);
                      setOpen(true);
                    }}
                  >
                    Disconnect
                  </Button>
                </div>
              </div>
            );
          })
        ) : (
          <div className="lk-setrow">
            <div>
              <div className="lk-setrow__title">No connections yet</div>
              <div className="lk-setrow__desc">Connect Instagram for Comments and Automations, and Instagram or a Facebook Page for New post.</div>
            </div>
          </div>
        )}
      </div>
      <ConfirmDialog
        isOpen={open}
        onOpenChange={setOpen}
        title={target ? `Disconnect ${label(target)}?` : ""}
        description={
          target?.provider === "INSTAGRAM"
            ? "Comments stop syncing, Auto-reply and automations stop, and you can't post to this account. Your page and past replies stay."
            : "You can't post to this Page from Linkee any more. Past posts stay on Facebook."
        }
        confirmLabel="Disconnect"
        tone="danger"
        icon={<PlugConnection />}
        pendingLabel="Disconnecting…"
        onConfirm={disconnect}
      />
    </section>
  );
}
