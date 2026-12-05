"use client";

import { Alert, Button, Label, Switch } from "@heroui/react";
import { Plus } from "@gravity-ui/icons";
import { useOptimistic, useState, useTransition } from "react";
import { notify, useConnect } from "@/components/ui";
import { deleteAutomationAction, restoreAutomationAction, setAutomationOnAction } from "@/app/actions/automations";
import type { Automation } from "@/lib/data/types";
import type { IgState } from "@/components/automations/auto-reply-section";
import { AutomationEditor, type EditorMe } from "@/components/automations/automation-editor";

export interface PickablePost {
  id: string;
  caption: string;
  imageUrl: string | null;
}

export const shortText = (t: string, n = 34) => (t.length > n ? `${t.slice(0, n).trim()}…` : t);
const fmt = (n: number) => n.toLocaleString("en-US");

function postsLabel(a: Automation, posts: PickablePost[]) {
  if (a.posts === "ANY") return "Any post";
  if (a.posts.length !== 1) return `${a.posts.length} posts`;
  const p = posts.find((x) => x.id === (a.posts as string[])[0]);
  return p ? `“${shortText(p.caption, 28)}”` : "1 post";
}

export function CommentToDmSection({
  automations,
  posts,
  igState,
  me,
}: {
  automations: Automation[];
  posts: PickablePost[];
  igState: IgState;
  me: EditorMe;
}) {
  const connect = useConnect();
  const [editing, setEditing] = useState<Automation | "new" | null>(null);
  const [onMap, setOn] = useOptimistic(
    Object.fromEntries(automations.map((a) => [a.id, a.on])) as Record<string, boolean>,
    (state, [id, on]: [string, boolean]) => ({ ...state, [id]: on }),
  );
  const [, startTransition] = useTransition();

  const toggle = (a: Automation, on: boolean) =>
    startTransition(async () => {
      setOn([a.id, on]);
      const r = await setAutomationOnAction(a.id, on);
      if (!r.ok) return void notify({ title: r.error, tone: "danger" });
      notify({
        title: on ? `“${a.name}” is on` : `“${a.name}” is off`,
        description: on ? `New comments with ${a.keywords.join(", ")} get a DM.` : "Comments with its keywords wait for you in Comments.",
        timeout: 2600,
      });
    });

  const remove = (a: Automation) => {
    setEditing(null);
    startTransition(async () => {
      const r = await deleteAutomationAction(a.id);
      if (!r.ok) return void notify({ title: r.error, tone: "danger" });
      notify({
        title: `“${a.name}” deleted`,
        action: {
          label: "Undo",
          onPress: () =>
            startTransition(async () => {
              const u = await restoreAutomationAction(a.id);
              if (!u.ok) notify({ title: u.error, tone: "danger" });
            }),
        },
      });
    });
  };

  return (
    <section id="comment-to-dm" className="lk-settings__section" aria-labelledby="comment-to-dm-title">
      <div className="lk-settings__sechead">
        <h2 className="lk-h3" id="comment-to-dm-title">
          Comment to DM
        </h2>
        <Button variant="primary" size="sm" onPress={() => setEditing("new")}>
          <Plus aria-hidden />
          New automation
        </Button>
      </div>

      {igState === "NONE" && (
        <Alert status="accent" className="lk-auto__banner">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Connect Instagram to use automations</Alert.Title>
            <Alert.Description>Automations answer comments on your Instagram posts.</Alert.Description>
          </Alert.Content>
          <Button variant="primary" size="sm" onPress={() => connect.open("INSTAGRAM")}>
            Connect Instagram
          </Button>
        </Alert>
      )}
      {igState === "NEEDS_RECONNECT" && (
        <Alert status="warning" className="lk-auto__banner">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Instagram needs reconnecting</Alert.Title>
            <Alert.Description>Automations and Auto-reply are paused until you reconnect. Nothing is lost.</Alert.Description>
          </Alert.Content>
          <Button variant="primary" size="sm" onPress={() => connect.open("INSTAGRAM", { reconnect: true })}>
            Reconnect
          </Button>
        </Alert>
      )}

      {automations.length ? (
        <div className="card lk-card lk-card--flush">
          {automations.map((a) => (
            <div key={a.id} className="lk-autorow">
              <button type="button" className="lk-autorow__main" onClick={() => setEditing(a)} aria-label={`Edit ${a.name}`}>
                <span className="lk-autorow__name">{a.name}</span>
                <span className="lk-autorow__meta">
                  {a.keywords.map((k) => (
                    <span key={k} className="lk-kw">
                      {k}
                    </span>
                  ))}
                  <span>on {postsLabel(a, posts)}</span>
                </span>
                <span className="lk-autorow__stats">
                  <span className="lk-autorow__stat">
                    <b>{fmt(a.stats.dmsSent)}</b> DMs sent
                  </span>
                  <span className="lk-autorow__stat">
                    <b>{fmt(a.stats.clicks)}</b> Clicks
                  </span>
                </span>
              </button>
              <Switch isSelected={onMap[a.id] ?? a.on} onChange={(on) => toggle(a, on)}>
                <Switch.Content>
                  <Label className="lk-vh">{a.name}</Label>
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                </Switch.Content>
              </Switch>
            </div>
          ))}
        </div>
      ) : (
        <div className="card lk-card lk-auto__empty">
          <p className="lk-small lk-muted" style={{ margin: 0 }}>
            No automations yet. Create one, then ask people in your caption to comment the keyword.
          </p>
        </div>
      )}

      {editing !== null && (
        <AutomationEditor
          key={editing === "new" ? "new" : editing.id}
          existing={editing === "new" ? null : editing}
          others={automations.filter((a) => editing === "new" || a.id !== editing.id)}
          posts={posts}
          me={me}
          onClose={() => setEditing(null)}
          onDelete={remove}
        />
      )}
    </section>
  );
}
