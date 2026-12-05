"use client";

import { Check, Envelope, Sparkles } from "@gravity-ui/icons";
import { Button, Modal } from "@heroui/react";
import { createContext, use, useMemo, useState, type ReactNode } from "react";
import { copyText } from "@/components/ui/copy-button";
import { notify } from "@/components/ui/notify";
import { CONTACT_EMAIL } from "@/components/ui/pro";

interface UpgradeApi {
  /** Opens the ONE upgrade dialog. `feature` names what was locked, e.g. "AI drafts", "Post all", "Automations". */
  open: (feature: string) => void;
}

const UpgradeContext = createContext<UpgradeApi | null>(null);

export function useUpgrade(): UpgradeApi {
  const api = use(UpgradeContext);
  if (!api) throw new Error("useUpgrade() needs <UpgradeProvider> (app/dashboard/layout.tsx)");
  return api;
}

export interface UpgradeConfig {
  /** Where "Contact us to upgrade" goes (Admin › Settings); null copies CONTACT_EMAIL. */
  upgradeUrl: string | null;
  /** The dialog's list (`proFeatures(<live Pro entitlements>)`). */
  proFeatures: string[];
}

export function UpgradeProvider({ upgradeUrl, proFeatures, children }: UpgradeConfig & { children: ReactNode }) {
  const [feature, setFeature] = useState<string | null>(null);
  const [isOpen, setOpen] = useState(false);
  const api = useMemo<UpgradeApi>(
    () => ({
      open: (f) => {
        setFeature(f);
        setOpen(true);
      },
    }),
    [],
  );
  // "AI drafts are part of Pro" / "Post all is part of Pro"
  const verb = feature && /s$/.test(feature) && feature !== "Post all" ? "are" : "is";

  return (
    <UpgradeContext value={api}>
      {children}
      <Modal.Backdrop isOpen={isOpen} onOpenChange={setOpen} variant="blur">
        <Modal.Container size="sm" placement="center">
          <Modal.Dialog>
            <Modal.CloseTrigger aria-label="Close" />
            <Modal.Header>
              <div className="lk-modal-icon lk-modal-icon--accent">
                <Sparkles aria-hidden />
              </div>
              <Modal.Heading>Upgrade to Pro</Modal.Heading>
              <p className="lk-modal-desc">
                {feature} {verb} part of Pro. Here&apos;s everything Pro adds:
              </p>
            </Modal.Header>
            <Modal.Body>
              <ul className="lk-checklist">
                {proFeatures.map((t) => (
                  <li key={t}>
                    <Check aria-hidden />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
              <p className="lk-small lk-muted" style={{ margin: "16px 0 0" }}>
                Online checkout isn&apos;t available yet. Send us a note and we&apos;ll switch your account to Pro.
              </p>
            </Modal.Body>
            <Modal.Footer>
              <Button slot="close" variant="tertiary">
                Not now
              </Button>
              <Button
                variant="primary"
                onPress={async () => {
                  if (upgradeUrl) {
                    // https opens in a new tab; mailto: / tel: hand off to an app from this one.
                    if (/^https?:/i.test(upgradeUrl)) window.open(upgradeUrl, "_blank", "noopener,noreferrer");
                    else window.location.href = upgradeUrl;
                  } else {
                    await copyText(CONTACT_EMAIL);
                    notify({ title: "Email address copied", description: CONTACT_EMAIL, tone: "success", timeout: 2600 });
                  }
                  setOpen(false);
                }}
              >
                <Envelope aria-hidden />
                Contact us to upgrade
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </UpgradeContext>
  );
}
