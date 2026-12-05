"use client";

import { ArrowUpRightFromSquare, Check, Link as LinkIcon, PlugConnection } from "@gravity-ui/icons";
import { Button, Modal } from "@heroui/react";
import { usePathname } from "next/navigation";
import { createContext, use, useMemo, useState, type ReactNode } from "react";
import { LogoFacebook, LogoInstagram } from "@/components/icons/brand-icons";
import type { Plan, Provider } from "@/lib/data/types";

interface ConnectApi {
  /** Primer dialog (or the "Connection limit reached" dialog), then the provider's own screen via
   *  `/api/social/<provider>/connect?next=<current path>` (a full page navigation). */
  open: (provider: Provider, options?: { reconnect?: boolean }) => void;
}

const ConnectContext = createContext<ConnectApi | null>(null);

export function useConnect(): ConnectApi {
  const api = use(ConnectContext);
  if (!api) throw new Error("useConnect() needs <ConnectProvider> (app/dashboard/layout.tsx)");
  return api;
}

const PERMISSIONS: Record<Provider, string[]> = {
  INSTAGRAM: [
    "Read your profile name and photo",
    "Read and reply to comments on your posts",
    "Send DMs to people who comment",
    "Publish posts you create in Linkee",
  ],
  FACEBOOK: ["See the Pages you manage", "Publish posts you create in Linkee to those Pages"],
};

const NAME: Record<Provider, string> = { INSTAGRAM: "Instagram", FACEBOOK: "Facebook" };

type Dialog = { kind: "primer"; provider: Provider; reconnect: boolean } | { kind: "limit" };

export interface ConnectProviderProps {
  /** How many connections the user has now (every status counts toward the limit). */
  connectionCount: number;
  plan: Plan;
  /** Max connections on the user's plan. */
  limit: number;
  /** Max connections on Pro (the upgrade hint for Free). */
  proLimit: number;
  children: ReactNode;
}

export function ConnectProvider({ connectionCount, plan, limit, proLimit, children }: ConnectProviderProps) {
  const pathname = usePathname();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [isOpen, setOpen] = useState(false);

  const api = useMemo<ConnectApi>(
    () => ({
      open: (provider, { reconnect = false } = {}) => {
        setDialog(!reconnect && connectionCount >= limit ? { kind: "limit" } : { kind: "primer", provider, reconnect });
        setOpen(true);
      },
    }),
    [connectionCount, limit],
  );

  function proceed(provider: Provider) {
    const next = pathname + window.location.search;
    setOpen(false);
    // A route handler that redirects to Instagram/Facebook: needs a full page load, not a client navigation.
    window.location.assign(new URL(`/api/social/${provider.toLowerCase()}/connect?${new URLSearchParams({ next })}`, window.location.origin));
  }

  const planLabel = plan === "PRO" ? "Pro" : "Free";

  return (
    <ConnectContext value={api}>
      {children}
      <Modal.Backdrop isOpen={isOpen} onOpenChange={setOpen} variant="blur">
        <Modal.Container size="sm" placement="center">
          <Modal.Dialog>
            <Modal.CloseTrigger aria-label="Close" />
            {dialog?.kind === "limit" ? (
              <>
                <Modal.Header>
                  <div className="lk-modal-icon lk-modal-icon--warning">
                    <PlugConnection aria-hidden />
                  </div>
                  <Modal.Heading>Connection limit reached</Modal.Heading>
                  <p className="lk-modal-desc">
                    Your {planLabel} plan includes up to {limit} connections. Disconnect one
                    {plan === "PRO" ? "" : `, or upgrade to Pro for up to ${proLimit}`}.
                  </p>
                </Modal.Header>
                <Modal.Footer>
                  <Button slot="close" variant="primary">
                    OK
                  </Button>
                </Modal.Footer>
              </>
            ) : dialog?.kind === "primer" ? (
              <Primer provider={dialog.provider} reconnect={dialog.reconnect} onContinue={() => proceed(dialog.provider)} />
            ) : null}
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </ConnectContext>
  );
}

function Primer({ provider, reconnect, onContinue }: { provider: Provider; reconnect: boolean; onContinue: () => void }) {
  const ig = provider === "INSTAGRAM";
  const title = reconnect ? `Reconnect ${NAME[provider]}` : ig ? "Connect Instagram" : "Connect a Facebook Page";
  const Mark = ig ? LogoInstagram : LogoFacebook;
  return (
    <>
      <Modal.Header>
        <Modal.Heading>{title}</Modal.Heading>
        <p className="lk-modal-desc">
          {ig
            ? "You'll log in with Instagram or Facebook and pick the Instagram accounts Linkee can use. You can disconnect anytime."
            : "You'll log in with Facebook and pick the Pages Linkee can post to."}
        </p>
      </Modal.Header>
      <Modal.Body>
        <div className="lk-oauth" aria-hidden="true">
          <span className="lk-oauth__app lk-oauth__app--linkee">
            <LinkIcon width={20} height={20} />
          </span>
          <span className="lk-oauth__line" />
          <span className={`lk-oauth__app ${ig ? "lk-net-ig" : "lk-net-fb"}`}>
            <Mark width={24} height={24} />
          </span>
        </div>
        <div className="lk-small" style={{ fontWeight: 500 }}>
          Linkee will be able to:
        </div>
        <ul className="lk-checklist lk-small">
          {PERMISSIONS[provider].map((t) => (
            <li key={t}>
              <Check aria-hidden />
              <span>{t}</span>
            </li>
          ))}
        </ul>
        <p className="lk-xs lk-muted" style={{ margin: "14px 0 0" }}>
          {ig
            ? "Requires an Instagram professional account (Business or Creator)."
            : "Only Pages where you have permission to post can be connected."}
        </p>
      </Modal.Body>
      <Modal.Footer>
        <Button slot="close" variant="tertiary">
          Cancel
        </Button>
        <Button variant="primary" onPress={onContinue}>
          Continue to {NAME[provider]}
          <ArrowUpRightFromSquare aria-hidden />
        </Button>
      </Modal.Footer>
    </>
  );
}
