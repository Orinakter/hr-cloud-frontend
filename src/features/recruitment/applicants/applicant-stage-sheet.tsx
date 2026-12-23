"use client";

import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRightLeft, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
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
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import { changeApplicantStage } from "@/lib/api/recruitment";
import type { Applicant, HiringStage } from "@/types/api";
import {
  APPLICANT_STAGE_NOTE_MAX_LENGTH,
  getAllowedApplicantStageTransitions,
  HIRING_STAGE_BADGE,
  HIRING_STAGE_KEYS,
  isHiringStage,
} from "../recruitment-config";
import { resolveRecruitmentError } from "../recruitment-errors";
import { getApplicantInvalidationKeys } from "./applicant-utils";

const NO_STAGE_VALUE = "__none__";

interface ApplicantStageFormProps {
  applicant: Applicant;
  onOpenChange: (open: boolean) => void;
  onUpdated?: (applicant: Applicant) => void;
}

function ApplicantStageForm({ applicant, onOpenChange, onUpdated }: ApplicantStageFormProps) {
  const t = useTranslations("recruitment");
  const tCommon = useTranslations("common");
  const queryClient = useQueryClient();
  const [nextStage, setNextStage] = useState("");
  const [note, setNote] = useState("");
  const [stageError, setStageError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const allowedStages = useMemo(
    () => getAllowedApplicantStageTransitions(applicant.stage),
    [applicant.stage],
  );

  const noteHint = t("applicantStage.noteHint", {
    max: APPLICANT_STAGE_NOTE_MAX_LENGTH,
  });

  const mutation = useMutation({
    mutationFn: (stage: HiringStage) => {
      const trimmedNote = note.trim();
      return changeApplicantStage(applicant.id, {
        stage,
        ...(trimmedNote ? { note: trimmedNote } : {}),
      });
    },
    onSuccess: async (saved) => {
      setSubmitError(null);
      const keys = getApplicantInvalidationKeys({
        jobOpeningId: applicant.jobOpeningId,
        applicantId: applicant.id,
      });
      await Promise.all(
        keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      toast.success(t("applicantStage.updated"));
      onUpdated?.(saved);
      onOpenChange(false);
    },
    onError: (error) => {
      setSubmitError(resolveRecruitmentError(error, t));
    },
  });

  const isPending = mutation.isPending;

  function handleSubmit() {
    setSubmitError(null);
    if (!nextStage || !isHiringStage(nextStage) || !allowedStages.includes(nextStage)) {
      setStageError(t("applicantStage.stageRequired"));
      return;
    }
    setStageError(null);
    mutation.mutate(nextStage);
  }

  return (
    <>
      <SheetHeader>
        <SheetTitle>{t("applicantStage.title")}</SheetTitle>
        <SheetDescription>
          {t("applicantStage.description", { name: applicant.fullName })}
        </SheetDescription>
      </SheetHeader>
      <SheetBody className="space-y-5 overflow-y-auto">
        {allowedStages.length === 0 ? (
          <Alert tone="info">
            <AlertTitle>
              {t("applicantStage.terminalTitle")}
            </AlertTitle>
            <AlertDescription>
              {t("applicantStage.terminalDescription", {
                stage: t(HIRING_STAGE_KEYS[applicant.stage]),
              })}
            </AlertDescription>
          </Alert>
        ) : null}

        {submitError ? (
          <Alert tone="danger">
            <AlertTitle>{t("applicantStage.errorTitle")}</AlertTitle>
            <AlertDescription>{submitError}</AlertDescription>
          </Alert>
        ) : null}

        <FormField htmlFor="applicant-stage-current" label={t("applicantStage.currentLabel")}>
          <div id="applicant-stage-current" className="flex min-h-10 items-center">
            <Badge variant={HIRING_STAGE_BADGE[applicant.stage]} size="lg">
              {t(HIRING_STAGE_KEYS[applicant.stage])}
            </Badge>
          </div>
        </FormField>

        {allowedStages.length > 0 ? (
          <>
            <FormField
              htmlFor="applicant-stage-next"
              label={t("applicantStage.nextLabel")}
              required
              error={stageError ?? undefined}
            >
              <Select
                value={nextStage || NO_STAGE_VALUE}
                onValueChange={(value) => {
                  setNextStage(value === NO_STAGE_VALUE ? "" : value);
                  setStageError(null);
                }}
                disabled={isPending}
              >
                <SelectTrigger
                  id="applicant-stage-next"
                  aria-label={t("applicantStage.nextLabel")}
                  aria-invalid={stageError ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "applicant-stage-next",
                    stageError ?? undefined,
                  )}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_STAGE_VALUE}>
                    {t("applicantStage.selectStage")}
                  </SelectItem>
                  {allowedStages.map((stage) => (
                    <SelectItem key={stage} value={stage}>
                      {t(HIRING_STAGE_KEYS[stage])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField
              htmlFor="applicant-stage-note"
              label={t("applicantStage.noteLabel")}
              hint={noteHint}
            >
              <Textarea
                id="applicant-stage-note"
                placeholder={t("applicantStage.notePlaceholder")}
                rows={3}
                maxLength={APPLICANT_STAGE_NOTE_MAX_LENGTH}
                disabled={isPending}
                aria-describedby={fieldDescribedBy("applicant-stage-note", undefined, noteHint)}
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </FormField>
          </>
        ) : null}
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
          type="button"
          onClick={handleSubmit}
          disabled={isPending || allowedStages.length === 0}
          aria-busy={isPending || undefined}
        >
          {isPending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <ArrowRightLeft aria-hidden="true" />
          )}
          {isPending ? t("applicantStage.moving") : t("applicantStage.submit")}
        </Button>
      </SheetFooter>
    </>
  );
}

interface ApplicantStageSheetProps {
  applicant: Applicant | null;
  onOpenChange: (open: boolean) => void;
  onUpdated?: (applicant: Applicant) => void;
}

export function ApplicantStageSheet({
  applicant,
  onOpenChange,
  onUpdated,
}: ApplicantStageSheetProps) {
  return (
    <Sheet open={applicant !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-lg">
        {applicant ? (
          <ApplicantStageForm
            key={`${applicant.id}-${applicant.stage}`}
            applicant={applicant}
            onOpenChange={onOpenChange}
            onUpdated={onUpdated}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
