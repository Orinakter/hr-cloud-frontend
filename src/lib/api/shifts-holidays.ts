import type {
  CreateHolidayInput,
  CreateShiftInput,
  DeletedFlag,
  Holiday,
  PaginationMeta,
  Shift,
  SortOrder,
} from "@/types/api";
import { apiDelete, apiGet, apiGetWithMeta, apiPatch, apiPost } from "./client";

export interface ShiftListQuery {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  sortBy?: "name" | "createdAt" | "updatedAt";
  sortOrder?: SortOrder;
}

export function getShifts(query?: ShiftListQuery): Promise<{ data: Shift[]; meta: PaginationMeta }> {
  return apiGetWithMeta<Shift[]>("/shifts", query as Record<string, string | number | boolean | undefined>);
}

export function getShift(id: string): Promise<Shift> {
  return apiGet<Shift>(`/shifts/${encodeURIComponent(id)}`);
}

export function createShift(input: CreateShiftInput): Promise<Shift> {
  return apiPost<Shift>("/shifts", input);
}

export function updateShift(id: string, input: Partial<CreateShiftInput>): Promise<Shift> {
  return apiPatch<Shift>(`/shifts/${encodeURIComponent(id)}`, input);
}

export function deleteShift(id: string): Promise<DeletedFlag> {
  return apiDelete<DeletedFlag>(`/shifts/${encodeURIComponent(id)}`);
}

export interface HolidayListQuery {
  page?: number;
  limit?: number;
  year?: number;
  from?: string;
  to?: string;
  search?: string;
  sortOrder?: SortOrder;
}

export function getHolidays(
  query?: HolidayListQuery,
): Promise<{ data: Holiday[]; meta: PaginationMeta }> {
  return apiGetWithMeta<Holiday[]>("/holidays", query as Record<string, string | number | boolean | undefined>);
}

export function getHoliday(id: string): Promise<Holiday> {
  return apiGet<Holiday>(`/holidays/${encodeURIComponent(id)}`);
}

export function createHoliday(input: CreateHolidayInput): Promise<Holiday> {
  return apiPost<Holiday>("/holidays", input);
}

export function updateHoliday(id: string, input: Partial<CreateHolidayInput>): Promise<Holiday> {
  return apiPatch<Holiday>(`/holidays/${encodeURIComponent(id)}`, input);
}

export function deleteHoliday(id: string): Promise<DeletedFlag> {
  return apiDelete<DeletedFlag>(`/holidays/${encodeURIComponent(id)}`);
}
