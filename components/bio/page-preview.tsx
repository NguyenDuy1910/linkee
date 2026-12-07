"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Modal } from "@heroui/react";
import { BioPage } from "@/components/bio/bio-page";
import { PageCard } from "@/components/bio/page-card";
import { ShareButton } from "@/components/public/share-button";
import type { PageContent } from "@/lib/data/types";

/** Room the 812px-tall card leaves on desktop: container padding (2×24), the header (40), the gap (10), the rim (2×6). */
const CHROME = 110;

/**
 * Preview: the page as visitors will see it — drawn by the public page's renderer, unpublished changes
 * included. Phones: full screen. Desktop: the 375×812 card on a dimmed backdrop (scaled down only when the
 * window is shorter). Links and offers open their address in a new tab (no /go redirect, so nothing is
 * counted). The header says what the publish bar says; Publish itself stays in the publish bar.
 */
export function PagePreview({
  isOpen,
  onOpenChange,
  page,
  status,
  shareUrl,
  badgeHref,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  page: PageContent;
  /** The publish bar's state line ("Unpublished changes" / "Everything is live"). */
  status: ReactNode;
  /** The live address the Share button copies. */
  shareUrl: string;
  badgeHref: string;
}) {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    if (!isOpen) return;
    const fit = () => setScale(Math.max(0.5, Math.min(1, (window.innerHeight - CHROME) / 812)));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [isOpen]);

  return (
    <Modal.Backdrop className="lk-preview-backdrop" isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container className="lk-preview-container" placement="center">
        <Modal.Dialog className="lk-preview" aria-label="Preview">
          <div className="lk-preview__head">
            {status}
            <Modal.CloseTrigger className="lk-preview__close" aria-label="Close preview" />
          </div>
          <PageCard className="lk-preview__card" scale={scale}>
            <BioPage
              page={page}
              mode="public"
              share={<ShareButton url={shareUrl} />}
              badgeHref={badgeHref}
              linkHref={(link) => link.url}
              offerHref={(offer) => offer.url}
              newTab
            />
          </PageCard>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
