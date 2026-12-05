"use client";

import { ArrowRightFromSquare, Lock, ShieldCheck } from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import { useOptimistic, useState, useTransition } from "react";
import { endSessionsAction, lockUserAction, setAdminAction, setPlanAction, unlockUserAction } from "@/app/actions/admin";
import { Segmented } from "@/components/automations/segmented";
import { Ago } from "@/components/admin/format";
import { ConfirmDialog, notify } from "@/components/ui";
import type { Plan, Result } from "@/lib/data/types";

type Confirm = "removeAdmin" | "signOut" | "lock" | null;

const PLAN_OPTIONS = [
  { id: "FREE", label: "Free" },
  { id: "PRO", label: "Pro" },
] as const;

const planName = (p: Plan) => (p === "PRO" ? "Pro" : "Free");

/** Everything an admin can do to one account, in one card. Plan and unlock are instant (with Undo); the rest confirm first. */
export function UserActions({
  userId,
  name,
  plan,
  isAdmin,
  locked,
  lockedAt,
  isSelf,
  activeSessions,
}: {
  userId: string;
  name: string;
  plan: Plan;
  isAdmin: boolean;
  locked: boolean;
  lockedAt: string | null;
  isSelf: boolean;
  activeSessions: number;
}) {
  const [shownPlan, setShownPlan] = useOptimistic(plan);
  const [busy, startTransition] = useTransition();
  const [confirm, setConfirm] = useState<Confirm>(null);

  /** Runs an action; on failure shows its error. Resolves false on failure (keeps a dialog open). */
  const run = async <T,>(action: () => Promise<Result<T>>, success: (data: T) => Parameters<typeof notify>[0]) => {
    const r = await action();
    if (!r.ok) {
      notify({ title: r.error, tone: "danger" });
      return false;
    }
    notify(success(r.data));
    return true;
  };

  /** `undoTo`: the plan the toast's Undo goes back to (none on the Undo itself). */
  const applyPlan = (next: Plan, undoTo?: Plan) =>
    startTransition(async () => {
      setShownPlan(next);
      await run(
        () => setPlanAction(userId, next),
        () => ({
          title: `${name} is on ${planName(next)} now`,
          tone: "success",
          action: undoTo ? { label: "Undo", onPress: () => applyPlan(undoTo) } : undefined,
        }),
      );
    });

  const grantAdmin = () =>
    startTransition(async () => {
      await run(
        () => setAdminAction(userId, true),
        () => ({
          title: `${name} is an admin now`,
          description: "They can open /admin.",
          tone: "success",
          action: { label: "Undo", onPress: () => startTransition(async () => void (await setAdminAction(userId, false))) },
        }),
      );
    });

  const unlock = () =>
    startTransition(async () => {
      await run(
        () => unlockUserAction(userId),
        () => ({ title: "Account unlocked", description: `${name} can log in again.`, tone: "success" }),
      );
    });

  return (
    <section className="card lk-card lk-card--flush lk-admin-actions" aria-label="Manage account">
      <div className="lk-setrow">
        <div>
          <div className="lk-setrow__title" id="plan-label">
            Plan
          </div>
          <div className="lk-setrow__desc">Changes right away. No billing is touched.</div>
        </div>
        <Segmented labelledBy="plan-label" size="sm" options={PLAN_OPTIONS} value={shownPlan} onChange={(p) => p !== shownPlan && applyPlan(p, shownPlan)} />
      </div>

      <div className="lk-setrow">
        <div>
          <div className="lk-setrow__title">Admin</div>
          <div className="lk-setrow__desc">
            {isSelf ? "This is you. Another admin can remove your role." : isAdmin ? "Can open /admin and change any account." : "No access to /admin."}
          </div>
        </div>
        {isAdmin ? (
          <Button size="sm" variant="secondary" isDisabled={isSelf || busy} onPress={() => setConfirm("removeAdmin")}>
            Remove admin
          </Button>
        ) : (
          <Button size="sm" variant="secondary" isDisabled={busy} onPress={grantAdmin}>
            <ShieldCheck className="lk-icon" aria-hidden />
            Make admin
          </Button>
        )}
      </div>

      <div className="lk-setrow">
        <div>
          <div className="lk-setrow__title">Sessions</div>
          <div className="lk-setrow__desc">
            {activeSessions ? `Logged in on ${activeSessions} ${activeSessions === 1 ? "device" : "devices"}.` : "Not logged in anywhere."}
          </div>
        </div>
        <Button size="sm" variant="secondary" isDisabled={isSelf || busy || !activeSessions} onPress={() => setConfirm("signOut")}>
          <ArrowRightFromSquare className="lk-icon" aria-hidden />
          Sign out everywhere
        </Button>
      </div>

      <div className="lk-setrow">
        <div>
          <div className="lk-setrow__title">Account</div>
          <div className="lk-setrow__desc">
            {locked ? (
              <span className="lk-admin-err">
                Locked <Ago iso={lockedAt} />. No sign-in, page hidden, automations stopped.
              </span>
            ) : isSelf ? (
              "You can't lock your own account."
            ) : (
              "Active."
            )}
          </div>
        </div>
        {locked ? (
          <Button size="sm" variant="secondary" isDisabled={busy} onPress={unlock}>
            Unlock
          </Button>
        ) : (
          <Button size="sm" variant="danger-soft" isDisabled={isSelf || busy} onPress={() => setConfirm("lock")}>
            <Lock className="lk-icon" aria-hidden />
            Lock account
          </Button>
        )}
      </div>

      <ConfirmDialog
        isOpen={confirm === "removeAdmin"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Remove ${name} as admin?`}
        description="They lose access to /admin right away. Their account stays as it is."
        confirmLabel="Remove admin"
        pendingLabel="Removing…"
        tone="warning"
        icon={<ShieldCheck />}
        onConfirm={() => run(() => setAdminAction(userId, false), () => ({ title: `${name} isn't an admin any more` }))}
      />
      <ConfirmDialog
        isOpen={confirm === "signOut"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Sign ${name} out everywhere?`}
        description="Every browser and phone they're logged in on is signed out. They can log in again."
        confirmLabel="Sign out everywhere"
        pendingLabel="Signing out…"
        tone="warning"
        icon={<ArrowRightFromSquare />}
        onConfirm={() =>
          run(
            () => endSessionsAction(userId),
            (d) => ({ title: `Signed out of ${d.ended} ${d.ended === 1 ? "session" : "sessions"}` }),
          )
        }
      />
      <ConfirmDialog
        isOpen={confirm === "lock"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Lock ${name}'s account?`}
        description="They're signed out everywhere and can't log in. Their page shows as not found and automations, Auto-reply and AI stop. Comments are still saved. You can unlock it anytime."
        confirmLabel="Lock account"
        pendingLabel="Locking…"
        tone="danger"
        icon={<Lock />}
        onConfirm={() => run(() => lockUserAction(userId), () => ({ title: "Account locked", description: `${name} is signed out everywhere.` }))}
      />
    </section>
  );
}
