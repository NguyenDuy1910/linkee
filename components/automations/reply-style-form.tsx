"use client";

import { Button, Label, ListBox, Select } from "@heroui/react";
import { useState, useTransition } from "react";
import { BoxField, notify } from "@/components/ui";
import { saveReplyStyleAction } from "@/app/actions/automations";
import { ABOUT_YOU_MAX, LANGUAGES, TONES } from "@/lib/data/automation-rules";
import type { ReplyStyle } from "@/lib/data/types";
import { TagChips } from "@/components/automations/tag-chips";
import { Segmented } from "@/components/automations/segmented";

const same = (a: ReplyStyle, b: ReplyStyle) => JSON.stringify(a) === JSON.stringify(b);

export function ReplyStyleForm({ style }: { style: ReplyStyle }) {
  const [saved, setSaved] = useState(style);
  const [draft, setDraft] = useState(style);
  const [skipText, setSkipText] = useState("");
  const [aboutError, setAboutError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const set = (patch: Partial<ReplyStyle>) => setDraft((d) => ({ ...d, ...patch }));

  const onSkipKey = (e: React.KeyboardEvent) => {
    const v = skipText.trim().toLowerCase();
    if ((e.key === "Enter" || e.key === ",") && v) {
      e.preventDefault();
      if (!draft.wordsToSkip.includes(v)) set({ wordsToSkip: [...draft.wordsToSkip, v] });
      setSkipText("");
    } else if (e.key === "Enter") e.preventDefault();
    else if (e.key === "Backspace" && !skipText && draft.wordsToSkip.length) set({ wordsToSkip: draft.wordsToSkip.slice(0, -1) });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (draft.aboutYou.length > ABOUT_YOU_MAX) return setAboutError(`Keep this under ${ABOUT_YOU_MAX} characters`);
    startTransition(async () => {
      const r = await saveReplyStyleAction(draft);
      if (!r.ok) {
        if (r.fieldErrors?.aboutYou) setAboutError(r.fieldErrors.aboutYou);
        else notify({ title: r.error, tone: "danger" });
        return;
      }
      setSaved(r.data);
      setDraft(r.data);
      notify({ title: "Reply style saved", description: "New AI drafts and Auto-replies use it.", tone: "success" });
    });
  };

  const tone = TONES.find((t) => t.id === draft.tone) ?? TONES[0];
  return (
    <section id="reply-style" className="lk-settings__section" aria-labelledby="reply-style-title">
      <div className="lk-settings__sechead">
        <h2 className="lk-h3" id="reply-style-title">
          Reply style
        </h2>
      </div>
      <p className="lk-auto__desc">Used by AI drafts and Auto-reply.</p>
      <form className="card lk-card lk-auto__form" onSubmit={submit} noValidate>
        <div className="lk-auto__field">
          <span className="lk-auto__label" id="tone-label">
            Tone
          </span>
          <Segmented labelledBy="tone-label" fullWidth options={TONES} value={draft.tone} onChange={(tone) => set({ tone })} />
          <p className="lk-auto__hint">{tone.description}</p>
        </div>
        <Select className="lk-boxselect" value={draft.language} onChange={(v) => typeof v === "string" && set({ language: v })} aria-label="Language">
          <Label>Language</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {LANGUAGES.map(([id, label]) => (
                <ListBox.Item key={id} id={id} textValue={label}>
                  {label}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>
        <BoxField
          name="ai-brand"
          label="About you"
          value={draft.aboutYou}
          onChange={(v) => {
            set({ aboutYou: v });
            setAboutError(null);
          }}
          multiline
          rows={4}
          maxLength={ABOUT_YOU_MAX}
          description="Facts your replies can use."
          placeholder="What you make, when drops happen, how shipping and bookings work…"
          error={aboutError}
        />
        <div className="lk-auto__field">
          <BoxField
            name="ai-skip"
            label="Words to skip"
            value={skipText}
            onChange={setSkipText}
            onKeyDown={onSkipKey}
            autoComplete="off"
            description="Auto-reply leaves comments with these words for you."
            placeholder={draft.wordsToSkip.length ? "Add another…" : "Type a word and press Enter"}
          />
          <TagChips items={draft.wordsToSkip} onRemove={(i) => set({ wordsToSkip: draft.wordsToSkip.filter((_, j) => j !== i) })} />
        </div>
        <div className="lk-row" style={{ justifyContent: "flex-end" }}>
          <Button type="submit" variant="primary" size="sm" isDisabled={same(draft, saved)} isPending={pending}>
            {pending ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
    </section>
  );
}
