# HANDOFF.md — HR Cloud Frontend

## Current task
- F-003 — Design tokens & themes (in progress). F-001 and F-002 are verified and committed.

## Completed work
- F-001: Inspected frontend repo (`api.json`, `CODINGRULES.md`, `.env` names only), backend docs/routes/permissions/feature gates. Authored `AGENT.md`, `ROADMAP.md`, `HANDOFF.md` (commit `8bf6651`).
- F-002: Scaffolded Next.js 16.5.3 App Router + React 19.3.1 + TypeScript 5.9.3 + Tailwind v4 project. Added `tsconfig.json`, `next.config.ts` (next-intl plugin), `postcss.config.mjs`, `eslint.config.mjs` (flat config, `no-explicit-any: error`), `vitest.config.mts` (jsdom 27), `src/providers/providers.tsx`, `src/components/ui/sonner.tsx`, `src/lib/api/errors.ts`, `src/lib/utils/{cn,env}.ts`, next-intl routing/navigation/request/proxy, base message catalogs with skip-link translation, root locale layout with Roboto + Manrope + Noto Sans Bengali + Noto Sans Devanagari via `next/font/google`, `public/favicon.svg`, and a smoke unit test.
- Dependency versions pinned in `package.json` / `package-lock.json` (692 packages). `eslint` pinned to 9.39.5 and `jsdom` to 27.4.0 for Node 24.11 engine compatibility.
- `api.json` committed as the versioned API contract.

## Latest commit
- See `git log -1` (F-002 scaffold commit).

## Verification results
- `npm run typecheck`: pass.
- `npm run lint`: pass.
- `npm run test`: pass (2 tests).
- `npm run build`: pass (Next.js 16.5.3 Turbopack, static `/en`, `/bn`, `/hi`).
- Dev server running at `http://localhost:3000` (returns 200 for `/en`); backend reachable at `http://localhost:5000/health`.
- Note: Next 16.5 dev/build generates root `AGENTS.md` (harness/upgrade notes) — committed to keep tree clean.

## Next task
- F-003: finalize design tokens/theming (already drafted in `src/app/globals.css`), motion variants (`src/lib/motion.ts`), verify theme switching and font rendering.
- F-004: UI primitives library (buttons, inputs, selects, dialogs, sheets, menus, tables, badges, etc.).
- F-005: i18n foundation + full message catalogs (grow per module; keep en/bn/hi key parity tested).
- F-006: API client, typed domain models, TanStack Query hooks and AuthProvider.

## Blockers / constraints
- Free plan grants no `basic_reports`, `payroll`, `recruitment`, `performance`, `workflows`, `advanced_analytics`, `audit_logs`; live verification of paid modules needs a paid org subscription (Stripe webhook secret empty locally; verify via contract/tests + upgrade-state UX, mark live data verification BLOCKED).
- Platform owner not provisioned locally per backend docs; platform console verified via contract/tests unless credentials become available.
- SMTP unset on backend: verify-email/reset links/tokens only appear as dev tokens in non-production responses.
- Never print `.env` values/secrets. Frontend `.env` holds `NEXT_PUBLIC_API_BASE_URL` and `NEXT_PUBLIC_GOOGLE_CLIENT_ID` only.

## Important technical decisions
- Cookie-based auth only (`credentials: include`), no tokens in localStorage; one single-flight refresh on 401 in the API client.
- next-intl `[locale]` routing (`en` default, `bn`, `hi`, always prefixed) using Next 16 `src/proxy.ts`. `resolveLocale` helper in `src/i18n/server.ts`.
- Root layout lives at `src/app/[locale]/layout.tsx` and wraps `<NextIntlClientProvider>` around `<Providers>`; client providers must not render a second provider.
- shadcn-style primitives built on unified `radix-ui` namespace exports (`Dialog`, `DropdownMenu`, `Tooltip.Provider`, etc.), restyled with HR Cloud tokens.
- Deep navy sidebar brand anchor (#142D4E) in both themes; content surfaces switch light/dark via `next-themes` class strategy.
- TanStack Query for server state; React Hook Form + zod v4 for forms; Recharts for data viz; Motion for purposeful animation respecting reduced motion.
- Real API only: feature/permission denials render upgrade/access states; never fabricate metrics, endpoints or success responses.
