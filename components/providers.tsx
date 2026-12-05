"use client";

import { Toast } from "@heroui/react";
import { Suspense } from "react";
import { FlashToast } from "@/components/auth/flash-toast";

/** App-wide client context: toasts (bottom centre, as in the preview) and flash toasts. */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Toast.Provider placement="bottom" width={420} />
      <Suspense fallback={null}>
        <FlashToast />
      </Suspense>
    </>
  );
}
