import type {
  InvitedUserResult,
  InviteUserInput,
  PaginationMeta,
  UpdateUserInput,
  UserListQuery,
  UserRecord,
  DeletedFlag,
} from "@/types/api";
import { apiDelete, apiGet, apiGetWithMeta, apiPatch, apiPost } from "./client";

export function getUsers(query?: UserListQuery): Promise<{ data: UserRecord[]; meta: PaginationMeta }> {
  return apiGetWithMeta<UserRecord[]>("/users", query as Record<string, string | number | boolean | undefined>);
}

export function getUser(id: string): Promise<UserRecord> {
  return apiGet<UserRecord>(`/users/${encodeURIComponent(id)}`);
}

export function inviteUser(input: InviteUserInput): Promise<InvitedUserResult> {
  return apiPost<InvitedUserResult>("/users/invite", input);
}

export function updateUser(id: string, input: UpdateUserInput): Promise<UserRecord> {
  return apiPatch<UserRecord>(`/users/${encodeURIComponent(id)}`, input);
}

export function deactivateUser(id: string): Promise<DeletedFlag> {
  return apiDelete<DeletedFlag>(`/users/${encodeURIComponent(id)}`);
}
