"use server";

import { revalidatePath } from "next/cache";
import { disconnect } from "@/lib/data/connections";
import { requireUser } from "@/lib/data/session";
import type { Provider, Result } from "@/lib/data/types";

/** Settings › Connections › Disconnect. (Connect / Reconnect are OAuth redirects: `/api/social/<provider>/connect`.) */
export async function disconnectConnection(connectionId: string): Promise<Result<{ provider: Provider }>> {
  const user = await requireUser();
  const r = await disconnect(user.id, connectionId);
  if (r.ok) revalidatePath("/dashboard", "layout");
  return r;
}
