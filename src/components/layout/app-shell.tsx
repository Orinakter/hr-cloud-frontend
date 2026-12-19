"use client";

import { useState, type ReactNode } from "react";
import { MobileSidebar, Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { FadeUp } from "@/components/shared/motion";

export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-dvh bg-background">
      <Sidebar collapsed={collapsed} onToggleCollapsed={() => setCollapsed((value) => !value)} />
      <MobileSidebar open={mobileOpen} onOpenChange={setMobileOpen} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onOpenMobileNav={() => setMobileOpen(true)} />
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 px-4 py-6 outline-none sm:px-6 lg:px-8 lg:py-8"
        >
          <FadeUp className="mx-auto w-full max-w-[1600px]">{children}</FadeUp>
        </main>
      </div>
    </div>
  );
}
