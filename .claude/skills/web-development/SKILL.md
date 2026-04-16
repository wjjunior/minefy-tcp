---
name: web-development
description: Use whenever working on the Next.js web dashboard for minefy-tcp — App Router pages, React components, TailwindCSS, Apollo Client, Leaflet maps, Recharts, GraphQL codegen, or Cypress E2E tests. Trigger on terms like "web", "Next.js", "dashboard", "Apollo", "App Router", "page", "component", "Cypress", "codegen".
---

# Web Development Patterns

## Stack

- Next.js 14 (App Router)
- React 18
- TypeScript (strict, no `any`)
- TailwindCSS para estilo
- Apollo Client para GraphQL
- Leaflet para mapas
- Recharts para gráficos
- Cypress para E2E

## Layout

```
web/
├── app/                    # App Router (rotas)
│   ├── layout.tsx          # root layout
│   ├── page.tsx            # home
│   ├── admin/              # rotas /admin/*
│   ├── alerts/
│   ├── dashboard/
│   ├── geofences/
│   └── settings/
├── components/ui/          # componentes compartilhados
├── lib/                    # utilities
├── src/
│   └── generated/          # GraphQL codegen output (NÃO EDITAR)
├── cypress/                # E2E tests
├── public/                 # assets estáticos
└── package.json
```

## Server vs Client Components (regra base)

- **Default = Server Component.** Use isso a menos que precise de hooks/eventos/estado do browser.
- Adicione `"use client"` no topo SOMENTE quando precisa de:
  - `useState`, `useEffect`, hooks do React
  - Event handlers (`onClick`, etc)
  - APIs do browser (`window`, `localStorage`)
  - Apollo Client hooks (`useQuery`, `useMutation`)

Server Components:
- Não podem usar hooks
- Podem fazer fetch direto (await no body)
- Renderizam no servidor → HTML inicial mais leve

## App Router conventions

| Arquivo | Função |
|---|---|
| `app/<rota>/page.tsx` | Página da rota |
| `app/<rota>/layout.tsx` | Layout da subárvore |
| `app/<rota>/loading.tsx` | UI de loading |
| `app/<rota>/error.tsx` | Error boundary |
| `app/<rota>/not-found.tsx` | 404 customizado |

NÃO use `pages/` (Pages Router antigo).

## GraphQL via codegen

**Os tipos vêm de `web/src/generated/`. NUNCA editar à mão.**

Quando o platform muda o GraphQL schema:

```bash
cd web && npm run generate:types
```

Uso típico:

```typescript
"use client";
import { useGetDevicesQuery } from "@/src/generated/graphql";

export function DeviceList() {
  const { data, loading, error } = useGetDevicesQuery();
  // ...
}
```

Se um tipo do codegen está "errado", o problema é no schema do platform — fale com o platform-engineer, NÃO use `as any`.

## Apollo Client cache

- O cache normaliza por `__typename:id`. Garanta que queries trazem `id` para itens cacheáveis.
- Após mutation, atualize o cache via:
  - `update` callback (preferido para precisão)
  - `refetchQueries` (mais simples, mais lento)
  - `awaitRefetchQueries: true` quando UI depende do refetch antes de continuar

## Tailwind

- Use classes utility, sem CSS modules ou styled-components
- `tailwind.config.js` define theme do projeto — respeite tokens existentes
- Use `cn()` (ou utility similar) para condicionalmente combinar classes

## Leaflet / Recharts

- Leaflet só funciona client-side → componentes de mapa são `"use client"` + dynamic import com `ssr: false`
- Recharts: ResponsiveContainer + componentes específicos por tipo de gráfico

```typescript
import dynamic from "next/dynamic";

const Map = dynamic(() => import("@/components/ui/Map"), { ssr: false });
```

## Cypress E2E

- Specs em `web/cypress/e2e/`
- Para fluxos críticos (login, criação de device, dashboard principal), mantenha cobertura E2E
- Comandos customizados em `web/cypress/support/commands.ts`

```bash
# Headless
cd web && npx cypress run

# Interativo
cd web && npx cypress open

# Spec específico
cd web && npx cypress run --spec cypress/e2e/login.cy.ts
```

## Quality gates

```bash
cd web && npx tsc --noEmit
cd web && npx next lint
cd web && npm run build
```

`npm run build` é parte do gate — não pule. Build pega problemas que tsc/lint não pegam (server/client boundary, etc).

## Erros comuns

- Editar `web/src/generated/` à mão (sobrescrito no próximo codegen)
- Usar `as any` ao invés de consertar o schema
- Adicionar `"use client"` em arquivo que não precisa (perde SSR)
- Esquecer de atualizar Apollo cache após mutation → UI mostra dados velhos
- Importar componente client em server component sem ser via dynamic
- Quebrar build por imports não usados
- Usar Pages Router em vez de App Router

## Comandos de operação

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
