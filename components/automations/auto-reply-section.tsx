"use client";

import { Label, Switch } from "@heroui/react";
import { Check, Thunderbolt } from "@gravity-ui/icons";
import { useOptimistic, useState, useTransition } from "react";
import { ConfirmDialog, notify } from "@/components/ui";
import { setAutoReplyAction } from "@/app/actions/automations";
import { WINS_NOTE } from "@/lib/data/automation-rules";
import type { AiUsageToday } from "@/lib/data/types";

export type IgState = "NONE" | "CONNECTED" | "NEEDS_RECONNECT";

function UsageMeter({ label, used, max }: { label: string; used: number; max: number }) {
  return (
    <div className="lk-meter">
      <div className="lk-meter__head">
        <span>{label}</span>
        <span className="lk-num lk-muted">
          {used} / {max}
        </span>
      </div>
      <div className="lk-meter__track" role="meter" aria-label={label} aria-valuenow={used} aria-valuemin={0} aria-valuemax={max}>
        <div className="lk-meter__fill" style={{ width: `${Math.min(100, (used / max) * 100)}%` }} />
      </div>
    </div>
  );
}

const LEAVES = [
  "Comments older than 24 hours, and replies inside threads",
  "Comments with links, 3 or more @mentions, or only emoji",
  "Comments with your words to skip",
  "Anything the AI isn't sure how to answer",
];

export function AutoReplySection({
  on,
  igState,
  usage,
  limits,
}: {
  on: boolean;
  igState: IgState;
  usage: AiUsageToday;
  limits: { aiDrafts: number; autoReplies: number };
}) {
  const [optimisticOn, setOptimisticOn] = useOptimistic(on);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const nearLimit = usage.aiDrafts >= limits.aiDrafts * 0.8 || usage.autoReplies >= limits.autoReplies * 0.8;

  const apply = (next: boolean) =>
    startTransition(async () => {
      setOptimisticOn(next);
      const r = await setAutoReplyAction(next);
      setConfirmOpen(false);
      if (!r.ok) return void notify({ title: r.error, tone: "danger" });
      notify(
        next
          ? { title: "Auto-reply is on", description: "Each one shows in Comments, labeled Auto-reply.", tone: "success" }
          : { title: "Auto-reply is off", description: "Nothing is posted unless you press Post." },
      );
    });

  const onToggle = (next: boolean) => {
    if (igState !== "CONNECTED") return notify({ title: igState === "NONE" ? "Connect Instagram first" : "Reconnect Instagram first" });
    if (next) setConfirmOpen(true);
    else apply(false);
  };

  return (
    <section id="auto-reply" className="lk-settings__section" aria-labelledby="auto-reply-title">
      <div className="lk-settings__sechead">
        <h2 className="lk-h3" id="auto-reply-title">
          Auto-reply
        </h2>
      </div>
      <div className="card lk-card lk-card--flush">
        <div className="lk-setrow">
          <div className="lk-setrow__desc">
            {optimisticOn ? "On. Linkee replies to simple comments in your Reply style." : "Off. Nothing is posted unless you press Post."}
          </div>
          <Switch
            isSelected={optimisticOn}
            onChange={onToggle}
            aria-disabled={igState !== "CONNECTED" || undefined}
            className={igState !== "CONNECTED" ? "opacity-50" : undefined}
          >
            <Switch.Content>
              <Label className="lk-vh">Auto-reply</Label>
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
            </Switch.Content>
          </Switch>
        </div>
        {/* Daily limits only matter near the limit, so the meters show up only then. */}
        {nearLimit ? (
          <div className="lk-setrow" style={{ display: "block" }}>
            <div className="lk-usage">
              <UsageMeter label="AI drafts today" used={usage.aiDrafts} max={limits.aiDrafts} />
              <UsageMeter label="Auto-replies today" used={usage.autoReplies} max={limits.autoReplies} />
            </div>
          </div>
        ) : null}
      </div>
      <ConfirmDialog
        isOpen={confirmOpen}
        onOpenChange={(open) => !pending && setConfirmOpen(open)}
        title="Turn on Auto-reply?"
        icon={<Thunderbolt />}
        tone="accent"
        confirmLabel="Turn on"
        isPending={pending}
        onConfirm={() => apply(true)}
        description={
          <>
            <p style={{ margin: 0 }}>Linkee will reply to new comments for you, in your Reply style, using what you wrote in About you.</p>
            <div className="lk-small" style={{ fontWeight: 500, marginTop: 12 }}>
              It always leaves these for you:
            </div>
            <ul className="lk-checklist lk-small">
              {LEAVES.map((t) => (
                <li key={t}>
                  <Check aria-hidden />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
            <p className="lk-small lk-muted" style={{ margin: "14px 0 0" }}>
              Up to {limits.autoReplies} replies a day. {WINS_NOTE} Every Auto-reply is labeled in Comments, and you can turn this off anytime.
            </p>
          </>
        }
      />
    </section>
  );
}
