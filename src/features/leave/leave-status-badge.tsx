"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { LeaveRequestStatus } from "@/types/api";
import { LEAVE_STATUS_BADGE, LEAVE_STATUS_KEYS } from "./leave-config";

export function LeaveStatusBadge({ status }: { status: LeaveRequestStatus }) {
  const t = useTranslations("leave");
  return <Badge variant={LEAVE_STATUS_BADGE[status]}>{t(LEAVE_STATUS_KEYS[status])}</Badge>;
}
