"use client";

import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { UsersAccessState } from "./users-states";
import { UsersDirectory } from "./users-directory";

export function UsersPage() {
  const { can } = useAuth();

  if (!can(PERMISSIONS.USER_READ)) {
    return <UsersAccessState />;
  }

  return <UsersDirectory />;
}
