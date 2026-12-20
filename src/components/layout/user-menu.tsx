"use client";

import { useRef, useState } from "react";
import { ChevronDown, CreditCard, LogOut, Settings, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/auth/auth-context";
import { ROLE_LABEL_KEYS } from "@/lib/auth/permissions";

export function UserMenu() {
  const t = useTranslations("shell.account");
  const tc = useTranslations("common");
  const { user, isPlatformOwner, logout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const signingOutRef = useRef(false);

  if (!user) {
    return null;
  }

  const roleLabel = tc(ROLE_LABEL_KEYS[user.role]);

  async function handleSignOut() {
    if (signingOutRef.current) {
      return;
    }
    signingOutRef.current = true;
    setSigningOut(true);
    try {
      await logout();
    } catch {
      toast.error(t("signOutFailed"));
    } finally {
      signingOutRef.current = false;
      setSigningOut(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={t("menu")}
          className="h-10 gap-2 rounded-full px-1.5 pr-2 sm:pr-3"
        >
          <Avatar src={user.avatarUrl} name={user.name} size="sm" />
          <span className="hidden max-w-32 flex-col items-start leading-tight md:flex">
            <span className="w-full truncate text-left text-sm font-semibold text-foreground">
              {user.name}
            </span>
            <span className="w-full truncate text-left text-[11px] font-medium text-muted-foreground">
              {roleLabel}
            </span>
          </span>
          <ChevronDown className="hidden size-3.5 text-muted-foreground md:block" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="flex flex-col gap-0.5 py-2">
          <span className="text-[11px] font-medium text-muted-foreground">{t("signedInAs")}</span>
          <span className="truncate text-sm font-semibold text-foreground">{user.name}</span>
          <span className="truncate text-xs font-normal text-muted-foreground">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings/profile">
            <UserRound aria-hidden="true" />
            {t("profile")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/settings">
            <Settings aria-hidden="true" />
            {t("settings")}
          </Link>
        </DropdownMenuItem>
        {!isPlatformOwner ? (
          <DropdownMenuItem asChild>
            <Link href="/settings/subscription">
              <CreditCard aria-hidden="true" />
              {t("billing")}
            </Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          tone="danger"
          disabled={signingOut}
          onSelect={(event) => {
            event.preventDefault();
            void handleSignOut();
          }}
        >
          <LogOut aria-hidden="true" />
          {signingOut ? t("signingOut") : t("signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
