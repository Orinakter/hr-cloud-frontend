# AGENT.md — HR Cloud Frontend

## Purpose
Frontend for **HR Cloud**, a premium, multi-tenant Human Resource Management SaaS for organizations and a platform operator. Covers the public website, authentication (email/password + Google OAuth), onboarding, executive dashboard, core HR, time & leave, payroll, recruitment, performance, documents, workflows, notifications, audit, reports, advanced analytics, subscription/billing, account settings and platform plan/subscription administration.

**Primary API reference:** `D:\projects\hr-cloud\hr-cloud-frontend\api.json` (OpenAPI 3.1, identical to backend `api.json`). Never invent endpoints, fields or responses. Backend is read-only for this workspace.

## Stack & exact dependency versions
Runtime: Node.js `v24.11.0` (engines `>=20.19`), npm `11.6.1`.

Production dependencies (`package.json`):
- `next@16.5.3` (App Router, Turbopack), `react@19.3.1`, `react-dom@19.3.1`
- `typescript@5.9.3` (dev)
- `tailwindcss@4.3.5`, `@tailwindcss/postcss@4.3.5` (dev)
- `radix-ui@1.9.1` (shadcn/ui primitives foundation, custom HR Cloud styling)
- `lucide-react@1.94.0`
- `@tanstack/react-query@5.108.9`
- `react-hook-form@7.94.0`, `zod@4.6.7`, `@hookform/resolvers@7.0.22`
- `next-intl@4.17.4` (locales `en`, `bn`, `hi`; `[locale]` routing + `src/proxy.ts`)
- `recharts@3.11.3`
- `motion@15.0.3`
- `next-themes@0.4.6`, `sonner@2.0.8`
- `class-variance-authority@0.7.1`, `clsx@2.1.1`, `tailwind-merge@3.7.3`

Dev/test:
- `eslint@10.17.0`, `eslint-config-next@16.5.3`
- `vitest@5.1.2`, `jsdom@31.3.0`, `@testing-library/react@16.3.3`, `@testing-library/dom@10.4.1`, `@testing-library/jest-dom@8.0.0`, `@testing-library/user-event@14.6.15`
- `@types/node@26.6.12`, `@types/react@19.3.4`, `@types/react-dom@19.3.0`

Lockfile: `package-lock.json`. Frontend has its own `node_modules`, `.env`, config and Git remote.

## Folder architecture
```
src/
  app/
    [locale]/
      (marketing)/           public website routes (/, /features, /pricing, /about, /contact, /faq)
      (auth)/                /login, /register, /forgot-password, /reset-password, /verify-email
      (app)/                 authenticated shell routes (dashboard, employees, ... platform)
      layout.tsx             root html/body, fonts, providers, NextIntlClientProvider
      not-found.tsx, error.tsx, [...rest]/page.tsx
    globals.css              Tailwind v4 + HR Cloud design tokens
  proxy.ts                   next-intl locale negotiation/proxy (Next 16 name for middleware)
  i18n/                      routing.ts, navigation.ts, request.ts, server.ts (locale resolution)
  components/
    ui/                      shadcn-style primitives customized to HR Cloud
    layout/                  sidebar, topbar, mobile nav, user menu, locale/theme switchers, search, notifications
    charts/                  Recharts wrappers with accessible chart frame, tooltips, legends
    marketing/               site header/footer, landing sections
    shared/                  reusable composed app components (page header, data table, feature gate, confirm dialog, ...)
  features/<module>/         module-specific components/hooks (dashboard, employees, attendance, leave, payroll, ...)
  lib/
    api/                     typed API functions per domain + client.ts (envelope, refresh, errors)
    queries/                 TanStack Query hooks per domain (queries.ts) + query-keys
    auth/                    permissions.ts, auth-context.tsx
    utils/                   cn, format, date, csv, errors, env
    hooks/                   reusable hooks (debounce, media query, reduced motion)
    navigation.ts            role/feature-aware nav config
    motion.ts                shared motion variants/transitions
  types/                     api.ts domain types derived from api.json
  test/                      vitest setup + render helpers
messages/{en,bn,hi}.json     full translation catalogs
public/                      local optimized images/brand assets (no hotlinking)
tests/                       unit/component/integration tests
```

## Component architecture & naming
- Server Components by default; `"use client"` only for interactivity, browser APIs, hooks, charts, forms.
- Pages compose feature components; no giant page files, no business logic in presentational UI.
- `components/ui/*` are generic primitives (kebab-case files, PascalCase exports). `components/shared/*` compose primitives. `features/<module>/components/*` are module-specific. One component per file.
- Path alias `@/*` → `src/*`. Imports grouped external → `@/` → relative.
- No `any`; no unsafe casts; use typed generics and narrowing. All external API responses typed in `src/types/api.ts`.
- Reuse `DataTable`, `PageHeader`, `StatCard`, `ChartFrame`, `FeatureGate`, `PermissionGate`, `ConfirmDialog`, `FormField`, `EmptyState`, `ErrorState`, `Pagination`.

## Design system & visual standards
Official HR Cloud palette (centralized CSS variables in `src/app/globals.css`, mapped through Tailwind v4 `@theme inline`):
- Brand: Midnight Navy `#142D4E`, Enterprise Blue `#247BA0`, Professional Teal `#16A085`, Deep Slate `#172B4D`. Raw brand tokens are exact and reserved for brand art/charts; use `brand-teal-ink` (`#0F766E` light / `#2DD4BF` dark) for teal text/icons and `brand-teal-strong` (`#0F766E`) for solid fills with white text.
- Light: bg `#F4F7FB`, surface `#FFFFFF`, secondary `#EDF2F7`, text `#172B4D`, muted text `#56667C`, subtle text `#5F6F85`, border `#E2E8F0`, muted `#EDF2F7`; primary `#217496` (hover `#1B6483`), ring `#217496`.
- Dark: bg `#0B1220`, surface `#111C2E`, secondary `#18263A`, text `#F1F5F9`, muted text `#A8B5C7`, subtle text `#90A2BA`, border `#27364B`; primary `#3FA3CF` (hover `#4AA8D1`) with light foreground `#06111F`.
- Semantic: success `#16A34A`, warning `#D97706`, danger `#DC2626`, info `#2563EB` (subtle surface + strong text/solid variants per theme; light status strong `#147A3A`/`#B05008`; solid status foregrounds use dark ink where needed to stay ≥ 4.5:1).
- Chart palette (fixed order): `#247BA0`, `#16A085`, `#6366F1`, `#8B5CF6`, `#F59E0B`, `#EC4899`, `#0EA5E9`.
- Typography: **Roboto** primary UI, **Manrope** headings/brand, **Noto Sans Bengali** and **Noto Sans Devanagari** for Bengali/Hindi via `next/font`. Tabular numbers for metrics/money.
- Tokens: spacing base 4px, radii 6/8/12/16px, soft layered elevation, 2px brand focus ring, z-index scale, motion durations/easing.
- App shell: deep navy sidebar (brand anchor) with grouped, role/feature-aware nav; collapsible with tooltips; mobile drawer. Light topbar with breadcrumbs, global search, notifications, theme/locale switchers, org context, avatar menu.
- Semantic colors only for status; no decorative gradients; restrained brand-tinted surfaces.
- Never hard-code hex colors in components; use semantic Tailwind utilities/tokens.
- Use locally downloaded royalty-free imagery in `public/images` via `next/image` (no remote hotlinking); alt text required.

## Theme & responsive rules
- Light/dark via `next-themes` `class` strategy; default system; persisted preference; both themes verified.
- Mobile-first; breakpoints: mobile `<640`, tablet `640–1023`, laptop `1024–1279`, desktop `1280–1535`, wide `≥1536`.
- Tables scroll horizontally with sticky-ish controls; filters wrap; dialogs/sheets full-width on mobile; charts responsive with fixed min heights.
- Sidebar collapses to drawer below `lg`; topbar remains accessible.

## Accessibility rules
- Semantic landmarks (`header`, `nav`, `main`, `footer`), skip-to-content link, one `h1` per page. Loading, error, and not-found states also render a single `main#main-content`.
- All controls keyboard reachable with visible `:focus-visible` ring; Radix primitives provide focus trapping/ARIA. Horizontal table scroll wrappers are keyboard focusable and labelled (as a `group` to avoid duplicate same-named landmarks alongside section regions).
- Icon-only buttons require `aria-label`; form fields require `<label>`, `aria-invalid`, `aria-describedby` for errors.
- Charts: `ChartFrame` supplies title/description, `role="img"` summary, and a visually hidden data table/list alternative.
- Contrast ≥ 4.5:1 for body, muted, subtle, and brand-ink text, and for status strong/foreground pairs across background/card/secondary surfaces; guard with `tests/lib/theme-contrast.test.ts`. Status badges use semantic subtle/foreground pairs; solid buttons use strong/ink tokens.
- Respect `prefers-reduced-motion`: `MotionConfig reducedMotion="user"`, CSS media query disabling animations, charts disable animation when reduced.

## Animation conventions
- Shared variants in `src/lib/motion.ts`: durations 0.16–0.35s, ease `[0.22, 1, 0.36, 1]`, stagger 0.04–0.06s.
- Use Motion sparingly: page/section entrance, staggered card reveal, dialogs/sheets, nav active indicator, toast transitions. Use CSS transitions for hover/press/focus, progress bars, skeleton shimmer.
- Never animate numeric values in ways that misrepresent data; KPI values render immediately (opacity/translate only).
- Charts use Recharts animation ≤600ms and only on mount/data change; disabled for reduced motion.

## API integration conventions
- Base URL: `NEXT_PUBLIC_API_BASE_URL` (default `http://localhost:5000/api/v1`). `fetch` always `credentials: "include"`; cookies are HttpOnly. Never store tokens in `localStorage`/state, never expose secrets.
- Success envelope `{ success, statusCode, message, code?, data, meta? }`; error envelope `{ success:false, statusCode, code, message, errors?, requestId? }`.
- `src/lib/api/client.ts` parses envelopes, throws `ApiError`, performs one single-flight `POST /auth/refresh` retry on `401` (except auth endpoints), emits unauthorized event when refresh fails.
- Pagination `page`/`limit` (max 100), response `meta: { page, limit, total, totalPages }`; server-side filters/sorts per endpoint; `GET /leave/balances/me` uses `{ total, count }` meta.
- TanStack Query for server state; mutations invalidate affected query keys and show localized toast; never fake success. Errors show backend `code`/localized message via `getErrorMessage`.
- Forms: React Hook Form + zod schemas mirroring api.json constraints; server validation errors remain authoritative.
- Uploads: `multipart/form-data` field `file`; XHR upload with progress for `/documents` and `/documents/avatar`, client size/type hints (backend authoritative). Downloads use `GET /documents/{id}/download` signed URL.
- Feature-gated endpoints (`403 FEATURE_NOT_AVAILABLE`) and permission failures (`403`) render professional upgrade/access states; never mask with mock data. If backend lacks data, show empty/unavailable state and mark roadmap item `BLOCKED` where relevant.
- Google OAuth: browser navigates to `${API_BASE}/auth/google?redirect=<locale path>`; backend sets state cookie, redirects to Google, then back to frontend with `?oauth=success|error&code=...`. Never trust client-side tokens.
- Stripe: use `POST /billing/checkout`, `POST /billing/portal`, `POST /billing/change-plan`, `POST /billing/cancel`, `POST /billing/resume`; redirect to returned Stripe-hosted URL; subscription state always re-read from `GET /subscription`. Never grant entitlements locally.

## Auth & state management
- Cookie-based auth (backend `accessToken`/`refreshToken` HttpOnly cookies). `AuthProvider` loads `GET /auth/me` (`user`, `permissions`, `organization`); `GET /subscription` supplies plan features/limits/usage.
- Protected layout `(app)` guards unauthenticated users → `/[locale]/login?next=...`; platform owner routes require `PLATFORM_OWNER`; backend remains the security boundary.
- Permissions strings mirror backend `src/config/permissions.ts` (e.g. `employee:read`, `leave:approve`). `can(permissions, PERM.X)` + `<PermissionGate>` + `<FeatureGate feature="payroll">`.
- Local UI state only for ephemeral UI (filters, dialogs, sidebar collapse); URL search params for list filters where practical; server state in TanStack Query.
- Platform owner has `platform:manage` only → dedicated `/[locale]/platform/*` console.

## Environment variables (names only; never print/commit values)
Existing in frontend `.env`:
- `NEXT_PUBLIC_API_BASE_URL`
- `NEXT_PUBLIC_GOOGLE_CLIENT_ID`

No secrets exist in the frontend. Do not add server secrets. Optional non-secret names if needed: `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SALES_EMAIL`.

## PowerShell commands
```powershell
cd D:\projects\hr-cloud\hr-cloud-frontend
npm install
npm run dev          # http://localhost:3000
npm run lint
npm run typecheck
npm run test
npm run build
npm run start
npm run smoke:api   # optional live API smoke; SMOKE_EMAIL/SMOKE_PASSWORD enable auth checks
```

## Git rules
Frontend repo only; conventional commits; push verified commits to `origin/main`; never force-push, never change remotes, never commit `.env`, `node_modules`, `.next`. Never modify backend files, env or Git config.
