"use client";

import { useState } from "react";
import { Lock, ShieldAlert, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS, ROLE_LABEL_KEYS } from "@/lib/auth/permissions";
import type { Role } from "@/types/api";
import {
  getRolePermissionEntries,
  getRolePermissionGroups,
  ROLE_REFERENCE_ORDER,
} from "./settings-config";

function RolesAccessState() {
  const t = useTranslations("settings");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("roles.eyebrow")}
        title={t("roles.accessTitle")}
        description={t("roles.accessDescription")}
      />
      <Card>
        <EmptyState
          icon={ShieldAlert}
          title={t("roles.accessTitle")}
          description={t("roles.accessDescription")}
          action={
            <Button asChild variant="outline">
              <Link href="/dashboard">{t("roles.accessAction")}</Link>
            </Button>
          }
        />
      </Card>
    </div>
  );
}

function isRole(value: string): value is Role {
  return (ROLE_REFERENCE_ORDER as readonly string[]).includes(value);
}

export function SettingsRolesPage() {
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");
  const { user, can } = useAuth();
  const [activeRole, setActiveRole] = useState<Role>(() =>
    user?.role && isRole(user.role) ? user.role : "EMPLOYEE",
  );

  if (!can(PERMISSIONS.USER_READ) && !can(PERMISSIONS.USER_MANAGE)) {
    return <RolesAccessState />;
  }

  const activeEntries = getRolePermissionEntries(activeRole);
  const activeGroups = getRolePermissionGroups(activeRole);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("roles.eyebrow")}
        title={t("roles.title")}
        description={t("roles.description")}
      />

      <Alert tone="neutral">
        <Lock className="mt-0.5 shrink-0" aria-hidden="true" />
        <div className="min-w-0 space-y-1">
          <AlertTitle>{t("roles.readOnlyTitle")}</AlertTitle>
          <AlertDescription>{t("roles.readOnlyDescription")}</AlertDescription>
        </div>
      </Alert>

      <Tabs
        value={activeRole}
        onValueChange={(value) => {
          if (isRole(value)) {
            setActiveRole(value);
          }
        }}
      >
        <TabsList aria-label={t("roles.tabsLabel")}>
          {ROLE_REFERENCE_ORDER.map((role) => (
            <TabsTrigger key={role} value={role}>
              {tCommon(ROLE_LABEL_KEYS[role])}
            </TabsTrigger>
          ))}
        </TabsList>

        {ROLE_REFERENCE_ORDER.map((role) => {
          const entries = role === activeRole ? activeEntries : getRolePermissionEntries(role);
          const groups = role === activeRole ? activeGroups : getRolePermissionGroups(role);
          const isOwnRole = user?.role === role;
          return (
            <TabsContent key={role} value={role} className="space-y-5">
              <Card>
                <CardContent className="space-y-4 p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display text-lg font-semibold tracking-tight text-foreground">
                          {tCommon(ROLE_LABEL_KEYS[role])}
                        </h2>
                        {isOwnRole ? (
                          <Badge variant="info">{t("roles.yourRole")}</Badge>
                        ) : null}
                      </div>
                      <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                        {t(`roles.roleDescriptions.${role}`)}
                      </p>
                    </div>
                    <Badge variant="outline" className="shrink-0 tabular-nums">
                      <ShieldCheck aria-hidden="true" />
                      {t("roles.permissionCount", { count: entries.length })}
                    </Badge>
                  </div>
                </CardContent>
              </Card>

              {groups.length === 0 ? (
                <Card>
                  <EmptyState
                    compact
                    icon={ShieldCheck}
                    title={t("roles.noPermissions")}
                  />
                </Card>
              ) : (
                <div className="grid items-start gap-4 lg:grid-cols-2">
                  {groups.map((group) => (
                    <Card key={group.key}>
                      <CardContent className="space-y-3 p-4 sm:p-5">
                        <h3 className="font-display text-sm font-semibold tracking-tight text-foreground">
                          {t(`roles.groups.${group.key}`)}
                        </h3>
                        <ul className="flex flex-wrap gap-2">
                          {group.entries.map((entry) => (
                            <li key={entry.permission}>
                              <Badge variant="outline" className="font-medium">
                                {t("roles.permissionLabel", {
                                  resource: t(`roles.resources.${entry.resource}`),
                                  action: t(`roles.actions.${entry.action}`),
                                })}
                              </Badge>
                            </li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}
