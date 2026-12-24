"use client";

import { BadgeCheck, Building2, Mail, ShieldCheck, UserRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { DocumentsAvatarCard } from "@/features/documents/documents-avatar-card";
import { useAuth } from "@/lib/auth/auth-context";
import { ROLE_LABEL_KEYS } from "@/lib/auth/permissions";
import { formatDateOnly } from "@/lib/utils/format";
import { SettingsLocaleCard } from "./settings-locale-card";
import { SettingsSessionsCard } from "./settings-sessions-card";

export function SettingsProfilePage() {
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { user, organization } = useAuth();

  if (!user) {
    return null;
  }

  const roleLabel = tCommon(ROLE_LABEL_KEYS[user.role]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("profile.eyebrow")}
        title={t("profile.title")}
        description={t("profile.description")}
      />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-5 p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"
              >
                <UserRound className="size-5" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-base font-semibold tracking-tight text-foreground">
                  {t("profile.account.title")}
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {t("profile.account.description")}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-lg border border-border bg-surface-secondary/30 p-3">
              <Avatar src={user.avatarUrl} name={user.name} size="md" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">
                  {user.name}
                </p>
                <p className="truncate text-xs text-muted-foreground">{user.email}</p>
              </div>
              <Badge
                variant={user.isActive ? "success" : "muted"}
                className="ml-auto shrink-0"
              >
                {user.isActive
                  ? t("profile.account.active")
                  : t("profile.account.inactive")}
              </Badge>
            </div>

            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {t("profile.account.nameLabel")}
                </dt>
                <dd className="mt-1 break-words text-sm font-medium text-foreground">
                  {user.name}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {t("profile.account.emailLabel")}
                </dt>
                <dd className="mt-1 flex flex-wrap items-center gap-2">
                  <span className="inline-flex min-w-0 items-center gap-1.5 break-all text-sm font-medium text-foreground">
                    <Mail className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    {user.email}
                  </span>
                  <Badge variant={user.emailVerified ? "success" : "warning"}>
                    {user.emailVerified ? (
                      <BadgeCheck aria-hidden="true" />
                    ) : (
                      <ShieldCheck aria-hidden="true" />
                    )}
                    {user.emailVerified
                      ? t("profile.account.emailVerified")
                      : t("profile.account.emailUnverified")}
                  </Badge>
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {t("profile.account.roleLabel")}
                </dt>
                <dd className="mt-1">
                  <Badge variant="default">{roleLabel}</Badge>
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {t("profile.account.organizationLabel")}
                </dt>
                <dd className="mt-1 flex min-w-0 items-center gap-1.5 text-sm font-medium text-foreground">
                  <Building2
                    className="size-3.5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span className="break-words">
                    {organization?.name ?? t("profile.account.noOrganization")}
                  </span>
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {t("profile.account.memberSinceLabel")}
                </dt>
                <dd className="mt-1 text-sm font-medium tabular-nums text-foreground">
                  {formatDateOnly(user.createdAt, locale)}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <DocumentsAvatarCard />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <SettingsLocaleCard />
        <SettingsSessionsCard />
      </div>
    </div>
  );
}
