# HANDOFF.md — HR Cloud Frontend

## Current task
- F-009 — Public landing page (next). F-001 through F-008 are implemented and verified.

## Completed work
- F-001: Inspected frontend repo and read-only backend; authored `AGENT.md`, `ROADMAP.md`, `HANDOFF.md`.
- F-002: Next.js 16.5.3 App Router + React 19.3.1 + TypeScript 5.9.3 + Tailwind v4 scaffold, next-intl `[locale]` routing (`en`/`bn`/`hi`), providers, base catalogs, fonts, smoke test.
- F-003/F-004: Design tokens in `src/app/globals.css`; `src/lib/motion.ts`; UI primitives in `src/components/ui/*`; shared components in `src/components/shared/*`; theme switcher; component tests.
- F-005: `src/lib/i18n/config.ts`, `src/lib/utils/format.ts` (localized numbers, currency/cents, rates, dates, bytes, minutes, relative time, amount-cents conversions), `src/components/layout/locale-switcher.tsx`, catalog parity test.
- F-006: `src/types/api.ts`; API client (`src/lib/api/client.ts`) with envelope parsing, `ApiError`/`NetworkError`, query serialization, `credentials: "include"`, single-flight `POST /auth/refresh` retry on 401 + unauthorized event, XHR upload with progress; domain API modules (`auth`, `organization`, `users`, `billing`, `departments`, `employees`, `shifts-holidays`, `attendance`, `leave`, `workflows`, `payroll`, `recruitment`, `performance`, `documents`, `notifications`, `analytics`); permissions mirror (`src/lib/auth/permissions.ts`); `AuthProvider`, `AuthGuard`, `SubscriptionProvider`; query keys in `src/lib/queries/keys.ts`; unit tests.
- F-007: `useReducedMotion` / `useMediaQuery` hooks; `src/app/[locale]/template.tsx`; `MotionConfig reducedMotion="user"`; CSS reduced-motion rules.
- F-008: Application shell — `src/lib/navigation.ts` (permission/feature-aware nav, active-path resolution, breadcrumb trails, search index), `src/components/layout/sidebar.tsx` (navy collapsible desktop sidebar with tooltips, mobile `Sheet` drawer, plan card), `topbar.tsx` (breadcrumbs, quick search trigger + `Cmd/Ctrl+K`, notifications popover, theme/locale switchers, org/plan context, user menu), `global-search.tsx`, `notifications-menu.tsx`, `user-menu.tsx`, `app-shell.tsx`, `shell-providers.tsx`; guarded `(app)/layout.tsx` + minimal `/dashboard` route; shell translations in `en`/`bn`/`hi`; navigation tests.

## Verification results (F-008)
- `npm run typecheck`: pass.
- `npm run lint`: pass.
- `npm run test`: pass (12 files, 65 tests).
- `npm run build`: pass (static params for `en`/`bn`/`hi`, `/dashboard` route built).
- Frontend dev server on `http://localhost:3000`; backend healthy on `http://localhost:5000/health`.

## Next tasks
- F-009: Public landing page with local optimized royalty-free imagery in `public/images`.
- F-010: Features, Pricing (live `GET /plans`, billing toggle), FAQ, About, Contact (no fake submit), marketing nav/footer.
- F-011: Metadata per locale, sitemap/robots, 404/error boundaries.
- F-012–F-016: Login, register, Google OAuth, password recovery/verification, onboarding, guards.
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
- Cookie-based auth only (`credentials: include`), no tokens in localStorage; single-flight refresh on 401; unauthorized event (`hr-cloud:unauthorized`) clears client state and redirects; backend remains security boundary.
- next-intl `[locale]` routing (always prefixed), Next 16 `src/proxy.ts`; root layout `src/app/[locale]/layout.tsx` wraps `NextIntlClientProvider` around `Providers`.
- shadcn-style primitives built on unified `radix-ui` namespace exports with HR Cloud tokens; deep navy sidebar brand anchor in both themes.
- TanStack Query for server state; React Hook Form + zod v4 for forms; Recharts for charts; Motion with reduced-motion support.
- Real API only: feature/permission denials render upgrade/access states; never fabricate metrics, endpoints or success responses.
