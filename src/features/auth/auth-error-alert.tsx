import type { ReactNode } from "react";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { cn } from "@/lib/utils/cn";

interface AuthErrorAlertProps {
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function AuthErrorAlert({
  title,
  description,
  action,
  className,
}: AuthErrorAlertProps) {
  return (
    <Alert tone="danger" className={cn(className)}>
      <AlertCircle aria-hidden="true" />
      <div className="min-w-0 space-y-1">
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription>{description}</AlertDescription>
        {action ? <div className="pt-0.5">{action}</div> : null}
      </div>
    </Alert>
  );
}
