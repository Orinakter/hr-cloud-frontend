"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import { updateGoalProgress } from "@/lib/api/performance";
import type { Goal } from "@/types/api";
import { GOAL_PROGRESS_MAX, GOAL_PROGRESS_MIN } from "./performance-config";
import { resolvePerformanceError } from "./performance-errors";
import {
  createGoalProgressSchema,
  type GoalProgressFormValues,
} from "./goal-schemas";
import {
  formatGoalProgress,
  getGoalInvalidationKeys,
  goalToProgressFormValues,
} from "./goal-utils";

interface GoalProgressFormProps {
  goal: Goal;
  onOpenChange: (open: boolean) => void;
  onUpdated?: (goal: Goal) => void;
}

function GoalProgressForm({ goal, onOpenChange, onUpdated }: GoalProgressFormProps) {
  const t = useTranslations("performance");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [saveError, setSaveError] = useState<string | null>(null);

  const defaultValues = useMemo(() => goalToProgressFormValues(goal), [goal]);
  const schema = useMemo(() => createGoalProgressSchema(t), [t]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<GoalProgressFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues,
  });

  const mutation = useMutation({
    mutationFn: (values: GoalProgressFormValues) =>
      updateGoalProgress(goal.id, { progress: Number(values.progress.trim()) }),
    onSuccess: async (saved) => {
      setSaveError(null);
      const keys = getGoalInvalidationKeys({ goalId: saved.id });
      await Promise.all(
        keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      toast.success(t("goalProgress.updated"));
      onUpdated?.(saved);
      onOpenChange(false);
    },
    onError: (error) => {
      setSaveError(resolvePerformanceError(error, t));
    },
  });

  const isPending = mutation.isPending || isSubmitting;
  const onSubmit = handleSubmit((values) => {
    setSaveError(null);
    mutation.mutate(values);
  });
  const progressError = errors.progress?.message;
  const progressHint = t("goalProgress.progressHint");

  return (
    <>
      <SheetHeader>
        <SheetTitle>{t("goalProgress.title")}</SheetTitle>
        <SheetDescription>
          {t("goalProgress.description", { title: goal.title })}
        </SheetDescription>
      </SheetHeader>
      <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
        <SheetBody className="min-h-0 space-y-5 overflow-y-auto">
          {saveError ? (
            <Alert tone="danger">
              <AlertTitle>{t("goalProgress.errorTitle")}</AlertTitle>
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          ) : null}
          <p className="text-sm text-muted-foreground">
            {t("goalProgress.currentProgress", {
              progress: formatGoalProgress(goal.progress, locale, t),
            })}
          </p>
          <FormField
            htmlFor="goal-progress-update"
            label={t("goalProgress.progressLabel")}
            required
            error={progressError}
            hint={progressHint}
          >
            <Input
              id="goal-progress-update"
              type="number"
              inputMode="numeric"
              min={GOAL_PROGRESS_MIN}
              max={GOAL_PROGRESS_MAX}
              step={1}
              disabled={isPending}
              aria-invalid={progressError ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "goal-progress-update",
                progressError,
                progressHint,
              )}
              {...register("progress")}
            />
          </FormField>
        </SheetBody>
        <SheetFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            {tCommon("cancel")}
          </Button>
          <Button type="submit" disabled={isPending} aria-busy={isPending || undefined}>
            {isPending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Save aria-hidden="true" />
            )}
            {isPending ? t("goalProgress.saving") : t("goalProgress.submit")}
          </Button>
        </SheetFooter>
      </form>
    </>
  );
}

interface GoalProgressSheetProps {
  goal: Goal | null;
  onOpenChange: (open: boolean) => void;
  onUpdated?: (goal: Goal) => void;
}

export function GoalProgressSheet({
  goal,
  onOpenChange,
  onUpdated,
}: GoalProgressSheetProps) {
  return (
    <Sheet open={goal !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-lg">
        {goal ? (
          <GoalProgressForm
            key={goal.id}
            goal={goal}
            onOpenChange={onOpenChange}
            onUpdated={onUpdated}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
