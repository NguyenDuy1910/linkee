"use client";

import { TriangleExclamation } from "@gravity-ui/icons";
import { Button, Label, Spinner, Switch } from "@heroui/react";
import { useState, useTransition, type ReactNode } from "react";
import { saveSettingsAction } from "@/app/actions/admin";
import { CONTACT_EMAIL, notify, Row, RowInput, RowList } from "@/components/ui";
import type { AppSettingsValues } from "@/lib/data/settings";

/** What the form edits: numbers as typed text, empty text = not set. */
interface Values {
  freeMaxConnections: string;
  proMaxConnections: string;
  proAiDraftsPerDay: string;
  proAutoRepliesPerDay: string;
  upgradeUrl: string;
  aiEnabled: boolean;
  aiModel: string;
  signupsOpen: boolean;
}
type Key = keyof Values;

const toValues = (s: AppSettingsValues): Values => ({
  freeMaxConnections: String(s.freeMaxConnections),
  proMaxConnections: String(s.proMaxConnections),
  proAiDraftsPerDay: String(s.proAiDraftsPerDay),
  proAutoRepliesPerDay: String(s.proAutoRepliesPerDay),
  upgradeUrl: s.upgradeUrl ?? "",
  aiEnabled: s.aiEnabled,
  aiModel: s.aiModel ?? "",
  signupsOpen: s.signupsOpen,
});

const KEYS: Key[] = [
  "freeMaxConnections",
  "proMaxConnections",
  "proAiDraftsPerDay",
  "proAutoRepliesPerDay",
  "upgradeUrl",
  "aiEnabled",
  "aiModel",
  "signupsOpen",
];

function Section({ id, title, desc, children }: { id: string; title: string; desc?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-title`}>
      <div className="lk-admin-sechead">
        <h2 className="lk-h3" id={`${id}-title`}>
          {title}
        </h2>
        {desc ? <p className="lk-small lk-muted">{desc}</p> : null}
      </div>
      <div className="card lk-card lk-card--flush">{children}</div>
    </section>
  );
}

function SwitchRow({ title, desc, isSelected, onChange }: { title: string; desc: ReactNode; isSelected: boolean; onChange: (on: boolean) => void }) {
  return (
    <div className="lk-setrow">
      <div>
        <div className="lk-setrow__title">{title}</div>
        <div className="lk-setrow__desc">{desc}</div>
      </div>
      <Switch isSelected={isSelected} onChange={onChange}>
        <Switch.Content>
          <Label className="lk-vh">{title}</Label>
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
        </Switch.Content>
      </Switch>
    </div>
  );
}

/** Admin › Settings: plans, upgrade link, AI, sign-ups. One Save bar shows only while something changed. */
export function SettingsForm({ initial, envModel, aiConfigured }: { initial: AppSettingsValues; envModel: string; aiConfigured: boolean }) {
  const [saved, setSaved] = useState(() => toValues(initial));
  const [values, setValues] = useState(saved);
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({});
  const [pending, startTransition] = useTransition();
  const dirty = KEYS.some((k) => values[k] !== saved[k]);

  const set = <K extends Key>(key: K, value: Values[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  /** `count`: digits only (limits are whole numbers). */
  const text = (key: Exclude<Key, "aiEnabled" | "signupsOpen">, opts: { placeholder?: string; type?: "text" | "url"; count?: boolean } = {}) => (
    <RowInput
      id={`set-${key}`}
      name={key}
      value={values[key]}
      onChange={(v) => set(key, opts.count ? v.replace(/\D/g, "").slice(0, 5) : v)}
      invalid={Boolean(errors[key])}
      placeholder={opts.placeholder}
      type={opts.type}
      autoComplete="off"
    />
  );

  const save = () =>
    startTransition(async () => {
      const r = await saveSettingsAction(values);
      if (!r.ok) {
        const fieldErrors = (r.fieldErrors ?? {}) as Partial<Record<Key, string>>;
        setErrors(fieldErrors);
        const firstBad = KEYS.find((k) => fieldErrors[k]);
        if (firstBad) document.getElementById(`set-${firstBad}`)?.focus();
        else notify({ title: r.error, tone: "danger" });
        return;
      }
      const next = toValues(r.data);
      setSaved(next);
      setValues(next);
      setErrors({});
      notify({ title: "Settings saved", description: "Every account uses them within a few seconds.", tone: "success" });
    });

  return (
    <form
      className="lk-admin-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (dirty && !pending) save();
      }}
    >
      <Section id="plans" title="Plans" desc="Limits per account. AI limits reset at 00:00 UTC. Free has no AI features.">
        <h3 className="lk-admin-plan">Free</h3>
        <RowList className="lk-admin-rows">
          <Row label="Connections" htmlFor="set-freeMaxConnections" error={errors.freeMaxConnections}>
            {text("freeMaxConnections", { count: true })}
          </Row>
        </RowList>
        <h3 className="lk-admin-plan">Pro</h3>
        <RowList className="lk-admin-rows">
          <Row label="Connections" htmlFor="set-proMaxConnections" error={errors.proMaxConnections}>
            {text("proMaxConnections", { count: true })}
          </Row>
          <Row label="AI drafts a day" htmlFor="set-proAiDraftsPerDay" error={errors.proAiDraftsPerDay}>
            {text("proAiDraftsPerDay", { count: true })}
          </Row>
          <Row label="Auto-replies a day" htmlFor="set-proAutoRepliesPerDay" error={errors.proAutoRepliesPerDay}>
            {text("proAutoRepliesPerDay", { count: true })}
          </Row>
        </RowList>
      </Section>

      <Section id="upgrade" title="Upgrade" desc={`Where “Contact us to upgrade” goes. Empty: the button copies ${CONTACT_EMAIL}.`}>
        <RowList className="lk-admin-rows">
          <Row label="Contact link" htmlFor="set-upgradeUrl" error={errors.upgradeUrl}>
            {text("upgradeUrl", { placeholder: "https://… or mailto:…", type: "url" })}
          </Row>
        </RowList>
      </Section>

      <Section id="ai" title="AI" desc={`AI drafts, Auto-reply and AI categories (OpenAI). Empty model = server default, ${envModel}.`}>
        <SwitchRow
          title="AI features"
          desc={
            aiConfigured ? (
              "Off works like AI isn't set up: no AI drafts, no Auto-reply, rules still sort comments."
            ) : (
              <span className="lk-warn-text">
                <TriangleExclamation className="lk-icon lk-icon--xs" aria-hidden /> OPENAI_API_KEY isn&apos;t set on the server, so AI stays off either way.
              </span>
            )
          }
          isSelected={values.aiEnabled}
          onChange={(on) => set("aiEnabled", on)}
        />
        <RowList className="lk-admin-rows lk-admin-rows--top">
          <Row label="Model" htmlFor="set-aiModel" error={errors.aiModel}>
            {text("aiModel", { placeholder: envModel })}
          </Row>
        </RowList>
      </Section>

      <Section id="signups" title="Sign-ups">
        <SwitchRow
          title="New sign-ups open"
          desc={
            values.signupsOpen
              ? "Anyone can create an account with email, Google or Instagram."
              : "New accounts are paused. Existing accounts can still log in."
          }
          isSelected={values.signupsOpen}
          onChange={(on) => set("signupsOpen", on)}
        />
      </Section>

      {dirty ? (
        <div className="lk-admin-savebar" role="region" aria-label="Unsaved changes">
          <span className="lk-small">Unsaved changes</span>
          <Button
            size="sm"
            variant="tertiary"
            isDisabled={pending}
            onPress={() => {
              setValues(saved);
              setErrors({});
            }}
          >
            Discard
          </Button>
          <Button size="sm" variant="primary" type="submit" isPending={pending}>
            {({ isPending }) => (
              <>
                {isPending ? <Spinner color="current" size="sm" /> : null}
                {isPending ? "Saving…" : "Save"}
              </>
            )}
          </Button>
        </div>
      ) : null}
    </form>
  );
}
