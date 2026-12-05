"use client";

import { Button } from "@heroui/react";
import { CONTACT_EMAIL, copyText, notify, useUpgrade } from "@/components/ui";
import type { Plan } from "@/lib/data/types";

export function PlanSection({ plan }: { plan: Plan }) {
  const upgrade = useUpgrade();
  const pro = plan === "PRO";
  return (
    <section id="plan" className="lk-settings__section" aria-labelledby="plan-title">
      <div className="lk-settings__sechead">
        <h2 className="lk-h3" id="plan-title">
          Plan
        </h2>
      </div>
      <div className="card lk-card lk-card--flush">
        <div className="lk-setrow">
          <div>
            <div className="lk-setrow__title">{pro ? "Linkee Pro" : "Linkee Free"}</div>
            {pro ? null : <div className="lk-setrow__desc">Pro adds AI drafts, Automations and New post.</div>}
          </div>
          {pro ? (
            <Button
              variant="tertiary"
              size="sm"
              onPress={async () => {
                if (await copyText(CONTACT_EMAIL)) notify({ title: "Support email copied", description: CONTACT_EMAIL });
              }}
            >
              Contact support
            </Button>
          ) : (
            <Button variant="primary" size="sm" onPress={() => upgrade.open("AI drafts, Auto-reply and Automations")}>
              Upgrade to Pro
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
