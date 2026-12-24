import type { ReactNode } from "react";
import { AuthGuard } from "@/lib/auth/auth-guard";
import { PlatformTabs } from "@/features/platform/platform-tabs";

export default function PlatformLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGuard requirePlatformOwner>
      <div className="flex flex-col gap-6">
        <PlatformTabs />
        {children}
      </div>
    </AuthGuard>
  );
}
