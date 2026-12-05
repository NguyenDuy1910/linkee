"use client";

import { ShareNodes } from "@/components/icons/share-nodes";
import { copyText, notify } from "@/components/ui";

/** The page's Share button: copies the page address. */
export function ShareButton({ url }: { url: string }) {
  return (
    <button
      type="button"
      className="lk-bio__share"
      aria-label="Share this page"
      onClick={async () => {
        await copyText(url);
        notify({ title: "Link copied", description: url, tone: "success", timeout: 2600 });
      }}
    >
      <ShareNodes className="lk-icon" />
    </button>
  );
}
