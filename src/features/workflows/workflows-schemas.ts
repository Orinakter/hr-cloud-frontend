import { z } from "zod";
import type { useTranslations } from "next-intl";
import {
  WORKFLOW_NAME_MAX_LENGTH,
  WORKFLOW_NAME_MIN_LENGTH,
  WORKFLOW_ROLE_VALUES,
  WORKFLOW_STEP_NAME_MAX_LENGTH,
  WORKFLOW_STEPS_MAX,
  WORKFLOW_STEPS_MIN,
} from "./workflows-config";

type WorkflowsTranslator = ReturnType<typeof useTranslations<"workflows">>;

export function createWorkflowSchema(t: WorkflowsTranslator) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, t("form.validation.nameRequired"))
      .min(
        WORKFLOW_NAME_MIN_LENGTH,
        t("form.validation.nameTooShort", { min: WORKFLOW_NAME_MIN_LENGTH }),
      )
      .max(
        WORKFLOW_NAME_MAX_LENGTH,
        t("form.validation.nameTooLong", { max: WORKFLOW_NAME_MAX_LENGTH }),
      ),
    steps: z
      .array(
        z.object({
          role: z.enum(WORKFLOW_ROLE_VALUES, {
            error: t("form.validation.stepRoleInvalid"),
          }),
          name: z
            .string()
            .trim()
            .max(
              WORKFLOW_STEP_NAME_MAX_LENGTH,
              t("form.validation.stepNameTooLong", {
                max: WORKFLOW_STEP_NAME_MAX_LENGTH,
              }),
            ),
        }),
      )
      .min(WORKFLOW_STEPS_MIN, t("form.validation.stepsRequired"))
      .max(
        WORKFLOW_STEPS_MAX,
        t("form.validation.stepsTooMany", { max: WORKFLOW_STEPS_MAX }),
      ),
    isActive: z.boolean(),
  });
}

export type WorkflowFormValues = z.infer<
  ReturnType<typeof createWorkflowSchema>
>;
