"use client";

import { useTranslations } from "next-intl";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/lib/auth/auth-context";

/** Temporary shell verification card; replaced by the full dashboard in F-017. */
export function DashboardWelcome() {
  const t = useTranslations("shell.org");
  const { user } = useAuth();

  return (
    <Card>
      <CardContent className="pt-5 sm:pt-6">
        <p className="text-sm text-muted-foreground">
          {t("welcomeUser", { name: user?.name ?? "" })}
        </p>
      </CardContent>
    </Card>
  );
}
