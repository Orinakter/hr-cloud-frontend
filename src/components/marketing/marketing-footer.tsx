import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { BrandLogo } from "@/components/shared/brand-logo";

export async function MarketingFooter() {
  const t = await getTranslations("footer");
  const tNav = await getTranslations("nav");
  const year = String(new Date().getFullYear());

  const columns = [
    {
      title: t("product"),
      links: [
        { href: "/features", label: t("features") },
        { href: "/pricing", label: t("pricing") },
        { href: "/faq", label: t("faq") },
      ],
    },
    {
      title: t("company"),
      links: [
        { href: "/about", label: t("about") },
        { href: "/contact", label: t("contact") },
      ],
    },
    {
      title: t("account"),
      links: [
        { href: "/login", label: t("signIn") },
        { href: "/register", label: t("createAccount") },
      ],
    },
  ];

  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)] lg:px-8 lg:py-14">
        <div className="max-w-sm">
          <Link
            href="/"
            aria-label={tNav("home")}
            className="inline-flex rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            <BrandLogo />
          </Link>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{t("tagline")}</p>
          <p className="mt-4 text-xs leading-relaxed text-subtle-foreground">{t("languageNote")}</p>
        </div>

        {columns.map((column) => (
          <div key={column.title}>
            <h2 className="font-display text-sm font-semibold text-foreground">{column.title}</h2>
            <ul className="mt-4 flex flex-col gap-2.5">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="rounded-sm text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>{t("rights", { year })}</p>
          <p className="font-medium text-subtle-foreground">HR Cloud</p>
        </div>
      </div>
    </footer>
  );
}
