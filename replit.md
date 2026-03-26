# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   └── api-server/         # Express API server
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts (single workspace package)
│   └── src/                # Individual .ts scripts, run via `pnpm --filter @workspace/scripts run <script>`
├── pnpm-workspace.yaml     # pnpm workspace (artifacts/*, lib/*, lib/integrations/*, scripts)
├── tsconfig.base.json      # Shared TS options (composite, bundler resolution, es2022)
├── tsconfig.json           # Root TS project references
└── package.json            # Root package with hoisted devDeps
```

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references. This means:

- **Always typecheck from the root** — run `pnpm run typecheck` (which runs `tsc --build --emitDeclarationOnly`). This builds the full dependency graph so that cross-package imports resolve correctly. Running `tsc` inside a single package will fail if its dependencies haven't been built yet.
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck; actual JS bundling is handled by esbuild/tsx/vite...etc, not `tsc`.
- **Project references** — when package A depends on package B, A's `tsconfig.json` must list B in its `references` array. `tsc --build` uses this to determine build order and skip up-to-date packages.

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages that define it
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references

## Packages

### `artifacts/api-server` (`@workspace/api-server`)

Express 5 API server. Routes live in `src/routes/` and use `@workspace/api-zod` for request and response validation and `@workspace/db` for persistence.

- Entry: `src/index.ts` — reads `PORT`, starts Express
- App setup: `src/app.ts` — mounts CORS, JSON/urlencoded parsing, routes at `/api`
- Routes: `src/routes/index.ts` mounts sub-routers; `src/routes/health.ts` exposes `GET /health` (full path: `/api/health`)
- Depends on: `@workspace/db`, `@workspace/api-zod`
- `pnpm --filter @workspace/api-server run dev` — run the dev server
- `pnpm --filter @workspace/api-server run build` — production esbuild bundle (`dist/index.cjs`)
- Build bundles an allowlist of deps (express, cors, pg, drizzle-orm, zod, etc.) and externalizes the rest

### `lib/db` (`@workspace/db`)

Database layer using Drizzle ORM with PostgreSQL. Exports a Drizzle client instance and schema models.

- `src/index.ts` — creates a `Pool` + Drizzle instance, exports schema
- `src/schema/index.ts` — barrel re-export of all models
- `src/schema/<modelname>.ts` — table definitions with `drizzle-zod` insert schemas (no models definitions exist right now)
- `drizzle.config.ts` — Drizzle Kit config (requires `DATABASE_URL`, automatically provided by Replit)
- Exports: `.` (pool, db, schema), `./schema` (schema only)

Production migrations are handled by Replit when publishing. In development, we just use `pnpm --filter @workspace/db run push`, and we fallback to `pnpm --filter @workspace/db run push-force`.

### `lib/api-spec` (`@workspace/api-spec`)

Owns the OpenAPI 3.1 spec (`openapi.yaml`) and the Orval config (`orval.config.ts`). Running codegen produces output into two sibling packages:

1. `lib/api-client-react/src/generated/` — React Query hooks + fetch client
2. `lib/api-zod/src/generated/` — Zod schemas

Run codegen: `pnpm --filter @workspace/api-spec run codegen`

### `lib/api-zod` (`@workspace/api-zod`)

Generated Zod schemas from the OpenAPI spec (e.g. `HealthCheckResponse`). Used by `api-server` for response validation.

### `lib/api-client-react` (`@workspace/api-client-react`)

Generated React Query hooks and fetch client from the OpenAPI spec (e.g. `useHealthCheck`, `healthCheck`).

## QuadTours Application

Multi-tenant ATV/quad bike tour management system. Supports multiple companies with isolated data.

### Features
- **Authentication**: JWT-based auth, company codes, 15-day free trial for new companies
- **Multi-tenant**: Each company's data is fully isolated via `companyId` FK on all tables
- **Companies & Users**: `companies` and `users` tables; roles: admin, guide, staff; admin created on register
- **User Management**: Full CRUD for company users via `/users` page; role assignment; activate/deactivate
- **Guide Assignment**: Reservations can have a guide assigned; shown in table and detail panel; "Guía no seleccionado" when none
- **Reservation Passengers**: `reservation_passengers` table; full CRUD via `/api/reservations/:id/passengers`; UI in detail panel with add/remove form for health insurance purposes; "Titular de la Reserva" label for the main client
- **Dashboard**: Redesigned (inspired by Donezo style) — 4 KPI cards (Tours hoy highlighted in primary, Reservas mes, Clientes nuevos, Ingresos mes), "Actividad Semanal" Recharts BarChart (7-day reservations, today highlighted in primary), "Próximo tour hoy" panel, "Últimas Reservas" list, caja status card, "Estado de Flota" moto list (available/in_use/maintenance). API: `/api/dashboard/stats` now returns weeklyReservations, upcomingToday, statusBreakdown, fleet, recentReservations. Note: maintenanceRecordsTable has no companyId — filter via JOIN with motosTable
- **Clients Module**: `clients` table (company_id, name, phone, email, documentType, documentNumber, birthDate, emergencyContact, emergencyPhone, notes). Dedup by documentNumber first, then phone. Auto-upserted when reservations are created (`upsertClient` in clients.ts, imported by reservations.ts and passengers.ts). Backfill SQL run for existing reservations/passengers. Page: /clients with search, stats, detail view + reservation history. Note: maintenanceRecordsTable has no companyId
- **Cash Register**: Open/close with 2-step close modal (balance per payment method + discrepancy summary)
- **Calendar**: LobbyPMS-style reservation panel
- **Modules**: Routes, Motos, Reservations, Alliances, Maintenance, Payment Methods, Business Settings, Users

### Auth Flow
1. User enters company code (lookup `/api/auth/lookup-company`)
2. User enters email + password for that company
3. JWT (30-day) stored in localStorage; wired to generated api-client via `setAuthTokenGetter`
4. Protected routes redirect to `/auth` when no valid token
5. Register tab creates new company + admin user with 15-day trial

### API Auth Middleware
`artifacts/api-server/src/middleware/auth.ts` — `requireAuth` middleware reads `Authorization: Bearer <jwt>`, decodes payload `{userId, companyId, role}`, attaches to `req.auth`.

### Key Files
- `artifacts/api-server/src/middleware/auth.ts` — JWT middleware
- `artifacts/api-server/src/routes/auth.ts` — register, login, lookup, /me
- `artifacts/quad-tours/src/contexts/AuthContext.tsx` — auth state, login/logout/register
- `artifacts/quad-tours/src/lib/auth-fetch.ts` — auth-aware fetch wrapper
- `artifacts/quad-tours/src/pages/auth.tsx` — login + register UI
- `lib/db/src/schema/companies.ts` — companies table
- `lib/db/src/schema/users.ts` — users table

### `scripts` (`@workspace/scripts`)

Utility scripts package. Each script is a `.ts` file in `src/` with a corresponding npm script in `package.json`. Run scripts via `pnpm --filter @workspace/scripts run <script>`. Scripts can import any workspace package (e.g., `@workspace/db`) by adding it as a dependency in `scripts/package.json`.
