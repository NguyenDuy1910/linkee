"use client";

import { ArrowRotateLeft } from "@gravity-ui/icons";
import { Button, Chip, Spinner, Tabs } from "@heroui/react";
import { useState, useTransition } from "react";
import { savePromptAction } from "@/app/actions/admin";
import { formatAgo, formatExact } from "@/components/admin/format";
import { BoxField, ConfirmDialog, notify } from "@/components/ui";
import { PROMPT_KINDS, PROMPT_MAX, PROMPT_PROVIDERS, type PromptProvider } from "@/lib/ai/prompt-defaults";
import type { PromptEntry } from "@/lib/data/prompts";

function PromptCard({ entry, label, hint }: { entry: PromptEntry; label: string; hint: string }) {
  const [value, setValue] = useState(entry.instructions);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pending, startTransition] = useTransition();
  const changed = value.trim() !== entry.instructions;
  const fieldId = `prompt-${entry.provider}-${entry.kind}`;

  const save = () =>
    startTransition(async () => {
      const r = await savePromptAction(entry.provider, entry.kind, value);
      if (!r.ok) {
        notify({ title: r.error, tone: "danger" });
        return;
      }
      const reset = !value.trim() || value.trim() === entry.defaultInstructions;
      notify({ title: reset ? `${label}: back to default` : `${label} prompt saved`, description: "AI uses it within a few seconds.", tone: "success" });
    });

  return (
    <section className="card lk-card lk-admin-prompt" aria-labelledby={`${fieldId}-title`}>
      <div className="lk-admin-prompt__head">
        <div className="lk-grow">
          <h2 className="lk-h3" id={`${fieldId}-title`}>
            {label}
          </h2>
          <p className="lk-small lk-muted">{hint}</p>
        </div>
        {entry.isDefault ? (
          <Chip size="sm" variant="soft">
            Default
          </Chip>
        ) : (
          <Chip size="sm" variant="soft" color="accent">
            <span title={entry.updatedAt ? formatExact(entry.updatedAt) : undefined} suppressHydrationWarning>
              Edited{entry.updatedAt ? ` · ${formatAgo(entry.updatedAt)}` : ""}
            </span>
          </Chip>
        )}
      </div>
      <BoxField
        name={fieldId}
        label="Instructions"
        value={value}
        onChange={setValue}
        multiline
        rows={7}
        maxLength={PROMPT_MAX}
        className="lk-admin-prompt__field"
      />
      {changed || !entry.isDefault ? (
        <div className="lk-admin-prompt__actions">
          {!entry.isDefault && !changed ? (
            <Button size="sm" variant="ghost" isDisabled={pending} onPress={() => setConfirmReset(true)}>
              <ArrowRotateLeft className="lk-icon" aria-hidden />
              Reset to default
            </Button>
          ) : null}
          {changed ? (
            <>
              <Button size="sm" variant="tertiary" isDisabled={pending} onPress={() => setValue(entry.instructions)}>
                Discard
              </Button>
              <Button size="sm" variant="primary" isPending={pending} isDisabled={value.trim().length > PROMPT_MAX} onPress={save}>
                {({ isPending }) => (
                  <>
                    {isPending ? <Spinner color="current" size="sm" /> : null}
                    {isPending ? "Saving…" : "Save"}
                  </>
                )}
              </Button>
            </>
          ) : null}
        </div>
      ) : null}
      <ConfirmDialog
        isOpen={confirmReset}
        onOpenChange={setConfirmReset}
        title={`Reset the ${label} prompt?`}
        description="Your edit is removed and the built-in instructions are used again, including future improvements to them."
        confirmLabel="Reset to default"
        pendingLabel="Resetting…"
        tone="warning"
        icon={<ArrowRotateLeft />}
        onConfirm={async () => {
          const r = await savePromptAction(entry.provider, entry.kind, "");
          if (!r.ok) {
            notify({ title: r.error, tone: "danger" });
            return false;
          }
          notify({ title: `${label}: back to default`, tone: "success" });
        }}
      />
    </section>
  );
}

/** Admin › Prompts: provider tabs, one card per AI call. */
export function PromptsView({ prompts }: { prompts: PromptEntry[] }) {
  const [provider, setProvider] = useState<PromptProvider>("INSTAGRAM");
  return (
    <Tabs selectedKey={provider} onSelectionChange={(k) => setProvider(String(k) as PromptProvider)} className="lk-admin-prompts__tabs">
      <Tabs.ListContainer className="lk-admin-tabs">
        <Tabs.List aria-label="Provider">
          {PROMPT_PROVIDERS.map((p) => (
            <Tabs.Tab key={p.id} id={p.id}>
              {p.label}
              {p.inUse ? null : <span className="lk-admin-tabs__count">Not in use</span>}
              <Tabs.Indicator />
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs.ListContainer>
      {PROMPT_PROVIDERS.map((p) => (
        <Tabs.Panel key={p.id} id={p.id} className="lk-admin-prompts__panel">
          {p.inUse ? null : <p className="lk-small lk-muted lk-admin-prompts__note">Used once {p.label} comments are connected.</p>}
          {PROMPT_KINDS.map((k) => {
            const entry = prompts.find((e) => e.provider === p.id && e.kind === k.id);
            // Remount after a save so the field shows what's stored now.
            return entry ? <PromptCard key={`${k.id}:${entry.updatedAt ?? "default"}`} entry={entry} label={k.label} hint={k.hint} /> : null;
          })}
        </Tabs.Panel>
      ))}
    </Tabs>
  );
}
