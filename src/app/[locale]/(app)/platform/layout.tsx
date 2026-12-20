import type { ReactNode } from "react";
import { AuthGuard } from "@/lib/auth/auth-guard";

export default function PlatformLayout({ children }: { children: ReactNode }) {
  return <AuthGuard requirePlatformOwner>{children}</AuthGuard>;
}
