# HANDOFF.md — HR Cloud Frontend

## Current task
- F-015 — Onboarding wizard (organization profile, localization/work settings, plan selection) is next. F-001 through F-014 are implemented and verified.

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
- F-012: Login page — split-screen `AuthShell` (navy brand panel with product highlights/quote/stats, mobile brand header, theme + locale switchers, secure footer), `(auth)` route group with `AuthProvider`, `LoginForm` (RHF + zod localized validation, password visibility toggle, `useMutation` login via cookies, `reloadSession` then safe `next` redirect, OAuth query error alert, already-authenticated redirect), `GoogleOAuthButton` (backend `GET /auth/google?mode=json` then external redirect), localized auth error code mapping + network/fallback handling, `OAuthErrorNotice` banner in marketing layout for backend OAuth error redirects; `auth` + `meta.pages.login` catalogs in all three locales; unit + component tests (93 tests total).
- F-013: Register page — `RegisterForm` (name, email, organization name, password with visibility toggle + advisory 4-level `PasswordStrengthMeter`, workspace locale select, localized zod validation matching backend rules), `POST /auth/register` payload normalization (trimmed/lowercased email, trimmed names), `reloadSession` then redirect to `/onboarding` with validated `plan` query from pricing (`?plan=CODE`), localized `EMAIL_ALREADY_REGISTERED` handling with direct sign-in action, Google OAuth start forwarding validated organization name + plan-aware redirect, already-authenticated redirect; `auth.register`/`passwordStrength`/validation/error catalogs + `meta.pages.register` in all three locales; component tests (102 tests total).
- F-014: Password recovery & verification — `ForgotPasswordForm` (localized email validation, `POST /auth/forgot-password`, non-enumerating success panel, retry with different email), `ResetPasswordClient` (`?token`, missing/malformed/invalid-link states, password + confirm validation, strength meter, `POST /auth/reset-password`, backend `PASSWORD_RESET_TOKEN_INVALID` switches to invalid-link state, success → sign-in link), `VerifyEmailClient` (`?token` auto-verifies once via `POST /auth/verify-email`, verifying/success/invalid/retryable error states) with `ResendVerificationForm` (`POST /auth/resend-verification`, generic success notice, localized errors); `AuthStatusPanel` shared status card; localized catalogs + page metadata in all three locales; component tests (114 tests total).

## Verification results (F-014)
- `npm run typecheck`: pass.
- `npm run lint`: pass.
- `npm run test`: pass (18 files, 114 tests) including forgot/reset/verify/resend flows, invalid-token transitions, network errors and retry.
- `npm run build`: pass; forgot-password prerenders per locale; reset-password/verify-email dynamic routes built.
- Live dev server `http://localhost:3000`: all `/{en,bn,hi}/forgot-password`, `/{en,bn,hi}/reset-password`, `/{en,bn,hi}/verify-email` (incl. token query variants) return 200 with `noindex`.
- Live backend contract checks (non-mutating): unknown email forgot/resend return 200 `PASSWORD_RESET_EMAIL_SENT`/`EMAIL_VERIFICATION_SENT`; bogus reset/verify tokens return 400 `PASSWORD_RESET_TOKEN_INVALID`/`EMAIL_VERIFICATION_TOKEN_INVALID`.

## Next tasks
- F-015: Onboarding wizard (org profile, settings, plan selection) backed by real endpoints.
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
- Auth screens live under `[locale]/(auth)` wrapped in their own `AuthProvider` (root `Providers` remains global); login redirects only to sanitized locale-less internal paths (`resolvePostLoginPath`) and Google OAuth receives a locale-prefixed backend redirect target. Registration forwards only valid `/^[A-Z0-9_]{1,40}$/` plan codes to `/onboarding?plan=CODE`; paid entitlements are never granted client-side.
- Real API only: feature/permission denials render upgrade/access states; never fabricate metrics, endpoints or success responses.
- Marketing pages are server components; only interactive islands (header, pricing query, FAQ accordion, motion wrappers) are client components.
- Public plan prices use `formatCents` with the price's own currency from the API; billing-cycle toggle is UI state only.
