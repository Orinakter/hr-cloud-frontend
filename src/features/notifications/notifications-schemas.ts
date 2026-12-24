import { z } from "zod";
import type { useTranslations } from "next-intl";
import { NOTIFICATION_TYPE_MAX_LENGTH } from "./notifications-config";
import { isStrictDateOnly } from "./notifications-utils";

type NotificationsTranslator = ReturnType<typeof useTranslations<"notifications">>;

/** Validates the notification type and date-range filters. */
export function createNotificationFilterSchema(t: NotificationsTranslator) {
  const dateField = z
    .string()
    .trim()
    .refine(
      (value) => value === "" || isStrictDateOnly(value),
      t("validation.dateInvalid"),
    );

  return z
    .object({
      type: z
        .string()
        .trim()
        .max(
          NOTIFICATION_TYPE_MAX_LENGTH,
          t("validation.typeTooLong", { max: NOTIFICATION_TYPE_MAX_LENGTH }),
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

export type NotificationFilterFormValues = z.infer<
  ReturnType<typeof createNotificationFilterSchema>
>;
