"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ROLE_LABEL_KEYS } from "@/lib/auth/permissions";
import { formatDateOnly } from "@/lib/utils/format";
import type { Employee } from "@/types/api";
import {
  EMPLOYMENT_STATUS_BADGE,
  EMPLOYMENT_STATUS_KEYS,
  EMPLOYMENT_TYPE_KEYS,
  GENDER_KEYS,
} from "./employee-config";

interface InfoItemProps {
  label: string;
  children: ReactNode;
  className?: string;
}

function InfoItem({ label, children, className }: InfoItemProps) {
  return (
    <div className={className}>
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium leading-relaxed text-foreground">
        {children}
      </dd>
    </div>
  );
}

interface EmployeeProfileProps {
  employee: Employee;
  className?: string;
}

/** Read-only profile and job summary shared by the employee detail and self-profile pages. */
export function EmployeeProfile({ employee, className }: EmployeeProfileProps) {
  const t = useTranslations("employees");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const empty = t("placeholders.notProvided");
  const notSet = t("placeholders.notSet");

  const managerName = employee.manager
    ? `${employee.manager.firstName} ${employee.manager.lastName} · ${employee.manager.employeeCode}`
    : notSet;
  const linkedAccount = employee.user
    ? `${employee.user.email} · ${tCommon(ROLE_LABEL_KEYS[employee.user.role])}`
    : notSet;

  return (
    <div className={className}>
      <div className="flex flex-col gap-6">
        <Card>
          <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
            <Avatar name={employee.fullName} size="lg" />
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-xl font-bold leading-tight tracking-tight text-foreground">
                {employee.fullName}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("fields.employeeCode")}:{" "}
                <span className="font-medium text-foreground">{employee.employeeCode}</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={EMPLOYMENT_STATUS_BADGE[employee.employmentStatus]}>
                {t(EMPLOYMENT_STATUS_KEYS[employee.employmentStatus])}
              </Badge>
              <Badge variant="outline">
                {t(EMPLOYMENT_TYPE_KEYS[employee.employmentType])}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{t("detail.sections.profile")}</CardTitle>
              <CardDescription>{t("detail.sections.profileDescription")}</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 sm:grid-cols-2">
                <InfoItem label={t("fields.email")}>
                  {employee.email || empty}
                </InfoItem>
                <InfoItem label={t("fields.phone")}>
                  {employee.phone || empty}
                </InfoItem>
                <InfoItem label={t("fields.dateOfBirth")}>
                  {employee.dateOfBirth
                    ? formatDateOnly(employee.dateOfBirth, locale)
                    : empty}
                </InfoItem>
                <InfoItem label={t("fields.gender")}>
                  {employee.gender ? t(GENDER_KEYS[employee.gender]) : empty}
                </InfoItem>
                <InfoItem label={t("fields.address")} className="sm:col-span-2">
                  <span className="whitespace-pre-line">{employee.address || empty}</span>
                </InfoItem>
                <InfoItem label={t("fields.city")}>{employee.city || empty}</InfoItem>
                <InfoItem label={t("fields.state")}>{employee.state || empty}</InfoItem>
                <InfoItem label={t("fields.country")}>{employee.country || empty}</InfoItem>
                <InfoItem label={t("fields.postalCode")}>{employee.postalCode || empty}</InfoItem>
                <InfoItem label={t("fields.emergencyContactName")} className="sm:col-span-2">
                  {employee.emergencyContactName || empty}
                </InfoItem>
                <InfoItem label={t("fields.emergencyContactPhone")} className="sm:col-span-2">
                  {employee.emergencyContactPhone || empty}
                </InfoItem>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("detail.sections.job")}</CardTitle>
              <CardDescription>{t("detail.sections.jobDescription")}</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 sm:grid-cols-2">
                <InfoItem label={t("fields.department")}>
                  {employee.department?.name ?? notSet}
                </InfoItem>
                <InfoItem label={t("fields.designation")}>
                  {employee.designation?.title ?? notSet}
                </InfoItem>
                <InfoItem label={t("fields.manager")}>{managerName}</InfoItem>
                <InfoItem label={t("fields.shift")}>
                  {employee.shift?.name ?? notSet}
                </InfoItem>
                <InfoItem label={t("fields.dateOfJoining")}>
                  {formatDateOnly(employee.dateOfJoining, locale)}
                </InfoItem>
                <InfoItem label={t("fields.dateOfLeaving")}>
                  {employee.dateOfLeaving
                    ? formatDateOnly(employee.dateOfLeaving, locale)
                    : t("detail.labels.notLeft")}
                </InfoItem>
                <InfoItem label={t("fields.linkedUser")} className="sm:col-span-2">
                  {linkedAccount}
                </InfoItem>
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
