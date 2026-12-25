"use client";

import {
  ArrowRight,
  Building2,
  CreditCard,
  Server,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS, ROLE_LABEL_KEYS } from "@/lib/auth/permissions";
import { cn } from "@/lib/utils/cn";
import type { LucideIcon } from "lucide-react";

interface HubCardDefinition {
  key: "profile" | "users" | "roles" | "organization" | "subscription" | "platform";
  href: string;
  icon: LucideIcon;
  tone: "primary" | "teal" | "navy" | "info" | "warning";
  readOnly?: boolean;
}

const CARD_ICON_CLASSES: Record<HubCardDefinition["tone"], string> = {
  primary: "bg-primary-soft text-primary",
  teal: "bg-brand-teal/12 text-brand-teal-ink dark:bg-brand-teal/20",
  navy: "bg-brand-navy text-white dark:bg-white/10 dark:text-white",
  info: "bg-info-subtle text-info-strong",
  warning: "bg-warning-subtle text-warning-strong",
};

export function SettingsHub() {
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");
  const { user, organization, can, isPlatformOwner } = useAuth();

  if (!user) {
    return null;
  }

  const canReadUsers = can(PERMISSIONS.USER_READ);
  const canManageUsers = can(PERMISSIONS.USER_MANAGE);
  const canAccessDirectory = canReadUsers || canManageUsers;
  const canReadOrganization = can(PERMISSIONS.ORG_READ);
  const canAccessSubscription =
    !isPlatformOwner &&
    (can(PERMISSIONS.SUBSCRIPTION_READ) ||
      can(PERMISSIONS.SUBSCRIPTION_MANAGE) ||
      can(PERMISSIONS.BILLING_MANAGE));
  const canAccessPlatform = isPlatformOwner && can(PERMISSIONS.PLATFORM_MANAGE);

  const cards: HubCardDefinition[] = [
    { key: "profile", href: "/settings/profile", icon: UserRound, tone: "primary" },
    ...(canAccessDirectory
      ? [
          {
            key: "users" as const,
            href: "/settings/users",
            icon: Users,
            tone: "teal" as const,
          },
          {
            key: "roles" as const,
            href: "/settings/roles",
            icon: ShieldCheck,
            tone: "navy" as const,
            readOnly: true,
          },
        ]
      : []),
    ...(canReadOrganization
      ? [
          {
            key: "organization" as const,
            href: "/organization",
            icon: Building2,
            tone: "info" as const,
          },
        ]
      : []),
    ...(canAccessSubscription
      ? [
          {
            key: "subscription" as const,
            href: "/settings/subscription",
            icon: CreditCard,
            tone: "warning" as const,
          },
        ]
      : []),
    ...(canAccessPlatform
      ? [
          {
            key: "platform" as const,
            href: "/platform",
            icon: Server,
            tone: "navy" as const,
          },
        ]
      : []),
  ];

  const roleLabel = tCommon(ROLE_LABEL_KEYS[user.role]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("hub.eyebrow")}
        title={t("hub.title")}
        description={t("hub.description")}
      />

      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar src={user.avatarUrl} name={user.name} size="lg" />
            <div className="min-w-0">
              <p className="truncate font-display text-base font-semibold text-foreground">
                {user.name}
              </p>
              <p className="truncate text-sm text-muted-foreground">{user.email}</p>
            </div>
          </div>
          <dl className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <div className="min-w-0">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                {t("hub.roleLabel")}
              </dt>
              <dd className="mt-1">
                <Badge variant="default">{roleLabel}</Badge>
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                {t("hub.workspaceLabel")}
              </dt>
              <dd className="mt-1 max-w-56 truncate text-sm font-medium text-foreground">
                {organization?.name ?? t("hub.noOrganization")}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          const title = t(`hub.cards.${card.key}.title`);
          return (
            <Link
              key={card.key}
              href={card.href}
              aria-label={t("hub.openCard", { title })}
              className="group rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <Card className="h-full transition-[border-color,box-shadow,transform] duration-200 group-hover:-translate-y-0.5 group-hover:border-border-strong group-hover:shadow-card-hover">
                <CardContent className="flex h-full flex-col gap-4 p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex size-10 shrink-0 items-center justify-center rounded-lg",
                        CARD_ICON_CLASSES[card.tone],
                      )}
                    >
                      <Icon className="size-5" />
                    </span>
                    {card.readOnly ? (
                      <Badge variant="muted">{t("hub.cards.roles.readOnly")}</Badge>
                    ) : null}
                  </div>
                  <div className="flex-1">
                    <h2 className="font-display text-base font-semibold tracking-tight text-foreground">
                      {title}
                    </h2>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      {t(`hub.cards.${card.key}.description`)}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                    {t("hub.openCard", { title })}
                    <ArrowRight
                      className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
