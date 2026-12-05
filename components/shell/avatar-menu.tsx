"use client";

import { ArrowRightFromSquare, Gear, PersonPlus, Shield } from "@gravity-ui/icons";
import { Chip, Dropdown, Label, Separator } from "@heroui/react";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { logOutAction } from "@/app/actions/session";
import { UserAvatar } from "@/components/ui/user-avatar";
import type { Plan } from "@/lib/data/types";

export interface ShellUser {
  name: string;
  email: string;
  plan: Plan;
  avatarUrl: string | null;
  /** Shows the Admin item. */
  isAdmin: boolean;
}

/** Account menu: identity header · Referrals · Settings · Admin (admins only) · Log out (same on desktop and phones). */
export function AvatarMenu({ user }: { user: ShellUser }) {
  const router = useRouter();
  const pathname = usePathname();
  const [, startTransition] = useTransition();
  // On Referrals / Settings (reached from this menu) the avatar carries the "you are here" ring.
  const current = pathname.startsWith("/dashboard/referrals") || pathname.startsWith("/dashboard/settings");
  const name = user.name || "You";

  return (
    <Dropdown>
      <Dropdown.Trigger className="lk-avatar-btn" aria-label="Account menu" data-current={current || undefined}>
        <UserAvatar name={name} src={user.avatarUrl} size={32} />
      </Dropdown.Trigger>
      <Dropdown.Popover placement="bottom end" className="lk-account-menu">
        <div className="lk-account-menu__header">
          <UserAvatar name={name} src={user.avatarUrl} size={36} />
          <div className="lk-grow">
            <div className="lk-ellipsis lk-account-menu__name">{user.name}</div>
            <div className="lk-ellipsis lk-xs lk-muted">{user.email}</div>
          </div>
          <Chip size="sm" variant="soft" color={user.plan === "PRO" ? "accent" : "default"}>
            {user.plan === "PRO" ? "Pro" : "Free"}
          </Chip>
        </div>
        <Separator className="lk-account-menu__sep" />
        <Dropdown.Menu
          aria-label="Account"
          onAction={(key) => {
            if (key === "referrals") router.push("/dashboard/referrals");
            if (key === "settings") router.push("/dashboard/settings");
            if (key === "admin") router.push("/admin");
            if (key === "logout") startTransition(() => logOutAction());
          }}
        >
          <Dropdown.Item id="referrals" textValue="Referrals">
            <PersonPlus className="lk-icon lk-muted" aria-hidden />
            <Label>Referrals</Label>
          </Dropdown.Item>
          <Dropdown.Item id="settings" textValue="Settings">
            <Gear className="lk-icon lk-muted" aria-hidden />
            <Label>Settings</Label>
          </Dropdown.Item>
          {user.isAdmin ? (
            <Dropdown.Item id="admin" textValue="Admin">
              <Shield className="lk-icon lk-muted" aria-hidden />
              <Label>Admin</Label>
            </Dropdown.Item>
          ) : null}
          <Separator className="lk-account-menu__sep" />
          <Dropdown.Item id="logout" textValue="Log out">
            <ArrowRightFromSquare className="lk-icon lk-muted" aria-hidden />
            <Label>Log out</Label>
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}
