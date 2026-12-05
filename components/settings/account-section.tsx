"use client";

import { Label, Modal, Switch } from "@heroui/react";
import { ChevronRight, TriangleExclamation } from "@gravity-ui/icons";
import { useRef, useState, useTransition } from "react";
import { BoxField, ConfirmDialog, Row, RowList, SheetFooter, notify } from "@/components/ui";
import { changeUsername, checkUsernameAction, setPagePublic } from "@/app/actions/account";

const HINT = "Changing it breaks links you've already shared.";

export function AccountSection({ email, username, isPublic }: { email: string; username: string; isPublic: boolean }) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [target, setTarget] = useState(username);
  const [draft, setDraft] = useState(username);
  const [live, setLive] = useState(isPublic);
  const [, startPublic] = useTransition();

  const openSheet = (value = username) => {
    setDraft(value);
    setSheetOpen(true);
  };

  const togglePublic = (on: boolean) => {
    setLive(on);
    startPublic(async () => {
      const r = await setPagePublic(on);
      if (!r.ok) {
        setLive(!on);
        notify({ title: r.error, tone: "danger" });
        return;
      }
      notify(on ? { title: "Your page is public", description: `linkee.bio/${username} is visible again.` } : { title: "Your page is hidden", description: "Turn it back on anytime." });
    });
  };

  /** Resolves false (dialog stays open) on failure; the dialog shows its own pending state meanwhile. */
  const confirmChange = async () => {
    const r = await changeUsername(target);
    if (!r.ok) {
      notify({ title: r.error, tone: "danger" });
      return false;
    }
    notify({ title: "Username changed", description: `Your page is now at linkee.bio/${r.data.username}.`, tone: "success" });
  };

  return (
    <section id="account" className="lk-settings__section" aria-labelledby="account-title">
      <div className="lk-settings__sechead">
        <h2 className="lk-h3" id="account-title">
          Account
        </h2>
      </div>
      <div className="card lk-card lk-card--flush">
        <RowList>
          <Row label="Email">
            <span className="lk-ellipsis lk-settings__value">{email}</span>
          </Row>
          <Row label="Username">
            <button type="button" className="lk-rowbtn" onClick={() => openSheet()} aria-label={`Username: linkee.bio/${username}. Change`}>
              <span className="lk-ellipsis">
                <span className="lk-muted">linkee.bio/</span>
                {username}
              </span>
              <ChevronRight aria-hidden />
            </button>
          </Row>
          <Row label="Public page">
            <Switch isSelected={live} onChange={togglePublic}>
              <Switch.Content>
                <Label className="lk-vh">Public page</Label>
                <Switch.Control>
                  <Switch.Thumb />
                </Switch.Control>
              </Switch.Content>
            </Switch>
          </Row>
        </RowList>
      </div>
      {live ? null : <p className="lk-auto__note">Hidden. Visitors see “This page isn&apos;t available”. Your links and Analytics are kept.</p>}

      <UsernameSheet
        isOpen={sheetOpen}
        onOpenChange={setSheetOpen}
        current={username}
        value={draft}
        onChange={setDraft}
        onSave={(v) => {
          setSheetOpen(false);
          setTarget(v);
          setConfirmOpen(true);
        }}
      />
      <ConfirmDialog
        isOpen={confirmOpen}
        onOpenChange={setConfirmOpen}
        onCancel={() => openSheet(target)}
        title="Change your username?"
        description={`linkee.bio/${username} stops working right away, and your page moves to linkee.bio/${target}. Update the link in your bios after this.`}
        confirmLabel="Change username"
        pendingLabel="Saving…"
        tone="warning"
        icon={<TriangleExclamation />}
        onConfirm={confirmChange}
      />
    </section>
  );
}

type Check = { available: boolean; message: string | null } | null;

function UsernameSheet({
  isOpen,
  onOpenChange,
  current,
  value,
  onChange,
  onSave,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  current: string;
  value: string;
  onChange: (v: string) => void;
  onSave: (v: string) => void;
}) {
  const [check, setCheck] = useState<Check>(null);
  const [checking, setChecking] = useState(false);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const seq = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const change = (raw: string) => {
    const v = raw.toLowerCase().replace(/\s/g, "");
    onChange(v);
    const n = ++seq.current;
    clearTimeout(timer.current);
    if (v === current) {
      setCheck(null);
      setChecking(false);
      return;
    }
    setChecking(true);
    timer.current = setTimeout(async () => {
      const r = await checkUsernameAction(v);
      if (n !== seq.current) return;
      setCheck({ available: r.available, message: r.message });
      setChecking(false);
    }, 250);
  };

  const error = value !== current && check && !check.available ? (check.message ?? "This username isn't available") : null;
  const description =
    value !== current && check?.available ? (
      <>
        <span className="lk-settings__ok">{check.message ?? `linkee.bio/${value} is available`}</span> · {HINT}
      </>
    ) : (
      HINT
    );

  return (
    <Modal.Backdrop className="lk-sheet-backdrop" isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container size="sm">
        <Modal.Dialog className="lk-sheet lk-sheet--solo" aria-label="Change username">
          <form
            className="lk-sheet__form"
            onSubmit={(e) => {
              e.preventDefault();
              if (value === current) return onOpenChange(false);
              if (checking || error || !check?.available) return inputRef.current?.focus();
              onSave(value);
            }}
          >
            <Modal.Header>
              <Modal.Heading>Change username</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <BoxField
                name="acc-slug"
                label="Username"
                prefix="linkee.bio/"
                value={value}
                onChange={change}
                maxLength={30}
                autoComplete="off"
                autoFocus
                inputRef={inputRef}
                error={error}
                description={error ? undefined : description}
              />
            </Modal.Body>
            <SheetFooter onCancel={() => onOpenChange(false)} isDisabled={checking && value !== current} />
          </form>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
