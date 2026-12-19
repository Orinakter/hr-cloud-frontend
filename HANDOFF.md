# HANDOFF.md — HR Cloud Frontend

## Current task
- F-008 — Application shell (next). F-003 through F-007 are implemented and verified.

## Completed work
- F-001: Inspected frontend repo (`api.json`, `CODINGRULES.md`, `.env` names only), backend docs/routes/permissions/feature gates. Authored `AGENT.md`, `ROADMAP.md`, `HANDOFF.md`.
- F-002: Scaffolded Next.js 16.5.3 App Router + React 19.3.1 + TypeScript 5.9.3 + Tailwind v4 project, next-intl `[locale]` routing, providers, base catalogs, fonts, smoke test.
- F-003/F-004: Design system tokens in `src/app/globals.css` (official palette, light/dark, radii, shadows, chart colors, motion keyframes, reduced-motion media query); shared motion variants `src/lib/motion.ts`; `src/components/ui/*` primitives (button, badge, card, input/textarea/label, skeleton, separator, alert, checkbox, switch, select, dialog, alert-dialog, sheet, dropdown-menu, popover, tooltip, tabs, progress, avatar, accordion, table, sonner); `src/components/shared/*` (brand-logo, motion, empty-state, error-state, breadcrumbs, page-header, stat-card, pagination, data-table, confirm-dialog, search-input, form-field); theme switcher; component tests.
- F-005: `src/lib/i18n/config.ts`, `src/lib/utils/format.ts` (locale-aware dates/numbers/currency/rates/bytes/minutes/relative time/amount-cents conversions), `src/components/layout/locale-switcher.tsx` (preserves path + sets `NEXT_LOCALE` cookie, optional callback for backend sync), en/bn/hi catalogs kept in key parity by `tests/lib/i18n-catalog.test.ts`.
- F-006: `src/types/api.ts` full domain types derived from `api.json`; `src/lib/api/client.ts` (envelope parsing, `ApiError`/`NetworkError`, query serialization, `credentials: "include"`, single-flight `POST /auth/refresh` retry on 401 with unauthorized event, multipart `apiUpload` with progress); domain API modules in `src/lib/api/*` for auth, organization, users, plans/billing/platform, departments/designations, employees, shifts/holidays, attendance, leave, workflows, payroll, recruitment, performance, documents, notifications/audit, analytics/reports; `src/lib/auth/permissions.ts` mirroring backend permissions; `AuthProvider` (`src/lib/auth/auth-context.tsx`), `AuthGuard` (`src/lib/auth/auth-guard.tsx`), `SubscriptionProvider` (`src/lib/subscription/subscription-context.tsx`); query keys in `src/lib/queries/keys.ts`; unit tests for API client (envelope, errors, single-flight refresh, auth-exclusion), permissions/errors, auth context.
- F-007: `useReducedMotion` and `useMediaQuery` hooks, `src/app/[locale]/template.tsx` page transition; MotionConfig `reducedMotion="user"` and CSS reduced-motion rules.

## Latest commit
- See `git log -5`.

## Verification results
- `npm run typecheck`: pass.
- `npm run lint`: pass.
- `npm run test`: pass (11 files, 58 tests).
- `npm run build`: previously passed at F-002; re-run at F-008 milestone.
- Dev server at `http://localhost:3000`; backend reachable at `http://localhost:5000/health`.

## Next task
- F-008: app shell — `(app)/layout.tsx` with `AuthProvider` + `SubscriptionProvider` + `AuthGuard`, navy collapsible sidebar with grouped role/feature-aware nav + tooltips + mobile drawer, topbar with breadcrumbs, global search, notifications menu, theme/locale switchers, org/plan context, user menu.
- F-009–F-011: public marketing site pages + local imagery in `public/images`, metadata, 404/error, sitemap/robots.
- F-012–F-016: auth pages (login, register, Google OAuth, forgot/reset password, verify email, onboarding, guards).
- Then module pages F-017+ as listed in `ROADMAP.md`; grow `messages/{en,bn,hi}.json` per module keeping key parity.

## Blockers / constraints
- Free plan grants no `basic_reports`, `payroll`, `recruitment`, `performance`, `workflows`, `advanced_analytics`, `audit_logs`; live verification of paid modules needs a paid org subscription (Stripe webhook secret empty locally; verify via contract/tests + upgrade-state UX, mark live data verification BLOCKED).
- Platform owner not provisioned locally per backend docs; platform console verified via contract/tests unless credentials become available.
- SMTP unset on backend: verify-email/reset links/tokens only appear as dev tokens in non-production responses.
- Never print `.env` values/secrets. Frontend `.env` holds `NEXT_PUBLIC_API_BASE_URL` and `NEXT_PUBLIC_GOOGLE_CLIENT_ID` only.
- No backend endpoint for contact submissions, notification creation, roles/permissions CRUD, or password change; UI stays informational/uses documented reset flow.

## Important technical decisions
- Cookie-based auth only (`credentials: include`), no tokens in localStorage; single-flight refresh on 401; unauthorized event (`hr-cloud:unauthorized`) clears client state; backend remains security boundary.
- next-intl `[locale]` routing (`en` default, `bn`, `hi`, always prefixed) using Next 16 `src/proxy.ts`; root layout at `src/app/[locale]/layout.tsx` wraps `NextIntlClientProvider` around `Providers` (no second provider inside client code).
- shadcn-style primitives built on unified `radix-ui` namespace exports, restyled with HR Cloud tokens; deep navy sidebar brand anchor in both themes.
- TanStack Query for server state; React Hook Form + zod v4 for forms; Recharts for data viz; Motion for purposeful animation respecting reduced motion.
- Real API only: feature/permission denials render upgrade/access states; never fabricate metrics, endpoints or success responses.
