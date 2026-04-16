---
name: web-development
description: Use whenever working on the Next.js web dashboard for minefy-tcp — App Router pages, React components, TailwindCSS, Apollo Client, Leaflet maps, Recharts, GraphQL codegen, or Cypress E2E tests. Trigger on terms like "web", "Next.js", "dashboard", "Apollo", "App Router", "page", "component", "Cypress", "codegen".
---

# Web Development Patterns

## Stack

- Next.js 14 (App Router)
- React 18
- TypeScript (strict, no `any`)
- TailwindCSS for styling
- Apollo Client for GraphQL
- Leaflet for maps
- Recharts for charts
- Cypress for E2E

## Layout

```
web/
├── app/                    # App Router (routes)
│   ├── layout.tsx          # root layout
│   ├── page.tsx            # home
│   ├── admin/              # /admin/* routes
│   ├── alerts/
│   ├── dashboard/
│   ├── geofences/
│   └── settings/
├── components/ui/          # shared components
├── lib/                    # utilities
├── src/
│   └── generated/          # GraphQL codegen output (DO NOT EDIT)
├── cypress/                # E2E tests
├── public/                 # static assets
└── package.json
```

## Server vs Client Components (base rule)

- **Default = Server Component.** Use this unless you need browser hooks/events/state.
- Add `"use client"` at the top ONLY when you need:
  - `useState`, `useEffect`, React hooks
  - Event handlers (`onClick`, etc)
  - Browser APIs (`window`, `localStorage`)
  - Apollo Client hooks (`useQuery`, `useMutation`)

Server Components:
- Cannot use hooks
- Can fetch directly (await in body)
- Render on server → lighter initial HTML

## App Router conventions

| File | Purpose |
|---|---|
| `app/<route>/page.tsx` | Route page |
| `app/<route>/layout.tsx` | Subtree layout |
| `app/<route>/loading.tsx` | Loading UI |
| `app/<route>/error.tsx` | Error boundary |
| `app/<route>/not-found.tsx` | Custom 404 |

Do NOT use `pages/` (old Pages Router).

## GraphQL via codegen

**Types come from `web/src/generated/`. NEVER edit by hand.**

When platform changes the GraphQL schema:

```bash
cd web && npm run generate:types
```

Typical usage:

```typescript
"use client";
import { useGetDevicesQuery } from "@/src/generated/graphql";

export function DeviceList() {
  const { data, loading, error } = useGetDevicesQuery();
  // ...
}
```

If a codegen type is "wrong", the problem is in the platform schema — talk to platform-engineer, do NOT use `as any`.

## Apollo Client cache

- Cache normalizes by `__typename:id`. Ensure queries bring `id` for cacheable items.
- After mutation, update cache via:
  - `update` callback (preferred for precision)
  - `refetchQueries` (simpler, slower)
  - `awaitRefetchQueries: true` when UI depends on refetch before continuing

## Tailwind

- Use utility classes, no CSS modules or styled-components
- `tailwind.config.js` defines project theme — respect existing tokens
- Use `cn()` (or similar utility) to conditionally combine classes

## Leaflet / Recharts

- Leaflet only works client-side → map components are `"use client"` + dynamic import with `ssr: false`
- Recharts: ResponsiveContainer + specific components per chart type

```typescript
import dynamic from "next/dynamic";

const Map = dynamic(() => import("@/components/ui/Map"), { ssr: false });
```

## Cypress E2E

- Specs in `web/cypress/e2e/`
- For critical flows (login, device creation, main dashboard), maintain E2E coverage
- Custom commands in `web/cypress/support/commands.ts`

```bash
# Headless
cd web && npx cypress run

# Interactive
cd web && npx cypress open

# Specific spec
cd web && npx cypress run --spec cypress/e2e/login.cy.ts
```

## Quality gates

```bash
cd web && npx tsc --noEmit
cd web && npx next lint
cd web && npm run build
```

`npm run build` is part of the gate — do not skip. Build catches problems that tsc/lint miss (server/client boundary, etc).

## Common mistakes

- Editing `web/src/generated/` by hand (overwritten on next codegen)
- Using `as any` instead of fixing the schema
- Adding `"use client"` to a file that does not need it (loses SSR)
- Forgetting to update Apollo cache after mutation → UI shows stale data
- Importing client component in server component without dynamic import
- Breaking build with unused imports
- Using Pages Router instead of App Router

## Operation commands

```bash
# Dev
cd web && npm run dev

# Build
cd web && npm run build

# Codegen
cd web && npm run generate:types

# Lint
cd web && npx next lint
```
