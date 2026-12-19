import { cn } from "@/lib/utils/cn";

interface BrandLogoProps {
  className?: string;
  onDark?: boolean;
  showWordmark?: boolean;
}

export function BrandLogo({ className, onDark = false, showWordmark = true }: BrandLogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg
        viewBox="0 0 40 40"
        className="size-8 shrink-0"
        role="img"
        aria-label="HR Cloud"
      >
        <rect
          x="0.5"
          y="0.5"
          width="39"
          height="39"
          rx="10"
          fill={onDark ? "var(--sidebar-active)" : "var(--brand-navy)"}
          stroke={onDark ? "var(--sidebar-border)" : "none"}
        />
        <path
          d="M11 29V11h4.2v6.8h5.6V11H25v18h-4.2v-7.2h-5.6V29H11Z"
          fill="#FFFFFF"
        />
        <circle cx="30" cy="12.5" r="3" fill="var(--brand-teal)" />
      </svg>
      {showWordmark ? (
        <span
          className={cn(
            "font-display text-[1.15rem] font-extrabold leading-none tracking-tight",
            onDark ? "text-sidebar-foreground" : "text-foreground",
          )}
        >
          HR<span className="ml-1 font-semibold opacity-85">Cloud</span>
        </span>
      ) : null}
    </span>
  );
}
