import type { DesignationListQuery } from "@/lib/api/departments";

export const DESIGNATION_PAGE_SIZE = 10;

export const DESIGNATION_SORT_BY_VALUES = [
  "title",
  "createdAt",
  "updatedAt",
] as const satisfies readonly NonNullable<DesignationListQuery["sortBy"]>[];

export type DesignationSortBy = (typeof DESIGNATION_SORT_BY_VALUES)[number];

export function isDesignationSortBy(value: string): value is DesignationSortBy {
  return (DESIGNATION_SORT_BY_VALUES as readonly string[]).includes(value);
}

export const DESIGNATION_SORT_KEYS: Record<DesignationSortBy, string> = {
  title: "directory.sort.title",
  createdAt: "directory.sort.createdAt",
  updatedAt: "directory.sort.updatedAt",
};
