# HANDOFF.md — HR Cloud Frontend

## Current task
- F-012 — Login page (RHF + zod, Google OAuth entry, localized errors) is next. F-001 through F-011 are implemented and verified.

## Completed work
- F-001: Inspected frontend repo and read-only backend; authored `AGENT.md`, `ROADMAP.md`, `HANDOFF.md`.
- F-002: Next.js 16.5.3 App Router + React 19.3.1 + TypeScript 5.9.3 + Tailwind v4 scaffold, next-intl `[locale]` routing (`en`/`bn`/`hi`), providers, base catalogs, fonts, smoke test.
- F-003/F-004: Design tokens in `src/app/globals.css`; `src/lib/motion.ts`; UI primitives in `src/components/ui/*`; shared components in `src/components/shared/*`; theme switcher; component tests.
- F-005: `src/lib/i18n/config.ts`, `src/lib/utils/format.ts`, `src/components/layout/locale-switcher.tsx`, catalog parity test.
- F-006: `src/types/api.ts`; API client (`src/lib/api/client.ts`) with envelope parsing, `ApiError`/`NetworkError`, query serialization, `credentials: "include"`, single-flight refresh on 401, XHR upload with progress; domain API modules; permission mirror; `AuthProvider`, `AuthGuard`, `SubscriptionProvider`; query keys; unit tests.
- F-007: Reduced-motion/media-query hooks; locale template transitions; `MotionConfig reducedMotion="user"`; CSS reduced-motion rules.
- F-008: Application shell — permission/feature-aware nav, navy collapsible sidebar with mobile `Sheet`, topbar (breadcrumbs, search, notifications, theme/locale, org/plan, user menu), guarded `(app)` layout and `/dashboard`.
- F-009: Public landing page — local optimized imagery in `public/images` (hero, people, analytics), shared marketing header (desktop nav + mobile sheet, auth CTAs), footer, section heading/CTA components, landing sections (hero, modules, workflow, insights, security, localization, CTA), marketing `(marketing)` route group, localized `landing`/`footer` catalogs in `en`/`bn`/`hi`.
- F-010: Public pages — Features (6 capability groups with bullets), Pricing (live `GET /plans` via TanStack Query, monthly/yearly toggle, currency selector, formatted limits/features, loading/error/empty states, Stripe-safe register/contact CTAs), FAQ (8 localized accordion entries), About (mission, values, approach, team image), Contact (three direct email channels, explicit no-form note, FAQ link), per-page localized metadata; pricing component tests cover loading/live/error/empty/contact-sales states.
- F-011: Localized metadata helper (`src/lib/utils/metadata.ts`: canonical, hreflang alternates, Open Graph, Twitter) applied to all public pages; `sitemap.ts` (18 URLs with alternates), `robots.ts`; localized `not-found.tsx` via catch-all `[locale]/[...rest]`, localized `[locale]/error.tsx`, root `global-error.tsx`; app layout `noindex`; metadata/robots/sitemap unit tests.

## Verification results (F-009–F-011)
- `npm run typecheck`: pass.
- `npm run lint`: pass.
- `npm run test`: pass (14 files, 75 tests).
- `npm run build`: pass; all public pages prerender for `en`/`bn`/`hi`; `/robots.txt` and `/sitemap.xml` generated; `[locale]/[...rest]` dynamic fallback.
- Live dev server `http://localhost:3000`: `/`, marketing pages 200 in all locales; `/en/nonexistent-page` and `/bn/nonexistent-page` return 404 with localized copy; `/robots.txt` and `/sitemap.xml` return 200; backend `http://localhost:5000/health` healthy; `GET /api/v1/plans` returns 5 public plans.

## Next tasks
- F-012: Login page (RHF + zod, Google OAuth flow, localized error codes, loading/error states).
- F-013: Register page creating organization + admin, duplicate-email handling, redirect to onboarding.
- F-014: Forgot/reset password, verify email, resend verification.
- F-015–F-016: Onboarding wizard, auth guards/session handling.
- F-017+: Dashboard and module pages F-017–F-043 per `ROADMAP.md`; keep `messages/{en,bn,hi}.json` key parity.
- F-044–F-046: Test coverage, accessibility/responsive QA, final verification and report.

## Blockers / constraints
- Free plan grants no `basic_reports`, `payroll`, `recruitment`, `performance`, `workflows`, `advanced_analytics`, `audit_logs`; live verification of paid modules needs a paid org subscription (Stripe webhook secret empty locally; verify via contract/tests + upgrade-state UX, mark live data verification BLOCKED).
- Platform owner not provisioned locally per backend docs; platform console verified via contract/tests unless credentials become available.
- SMTP unset on backend: verify-email/reset links/tokens only appear as dev tokens in non-production responses.
- Never print `.env` values/secrets. Frontend `.env` holds `NEXT_PUBLIC_API_BASE_URL` and `NEXT_PUBLIC_GOOGLE_CLIENT_ID` only.
- No backend endpoint for contact submissions, notification creation, roles/permissions CRUD, or password change; UI stays informational/uses documented reset flow.
- No backend endpoint for CMS/public content: marketing copy is static localized content; plan pricing must come from live `/plans`.

## Important technical decisions
- Cookie-based auth only (`credentials: include`), no tokens in localStorage; single-flight refresh on 401; unauthorized event clears client state and redirects; backend remains security boundary.
- next-intl `[locale]` routing (always prefixed), Next 16 `src/proxy.ts`; root layout wraps `NextIntlClientProvider` around `Providers`.
- shadcn-style primitives built on unified `radix-ui` namespace exports with HR Cloud tokens; deep navy sidebar brand anchor in both themes.
- TanStack Query for server state; React Hook Form + zod v4 for forms; Recharts for charts; Motion with reduced-motion support.
- Real API only: feature/permission denials render upgrade/access states; never fabricate metrics, endpoints or success responses.
- Marketing pages are server components; only interactive islands (header, pricing query, FAQ accordion, motion wrappers) are client components.
- Public plan prices use `formatCents` with the price's own currency from the API; billing-cycle toggle is UI state only.
