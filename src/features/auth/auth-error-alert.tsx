import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { cn } from "@/lib/utils/cn";

interface AuthErrorAlertProps {
  title: string;
  description: string;
  className?: string;
}

export function AuthErrorAlert({ title, description, className }: AuthErrorAlertProps) {
  return (
    <Alert tone="danger" className={cn(className)}>
      <AlertCircle aria-hidden="true" />
      <div className="min-w-0 space-y-0.5">
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription>{description}</AlertDescription>
      </div>
    </Alert>
  );
}
