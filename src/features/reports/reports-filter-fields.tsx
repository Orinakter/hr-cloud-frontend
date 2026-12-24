"use client";

import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FormField } from "@/components/shared/form-field";

export interface ReportSelectOption {
  value: string;
  label: string;
}

interface ReportSelectFieldProps {
  id: string;
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  options: readonly ReportSelectOption[];
}

export function ReportSelectField({
  id,
  label,
  value,
  onValueChange,
  options,
}: ReportSelectFieldProps) {
  return (
    <FormField htmlFor={id} label={label}>
      <Select value={value} onValueChange={onValueChange}>
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormField>
  );
}

interface ReportRangeFieldsProps {
  idPrefix: string;
  from: string;
  to: string;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
  fromLabel: string;
  toLabel: string;
  error?: string | null;
}

export function ReportRangeFields({
  idPrefix,
  from,
  to,
  onFromChange,
  onToChange,
  fromLabel,
  toLabel,
  error,
}: ReportRangeFieldsProps) {
  const errorId = `${idPrefix}-error`;
  const hasError = Boolean(error);
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField htmlFor={`${idPrefix}-from`} label={fromLabel}>
          <Input
            id={`${idPrefix}-from`}
            name="from"
            type="date"
            value={from}
            onChange={(event) => onFromChange(event.target.value)}
            aria-invalid={hasError}
            aria-describedby={hasError ? errorId : undefined}
          />
        </FormField>
        <FormField htmlFor={`${idPrefix}-to`} label={toLabel}>
          <Input
            id={`${idPrefix}-to`}
            name="to"
            type="date"
            value={to}
            onChange={(event) => onToChange(event.target.value)}
            aria-invalid={hasError}
            aria-describedby={hasError ? errorId : undefined}
          />
        </FormField>
      </div>
      {error ? (
        <Alert tone="danger" id={errorId}>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}

interface ReportFilterActionsProps {
  applyLabel: string;
  resetLabel: string;
  onReset: () => void;
}

export function ReportFilterActions({
  applyLabel,
  resetLabel,
  onReset,
}: ReportFilterActionsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="submit">
        <SlidersHorizontal aria-hidden="true" />
        {applyLabel}
      </Button>
      <Button type="button" variant="outline" onClick={onReset}>
        <RotateCcw aria-hidden="true" />
        {resetLabel}
      </Button>
    </div>
  );
}
