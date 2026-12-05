"use client";

import { Avatar } from "@heroui/react";
import { colorFor, initials } from "@/components/ui/initials";

/** A person's photo, or their initials on a color picked from the name (preview `L.avatar`). Decorative. */
export function UserAvatar({ name, src, size = 32, className }: { name: string; src?: string | null; size?: number; className?: string }) {
  return (
    <Avatar
      aria-hidden="true"
      className={["lk-avatar", className].filter(Boolean).join(" ")}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
    >
      {src ? <Avatar.Image src={src} alt="" /> : null}
      <Avatar.Fallback style={{ background: colorFor(name), color: "#fff" }}>{initials(name)}</Avatar.Fallback>
    </Avatar>
  );
}
