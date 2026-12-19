# HANDOFF.md — HR Cloud Frontend

## Current task
- F-001 — repository + API inspection and mandatory documentation baseline. In progress: docs written, dependency install running, next commit will mark F-001 DONE.

## Completed work
- Inspected frontend repo (only `.env`, `.gitignore`, `api.json`, `CODINGRULES.md` existed; branch `main`, remote `origin` → `github.com/Orinakter/hr-cloud-frontend.git`, initial commit `da46a07`).
- Read `CODINGRULES.md` fully; inspected frontend-root `api.json` (122 paths / 179 operations / 182 schemas, identical to backend `api.json`) and backend docs (`AGENT.md`, `ROADMAP.md`, `HANDOFF.md`), RBAC matrix, feature gates, routes, analytics/billing/auth services and seed plans.
- Created `AGENT.md`, `ROADMAP.md`, `HANDOFF.md`.
- Added frontend `package.json` with pinned, compatible dependency versions and expanded `.gitignore` (does not touch existing `.env`).

## Latest commit
- `da46a07` initial setup done (baseline before frontend work).

## Verification results
- Backend reachable at `http://localhost:5000/health` (200, development) — available for local integration checks.
- Node `v24.11.0`, npm `11.6.1`; registry reachable; package versions verified via npm.
- Frontend lint/typecheck/test/build not yet runnable (scaffold pending).

## Next task
- Complete F-001 commit/push, then F-002 scaffold & tooling (configs, env typing, scripts), then F-003+ design system and foundation.

## Blockers / constraints
- Free plan grants no `basic_reports`, `payroll`, `recruitment`, `performance`, `workflows`, `advanced_analytics`, `audit_logs`; live verification of those modules needs a paid org plan (Stripe test checkout or provisioned paid subscription) — not yet available.
- Platform owner not provisioned locally per backend docs; platform console verified via contract/tests unless credentials become available.
- SMTP unset on backend: verify-email/reset links/tokens only appear as dev tokens in non-production responses.
- `STRIPE_WEBHOOK_SECRET` empty locally per backend HANDOFF: real checkout completion/webhooks cannot be verified end-to-end here.

## Important technical decisions
- Cookie-based auth only (`credentials: include`), no tokens in localStorage; single-flight refresh on 401.
- next-intl `[locale]` routing (`en` default, `bn`, `hi`, always-prefixed) using Next 16 `src/proxy.ts` and `next/root-params`.
- shadcn-style primitives built on unified `radix-ui`, fully restyled with HR Cloud tokens; Tailwind v4 CSS variables.
- Deep navy sidebar as brand anchor in both themes; light/dark content surfaces via `next-themes`.
- TanStack Query for server state; React Hook Form + zod for forms; Recharts for data viz; Motion for purposeful animation.
- Real API only: feature/permission denials render upgrade/access states; no fabricated metrics or endpoints.
