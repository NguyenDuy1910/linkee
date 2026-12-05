"use server";

import { redirect } from "next/navigation";
import { endSession } from "@/lib/data/session";
import { setFlash } from "@/lib/flash";

/** Avatar menu → Log out. */
export async function logOutAction(): Promise<void> {
  await endSession();
  await setFlash({ title: "You're logged out" });
  redirect("/");
}
