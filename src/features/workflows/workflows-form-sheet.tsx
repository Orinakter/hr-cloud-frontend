"use client";

import { useMemo, useState } from "react";
import {
  Controller,
  useFieldArray,
  useForm,
  useWatch,
  type FieldErrors,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import { createWorkflow, updateWorkflow } from "@/lib/api/workflows";
import type { Workflow } from "@/types/api";
import {
  WORKFLOW_NAME_MAX_LENGTH,
  WORKFLOW_NAME_MIN_LENGTH,
  WORKFLOW_ROLE_VALUES,
  WORKFLOW_STEP_NAME_MAX_LENGTH,
  WORKFLOW_STEPS_MAX,
} from "./workflows-config";
import { resolveWorkflowError } from "./workflows-errors";
import {
  createWorkflowSchema,
  type WorkflowFormValues,
} from "./workflows-schemas";
import {
  getWorkflowInvalidationKeys,
  getWorkflowRoleLabel,
  workflowFormValuesToCreateInput,
  workflowFormValuesToUpdateInput,
  workflowToFormValues,
} from "./workflows-utils";

function readErrorMessage(value: unknown): string | undefined {
  if (value && typeof value === "object" && "message" in value) {
    const message = value.message;
    return typeof message === "string" ? message : undefined;
  }
  return undefined;
}

function getStepFieldError(
  steps: unknown,
  index: number,
  field: "role" | "name",
): string | undefined {
  if (!Array.isArray(steps)) {
    return undefined;
  }
  const step: unknown = steps[index];
  if (!step || typeof step !== "object") {
    return undefined;
  }
  return readErrorMessage(Reflect.get(step, field));
}

interface WorkflowFormProps {
  workflow?: Workflow | null;
  onOpenChange: (open: boolean) => void;
  onSaved?: (workflow: Workflow) => void;
}

function WorkflowForm({ workflow, onOpenChange, onSaved }: WorkflowFormProps) {
  const t = useTranslations("workflows");
  const tCommon = useTranslations("common");
  const queryClient = useQueryClient();
  const [saveError, setSaveError] = useState<string | null>(null);

  const isEdit = Boolean(workflow);
  const schema = useMemo(() => createWorkflowSchema(t), [t]);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<WorkflowFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: workflowToFormValues(workflow),
  });

  const { fields, append, remove, move } = useFieldArray({
    control,
    name: "steps",
  });
  const selectedIsActive = useWatch({ control, name: "isActive" });

  const mutation = useMutation({
    mutationFn: (values: WorkflowFormValues) =>
      workflow
        ? updateWorkflow(workflow.id, workflowFormValuesToUpdateInput(values))
        : createWorkflow(workflowFormValuesToCreateInput(values)),
    onSuccess: async (saved) => {
      setSaveError(null);
      const keys = getWorkflowInvalidationKeys(saved.id);
      await Promise.all(
        keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      toast.success(isEdit ? t("form.updated") : t("form.created"));
      onSaved?.(saved);
      onOpenChange(false);
    },
    onError: (error) => {
      setSaveError(resolveWorkflowError(error, t));
    },
  });

  const isPending = mutation.isPending || isSubmitting;
  const onSubmit = handleSubmit((values) => {
    setSaveError(null);
    mutation.mutate(values);
  });

  const nameError = errors.name?.message;
  const stepsError = readErrorMessage(errors.steps);
  const formErrors: FieldErrors<WorkflowFormValues> = errors;
  const activeHint = t("form.isActiveHint");

  return (
    <>
      <SheetHeader>
        <SheetTitle>
          {isEdit ? t("form.editTitle") : t("form.createTitle")}
        </SheetTitle>
        <SheetDescription>
          {isEdit
            ? t("form.editDescription", { name: workflow?.name ?? "" })
            : t("form.createDescription")}
        </SheetDescription>
      </SheetHeader>
      <form
        noValidate
        onSubmit={onSubmit}
        className="flex min-h-0 flex-1 flex-col"
      >
        <SheetBody className="min-h-0 space-y-5 overflow-y-auto">
          {saveError ? (
            <Alert tone="danger">
              <AlertTitle>{t("form.saveErrorTitle")}</AlertTitle>
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          ) : null}

          <FormField
            htmlFor="workflow-name"
            label={t("form.nameLabel")}
            required
            error={nameError}
            hint={t("form.nameHint", {
              min: WORKFLOW_NAME_MIN_LENGTH,
              max: WORKFLOW_NAME_MAX_LENGTH,
            })}
          >
            <Input
              id="workflow-name"
              autoComplete="off"
              placeholder={t("form.namePlaceholder")}
              maxLength={WORKFLOW_NAME_MAX_LENGTH}
              disabled={isPending}
              aria-invalid={nameError ? true : undefined}
              aria-describedby={fieldDescribedBy(
                "workflow-name",
                nameError,
                t("form.nameHint", {
                  min: WORKFLOW_NAME_MIN_LENGTH,
                  max: WORKFLOW_NAME_MAX_LENGTH,
                }),
              )}
              {...register("name")}
            />
          </FormField>

          <div className="rounded-lg border border-border bg-surface-secondary/40 p-3 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">
              {t("form.moduleLabel")}
            </p>
            <p className="mt-1 text-xs leading-relaxed">
              {t("form.moduleHint")}
            </p>
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-foreground">
              {t("form.stepsTitle")}
            </legend>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t("form.stepsDescription", { max: WORKFLOW_STEPS_MAX })}
            </p>

            {stepsError ? (
              <Alert tone="danger">
                <AlertDescription>{stepsError}</AlertDescription>
              </Alert>
            ) : null}

            <div className="space-y-3">
              {fields.map((field, index) => {
                const stepNumber = index + 1;
                const roleError = getStepFieldError(
                  formErrors.steps,
                  index,
                  "role",
                );
                const stepNameError = getStepFieldError(
                  formErrors.steps,
                  index,
                  "name",
                );
                const roleId = `workflow-step-role-${index}`;
                const stepNameId = `workflow-step-name-${index}`;
                const stepNameHint = t("form.stepNameHint");

                return (
                  <div
                    key={field.id}
                    className="rounded-lg border border-border bg-card p-3 shadow-xs"
                  >
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold tabular-nums text-primary">
                          {stepNumber}
                        </span>
                        <span>{t("form.stepLabel", { index: stepNumber })}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={isPending || index === 0}
                          onClick={() => move(index, index - 1)}
                          aria-label={t("form.moveUp", { index: stepNumber })}
                        >
                          <ArrowUp aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={
                            isPending || index === fields.length - 1
                          }
                          onClick={() => move(index, index + 1)}
                          aria-label={t("form.moveDown", {
                            index: stepNumber,
                          })}
                        >
                          <ArrowDown aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="text-danger-strong hover:bg-danger-subtle"
                          disabled={isPending || fields.length <= 1}
                          onClick={() => remove(index)}
                          aria-label={t("form.removeStep", {
                            index: stepNumber,
                          })}
                        >
                          <Trash2 aria-hidden="true" />
                        </Button>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <FormField
                        htmlFor={roleId}
                        label={t("form.roleLabel")}
                        required
                        error={roleError}
                      >
                        <Controller
                          control={control}
                          name={`steps.${index}.role`}
                          render={({ field: roleField }) => (
                            <Select
                              value={roleField.value}
                              onValueChange={roleField.onChange}
                              disabled={isPending}
                            >
                              <SelectTrigger
                                id={roleId}
                                aria-label={t("form.roleLabelForStep", {
                                  index: stepNumber,
                                })}
                                aria-invalid={roleError ? true : undefined}
                                aria-describedby={fieldDescribedBy(
                                  roleId,
                                  roleError,
                                )}
                                onBlur={roleField.onBlur}
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {WORKFLOW_ROLE_VALUES.map((role) => (
                                  <SelectItem key={role} value={role}>
                                    {getWorkflowRoleLabel(role, t)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        />
                      </FormField>

                      <FormField
                        htmlFor={stepNameId}
                        label={t("form.stepNameLabel", {
                          index: stepNumber,
                        })}
                        error={stepNameError}
                        hint={stepNameHint}
                      >
                        <Input
                          id={stepNameId}
                          autoComplete="off"
                          placeholder={t("form.stepNamePlaceholder")}
                          maxLength={WORKFLOW_STEP_NAME_MAX_LENGTH}
                          disabled={isPending}
                          aria-invalid={stepNameError ? true : undefined}
                          aria-describedby={fieldDescribedBy(
                            stepNameId,
                            stepNameError,
                            stepNameHint,
                          )}
                          {...register(`steps.${index}.name`)}
                        />
                      </FormField>
                    </div>
                  </div>
                );
              })}
            </div>

            {fields.length < WORKFLOW_STEPS_MAX ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() =>
                  append({ role: "DEPARTMENT_MANAGER", name: "" })
                }
              >
                <Plus aria-hidden="true" />
                {t("form.addStep")}
              </Button>
            ) : (
              <p className="text-xs text-muted-foreground">
                {t("form.maxStepsReached", { max: WORKFLOW_STEPS_MAX })}
              </p>
            )}
          </fieldset>

          <FormField
            htmlFor="workflow-active"
            label={t("form.isActiveLabel")}
            hint={activeHint}
          >
            <div className="flex items-center gap-3">
              <Controller
                control={control}
                name="isActive"
                render={({ field }) => (
                  <Switch
                    id="workflow-active"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={isPending}
                    aria-describedby={fieldDescribedBy(
                      "workflow-active",
                      undefined,
                      activeHint,
                    )}
                  />
                )}
              />
              <span className="text-sm text-muted-foreground">
                {selectedIsActive ? t("status.active") : t("status.inactive")}
              </span>
            </div>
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
          <Button
            type="submit"
            disabled={isPending}
            aria-busy={isPending || undefined}
          >
            {isPending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Save aria-hidden="true" />
            )}
            {isPending
              ? t("form.saving")
              : isEdit
                ? t("form.submitEdit")
                : t("form.submitCreate")}
          </Button>
        </SheetFooter>
      </form>
    </>
  );
}

interface WorkflowFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workflow?: Workflow | null;
  onSaved?: (workflow: Workflow) => void;
}

export function WorkflowFormSheet({
  open,
  onOpenChange,
  workflow,
  onSaved,
}: WorkflowFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-2xl">
        {open ? (
          <WorkflowForm
            key={workflow?.id ?? "create"}
            workflow={workflow}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
