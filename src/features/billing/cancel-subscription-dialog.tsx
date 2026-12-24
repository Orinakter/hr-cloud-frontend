"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface CancelSubscriptionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (immediate: boolean) => Promise<void>;
}

export function CancelSubscriptionDialog({
  open,
  onOpenChange,
  onConfirm,
}: CancelSubscriptionDialogProps) {
  const t = useTranslations("subscription");
  const [immediate, setImmediate] = useState(false);
  const [isPending, setIsPending] = useState(false);

  async function handleConfirm() {
    setIsPending(true);
    try {
      await onConfirm(immediate);
      onOpenChange(false);
    } catch {
      // The caller surfaces the API error through a toast and inline alert.
    } finally {
      setIsPending(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!isPending) {
          if (!next) {
            setImmediate(false);
          }
          onOpenChange(next);
        }
      }}
    >
      <DialogContent showCloseButton={!isPending}>
        <DialogHeader>
          <DialogTitle>{t("cancelDialog.title")}</DialogTitle>
          <DialogDescription>
            {immediate
              ? t("cancelDialog.descriptionImmediate")
              : t("cancelDialog.descriptionScheduled")}
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-lg border border-border bg-surface-secondary/40 p-3.5">
          <div className="flex items-start gap-3">
            <Checkbox
              id="cancel-subscription-immediate"
              checked={immediate}
              onCheckedChange={(checked) => setImmediate(checked === true)}
              disabled={isPending}
              className="mt-0.5"
            />
            <div className="min-w-0 space-y-1">
              <label
                htmlFor="cancel-subscription-immediate"
                className="block cursor-pointer text-sm font-medium text-foreground"
              >
                {t("cancelDialog.immediateLabel")}
              </label>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {t("cancelDialog.immediateHint")}
              </p>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            {t("cancelDialog.keep")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => void handleConfirm()}
            disabled={isPending}
            aria-busy={isPending || undefined}
          >
            {isPending ? (
              <>
                <Loader2 className="animate-spin" aria-hidden="true" />
                {t("cancelDialog.working")}
              </>
            ) : immediate ? (
              t("cancelDialog.confirmImmediate")
            ) : (
              t("cancelDialog.confirmScheduled")
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
