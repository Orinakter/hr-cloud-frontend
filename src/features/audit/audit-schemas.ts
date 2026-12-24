import { z } from "zod";
import type { useTranslations } from "next-intl";
import {
  AUDIT_ACTION_MAX_LENGTH,
  AUDIT_ACTOR_USER_ID_MAX_LENGTH,
  AUDIT_ENTITY_ID_MAX_LENGTH,
  AUDIT_ENTITY_TYPE_MAX_LENGTH,
} from "./audit-config";
import { isStrictDateOnly } from "./audit-utils";

type AuditLogsTranslator = ReturnType<typeof useTranslations<"auditLogs">>;

/** Validates audit log filter fields and date-range ordering. */
export function createAuditLogFilterSchema(t: AuditLogsTranslator) {
  const dateField = z
    .string()
    .trim()
    .refine(
      (value) => value === "" || isStrictDateOnly(value),
      t("validation.dateInvalid"),
    );

  return z
    .object({
      action: z
        .string()
        .trim()
        .max(
          AUDIT_ACTION_MAX_LENGTH,
          t("validation.actionTooLong", { max: AUDIT_ACTION_MAX_LENGTH }),
        ),
      entityType: z
        .string()
        .trim()
        .max(
          AUDIT_ENTITY_TYPE_MAX_LENGTH,
          t("validation.entityTypeTooLong", {
            max: AUDIT_ENTITY_TYPE_MAX_LENGTH,
          }),
        ),
      entityId: z
        .string()
        .trim()
        .max(
          AUDIT_ENTITY_ID_MAX_LENGTH,
          t("validation.entityIdTooLong", { max: AUDIT_ENTITY_ID_MAX_LENGTH }),
        ),
      actorUserId: z
        .string()
        .trim()
        .max(
          AUDIT_ACTOR_USER_ID_MAX_LENGTH,
          t("validation.actorUserIdTooLong", {
            max: AUDIT_ACTOR_USER_ID_MAX_LENGTH,
          }),
        ),
      from: dateField,
      to: dateField,
    })
    .refine(
      (values) =>
        values.from === "" || values.to === "" || values.from <= values.to,
      {
        path: ["to"],
        message: t("validation.fromAfterTo"),
      },
    );
}

export type AuditLogFilterFormValues = z.infer<
  ReturnType<typeof createAuditLogFilterSchema>
>;
