"use client";

import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { AttendanceAdmin } from "./attendance-admin";
import { SelfAttendance } from "./self-attendance";

export function AttendancePage() {
  const { can } = useAuth();
  if (can(PERMISSIONS.ATTENDANCE_READ) || can(PERMISSIONS.ATTENDANCE_MANAGE)) {
    return <AttendanceAdmin />;
  }
  return <SelfAttendance />;
}
