"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { cancelLeaveRequest } from "@/lib/api/leave";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { formatDateOnly, formatNumber } from "@/lib/utils/format";
import type { LeaveRequest } from "@/types/api";
import { resolveLeaveError } from "./leave-errors";
import { getLeaveMutationInvalidationKeys } from "./leave-utils";

interface LeaveCancelDialogProps {
  request: LeaveRequest | null;
  onOpenChange: (open: boolean) => void;
  onCancelled?: () => void;
}

export function LeaveCancelDialog({
  request,
  onOpenChange,
  onCancelled,
}: LeaveCancelDialogProps) {
  const t = useTranslations("leave");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const canApply = can(PERMISSIONS.LEAVE_APPLY);

  const mutation = useMutation({
    mutationFn: (target: LeaveRequest) => cancelLeaveRequest(target.id),
    onSuccess: async () => {
      await Promise.all(
        getLeaveMutationInvalidationKeys().map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
      toast.success(t("cancel.success"));
      onCancelled?.();
    },
  });

  async function handleConfirm() {
    if (!request) {
      return;
    }
    if (!canApply) {
      return;
    }
    try {
      await mutation.mutateAsync(request);
    } catch (error) {
      const message = resolveLeaveError(error, t, locale);
      toast.error(message);
      throw error;
    }
  }

  const name = request?.employee.fullName ?? "";
  const type = request?.leaveType.name ?? "";
  const start = request ? formatDateOnly(request.startDate, locale) : "";
  const end = request ? formatDateOnly(request.endDate, locale) : "";
  const days = request ? formatNumber(request.totalDays, locale) : "";

  return (
    <ConfirmDialog
      open={request !== null}
      onOpenChange={onOpenChange}
      title={t("cancel.title")}
      description={t("cancel.description", { name, type, start, end, days })}
      confirmLabel={t("cancel.confirm")}
      cancelLabel={tCommon("cancel")}
      workingLabel={t("cancel.working")}
      onConfirm={handleConfirm}
    />
  );
}
