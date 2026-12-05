"use client";

import { Toast } from "@heroui/react";
import { Suspense } from "react";
import { FlashToast } from "@/components/auth/flash-toast";
import { UpgradeProvider } from "@/components/ui/upgrade";

/** App-wide client context: toasts (bottom centre, as in the preview), the one upgrade dialog, flash toasts. */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <UpgradeProvider>
      {children}
      <Toast.Provider placement="bottom" width={420} />
      <Suspense fallback={null}>
        <FlashToast />
      </Suspense>
    </UpgradeProvider>
  );
}
