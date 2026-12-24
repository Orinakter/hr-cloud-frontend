"use client";

import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Copy, Loader2, Save, UserPlus } from "lucide-react";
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
import { inviteUser, updateUser } from "@/lib/api/users";
import { ROLE_LABEL_KEYS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import type { InvitedUserResult, UserRecord } from "@/types/api";
import {
  ASSIGNABLE_ROLE_VALUES,
  SETTINGS_USER_EMAIL_MAX_LENGTH,
  SETTINGS_USER_NAME_MAX_LENGTH,
} from "@/features/settings/settings-config";
import { resolveSettingsError } from "@/features/settings/settings-errors";
import {
  createEditUserSchema,
  createInviteUserSchema,
  type EditUserFormValues,
  type InviteUserFormValues,
} from "@/features/settings/settings-schemas";
import {
  buildInviteUserInput,
  buildUpdateUserInput,
  userToEditFormValues,
} from "@/features/settings/settings-utils";

interface InviteUserFormProps {
  onOpenChange: (open: boolean) => void;
  onSaved?: (user: UserRecord) => void;
}

function InviteUserForm({ onOpenChange, onSaved }: InviteUserFormProps) {
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");
  const queryClient = useQueryClient();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [invited, setInvited] = useState<InvitedUserResult | null>(null);

  const schema = useMemo(() => createInviteUserSchema(t), [t]);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<InviteUserFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: {
      name: "",
      email: "",
      role: "EMPLOYEE",
    },
  });

  const mutation = useMutation({
    mutationFn: (values: InviteUserFormValues) =>
      inviteUser(buildInviteUserInput(values)),
    onSuccess: async (result) => {
      setSaveError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.users.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.subscription }),
        queryClient.invalidateQueries({ queryKey: queryKeys.analytics.dashboard }),
      ]);
      onSaved?.(result.user);
      setInvited(result);
    },
    onError: (error) => {
      setSaveError(resolveSettingsError(error, t));
    },
  });

  const isPending = mutation.isPending || isSubmitting;

  async function copyToken(token: string) {
    try {
      if (!navigator.clipboard) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(token);
      toast.success(t("users.invite.tokenCopied"));
    } catch {
      toast.error(t("users.invite.copyFailed"));
    }
  }

  if (invited) {
    const token = invited.devToken;
    return (
      <>
        <SheetHeader>
          <SheetTitle>{t("users.invite.successTitle")}</SheetTitle>
          <SheetDescription>
            {t("users.invite.successDescription", {
              email: invited.user.email,
            })}
          </SheetDescription>
        </SheetHeader>
        <SheetBody className="space-y-5">
          <div className="flex items-start gap-3 rounded-lg border border-success/25 bg-success-subtle p-3 text-success-strong">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="break-words text-sm font-semibold">{invited.user.name}</p>
              <p className="break-all text-xs">{invited.user.email}</p>
            </div>
          </div>

          {token ? (
            <div className="space-y-3">
              <FormField
                htmlFor="invite-dev-token"
                label={t("users.invite.devTokenLabel")}
                hint={t("users.invite.devTokenHint")}
              >
                <Input
                  id="invite-dev-token"
                  readOnly
                  value={token}
                  className="font-mono text-xs"
                  onFocus={(event) => event.currentTarget.select()}
                />
              </FormField>
              <Button variant="outline" onClick={() => void copyToken(token)}>
                <Copy aria-hidden="true" />
                {t("users.invite.copyToken")}
              </Button>
            </div>
          ) : null}
        </SheetBody>
        <SheetFooter>
          <Button onClick={() => onOpenChange(false)}>{t("users.invite.done")}</Button>
        </SheetFooter>
      </>
    );
  }

  const nameError = errors.name?.message;
  const emailError = errors.email?.message;
  const roleError = errors.role?.message;

  return (
    <>
      <SheetHeader>
        <SheetTitle>{t("users.invite.title")}</SheetTitle>
        <SheetDescription>{t("users.invite.description")}</SheetDescription>
      </SheetHeader>
      <form
        noValidate
        onSubmit={handleSubmit((values) => {
          setSaveError(null);
          mutation.mutate(values);
        })}
        className="flex min-h-0 flex-1 flex-col"
      >
        <SheetBody className="min-h-0 space-y-5 overflow-y-auto">
          {saveError ? (
            <Alert tone="danger">
              <AlertTitle>{t("users.invite.saveErrorTitle")}</AlertTitle>
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          ) : null}

          <FormField
            htmlFor="invite-user-name"
            label={t("users.invite.nameLabel")}
            required
            error={nameError}
          >
            <Input
              id="invite-user-name"
              autoComplete="off"
              placeholder={t("users.invite.namePlaceholder")}
              maxLength={SETTINGS_USER_NAME_MAX_LENGTH}
              disabled={isPending}
              aria-invalid={nameError ? true : undefined}
              aria-describedby={fieldDescribedBy("invite-user-name", nameError)}
              {...register("name")}
            />
          </FormField>

          <FormField
            htmlFor="invite-user-email"
            label={t("users.invite.emailLabel")}
            required
            error={emailError}
          >
            <Input
              id="invite-user-email"
              type="email"
              autoComplete="off"
              placeholder={t("users.invite.emailPlaceholder")}
              maxLength={SETTINGS_USER_EMAIL_MAX_LENGTH}
              disabled={isPending}
              aria-invalid={emailError ? true : undefined}
              aria-describedby={fieldDescribedBy("invite-user-email", emailError)}
              {...register("email")}
            />
          </FormField>

          <FormField
            htmlFor="invite-user-role"
            label={t("users.invite.roleLabel")}
            required
            error={roleError}
            hint={t("users.invite.roleHint")}
          >
            <Controller
              control={control}
              name="role"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={isPending}
                >
                  <SelectTrigger
                    id="invite-user-role"
                    aria-label={t("users.invite.roleLabel")}
                    aria-invalid={roleError ? true : undefined}
                    aria-describedby={fieldDescribedBy(
                      "invite-user-role",
                      roleError,
                      t("users.invite.roleHint"),
                    )}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ASSIGNABLE_ROLE_VALUES.map((role) => (
                      <SelectItem key={role} value={role}>
                        {tCommon(ROLE_LABEL_KEYS[role])}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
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
              <UserPlus aria-hidden="true" />
            )}
            {isPending ? t("users.invite.submitting") : t("users.invite.submit")}
          </Button>
        </SheetFooter>
      </form>
    </>
  );
}

interface EditUserFormProps {
  user: UserRecord;
  currentUserId: string;
  onOpenChange: (open: boolean) => void;
  onSaved?: (user: UserRecord) => void;
}

function EditUserForm({
  user,
  currentUserId,
  onOpenChange,
  onSaved,
}: EditUserFormProps) {
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");
  const queryClient = useQueryClient();
  const [saveError, setSaveError] = useState<string | null>(null);
  const isSelf = user.id === currentUserId;

  const schema = useMemo(() => createEditUserSchema(t), [t]);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<EditUserFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: userToEditFormValues(user),
  });

  const selectedActive = useWatch({ control, name: "isActive" });

  const mutation = useMutation({
    mutationFn: (values: EditUserFormValues) =>
      updateUser(user.id, buildUpdateUserInput(values, isSelf)),
    onSuccess: async (saved) => {
      setSaveError(null);
      const invalidations = [
        queryClient.invalidateQueries({ queryKey: queryKeys.users.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.subscription }),
        queryClient.invalidateQueries({ queryKey: queryKeys.analytics.dashboard }),
      ];
      if (isSelf) {
        invalidations.push(
          queryClient.invalidateQueries({ queryKey: queryKeys.auth.me }),
        );
      }
      await Promise.all(invalidations);
      toast.success(t("users.edit.updated"));
      onSaved?.(saved);
      onOpenChange(false);
    },
    onError: (error) => {
      setSaveError(resolveSettingsError(error, t));
    },
  });

  const isPending = mutation.isPending || isSubmitting;
  const nameError = errors.name?.message;
  const roleError = errors.role?.message;

  return (
    <>
      <SheetHeader>
        <SheetTitle>{t("users.edit.title")}</SheetTitle>
        <SheetDescription>
          {t("users.edit.description", { name: user.name })}
        </SheetDescription>
      </SheetHeader>
      <form
        noValidate
        onSubmit={handleSubmit((values) => {
          setSaveError(null);
          mutation.mutate(values);
        })}
        className="flex min-h-0 flex-1 flex-col"
      >
        <SheetBody className="min-h-0 space-y-5 overflow-y-auto">
          {saveError ? (
            <Alert tone="danger">
              <AlertTitle>{t("users.edit.saveErrorTitle")}</AlertTitle>
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          ) : null}

          {isSelf ? (
            <Alert tone="neutral">
              <AlertDescription>{t("users.edit.selfHint")}</AlertDescription>
            </Alert>
          ) : null}

          <FormField
            htmlFor="edit-user-name"
            label={t("users.edit.nameLabel")}
            required
            error={nameError}
          >
            <Input
              id="edit-user-name"
              autoComplete="off"
              maxLength={SETTINGS_USER_NAME_MAX_LENGTH}
              disabled={isPending}
              aria-invalid={nameError ? true : undefined}
              aria-describedby={fieldDescribedBy("edit-user-name", nameError)}
              {...register("name")}
            />
          </FormField>

          <FormField
            htmlFor="edit-user-role"
            label={t("users.edit.roleLabel")}
            required
            error={roleError}
          >
            <Controller
              control={control}
              name="role"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={isPending || isSelf}
                >
                  <SelectTrigger
                    id="edit-user-role"
                    aria-label={t("users.edit.roleLabel")}
                    aria-invalid={roleError ? true : undefined}
                    aria-describedby={fieldDescribedBy("edit-user-role", roleError)}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ASSIGNABLE_ROLE_VALUES.map((role) => (
                      <SelectItem key={role} value={role}>
                        {tCommon(ROLE_LABEL_KEYS[role])}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>

          <FormField
            htmlFor="edit-user-active"
            label={t("users.edit.activeLabel")}
            hint={t("users.edit.activeHint")}
          >
            <div className="flex items-center gap-3">
              <Controller
                control={control}
                name="isActive"
                render={({ field }) => (
                  <Switch
                    id="edit-user-active"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={isPending || isSelf}
                    aria-describedby={fieldDescribedBy(
                      "edit-user-active",
                      undefined,
                      t("users.edit.activeHint"),
                    )}
                  />
                )}
              />
              <span className="text-sm text-muted-foreground">
                {selectedActive
                  ? t("users.directory.active")
                  : t("users.directory.inactive")}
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
          <Button type="submit" disabled={isPending} aria-busy={isPending || undefined}>
            {isPending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Save aria-hidden="true" />
            )}
            {isPending ? t("users.edit.submitting") : t("users.edit.submit")}
          </Button>
        </SheetFooter>
      </form>
    </>
  );
}

interface UserFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user?: UserRecord | null;
  currentUserId: string;
  onSaved?: (user: UserRecord) => void;
}

export function UserFormSheet({
  open,
  onOpenChange,
  user,
  currentUserId,
  onSaved,
}: UserFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-lg">
        {open ? (
          user ? (
            <EditUserForm
              key={user.id}
              user={user}
              currentUserId={currentUserId}
              onOpenChange={onOpenChange}
              onSaved={onSaved}
            />
          ) : (
            <InviteUserForm
              key="invite"
              onOpenChange={onOpenChange}
              onSaved={onSaved}
            />
          )
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
