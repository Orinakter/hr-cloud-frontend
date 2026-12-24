import type {
  AssignableRole,
  InviteUserInput,
  SortOrder,
  UpdateUserInput,
  UserListQuery,
  UserRecord,
} from "@/types/api";
import {
  isAssignableRole,
  SETTINGS_USERS_PAGE_SIZE,
  type UserRoleFilter,
  type UserSortBy,
  type UserStatusFilter,
} from "./settings-config";
import type { EditUserFormValues, InviteUserFormValues } from "./settings-schemas";

export function userToEditFormValues(user: UserRecord): EditUserFormValues {
  const role: AssignableRole = isAssignableRole(user.role) ? user.role : "EMPLOYEE";
  return {
    name: user.name,
    role,
    isActive: user.isActive,
  };
}

export function buildInviteUserInput(values: InviteUserFormValues): InviteUserInput {
  return {
    name: values.name.trim(),
    email: values.email.trim().toLowerCase(),
    role: values.role,
  };
}

export function buildUpdateUserInput(
  values: EditUserFormValues,
  isSelf: boolean,
): UpdateUserInput {
  const name = values.name.trim();
  if (isSelf) {
    return { name };
  }
  return {
    name,
    role: values.role,
    isActive: values.isActive,
  };
}

export function buildUsersListQuery(options: {
  page: number;
  search: string;
  roleFilter: UserRoleFilter;
  statusFilter: UserStatusFilter;
  sortBy: UserSortBy;
  sortOrder: SortOrder;
}): UserListQuery {
  const trimmedSearch = options.search.trim();
  return {
    page: options.page,
    limit: SETTINGS_USERS_PAGE_SIZE,
    ...(trimmedSearch ? { search: trimmedSearch } : {}),
    ...(options.roleFilter === "all" ? {} : { role: options.roleFilter }),
    ...(options.statusFilter === "all"
      ? {}
      : { isActive: options.statusFilter === "active" }),
    sortBy: options.sortBy,
    sortOrder: options.sortOrder,
  };
}

export function resolveSessionDevice(userAgent: string | null, fallback: string): string {
  const trimmed = userAgent?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : fallback;
}
