"use client";

import { Button } from "@heroui/react";
import { Lock, Sparkles, Thunderbolt } from "@gravity-ui/icons";
import { useUpgrade } from "@/components/ui";

/** Free: the same three sections, described and locked, with one way forward. */
export function LockedAutomations({ autoRepliesPerDay }: { autoRepliesPerDay: number }) {
  const upgrade = useUpgrade();
  const items = [
    ["comment-to-dm", "Comment to DM", "Someone comments a keyword like PRICE: Linkee replies to the comment and sends them a DM with your link."],
    ["auto-reply", "Auto-reply", `Linkee replies to simple comments for you, up to ${autoRepliesPerDay} a day.`],
    ["reply-style", "Reply style", "Your tone, language and facts about you, used by AI drafts and Auto-reply."],
  ] as const;
  return (
    <div className="card lk-card lk-card--flush lk-auto__locked">
      <div className="lk-auto__lockhead">
        <span className="lk-auto__lockicon">
          <Thunderbolt aria-hidden />
        </span>
        <div>
          <p className="lk-auto__locktitle">Answer comments while you&apos;re busy</p>
          <p className="lk-small lk-muted" style={{ margin: "4px 0 0" }}>
            Automations are part of Pro.
          </p>
        </div>
      </div>
      {items.map(([id, title, text]) => (
        <div key={id} id={id} className="lk-auto__lockrow lk-settings__section">
          <Lock aria-hidden />
          <div>
            <h2 className="lk-h3">{title}</h2>
            <p>{text}</p>
          </div>
        </div>
      ))}
      <div>
        <Button variant="primary" onPress={() => upgrade.open("Automations")}>
          <Sparkles aria-hidden />
          Upgrade to Pro
        </Button>
      </div>
    </div>
  );
}
