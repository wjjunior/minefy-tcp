# GraphQL Code Generator - Type Sync

## Overview

Este documento descreve o workflow de sincronização automática de types entre o schema GraphQL do backend e o frontend Next.js.

## Estrutura

```
minefy-tcp/
├── platform/
│   └── src/
│       └── schema.gql          # Schema GraphQL (gerado automaticamente)
├── web/
│   ├── codegen.ts              # Configuração do Codegen
│   └── src/
│       └── generated/
│           ├── graphql.ts      # Types e hooks gerados
│           └── schema.json     # Introspection schema
└── shared-types/
    ├── codegen.ts              # Configuração do Codegen
    └── src/
        ├── graphql.ts          # Types GraphQL base
        └── domain.ts           # Domain types compartilhados
```

## Scripts

### Web (Frontend)

```bash
cd web

# Gerar types uma vez
npm run generate:types

# Gerar types em modo watch (desenvolvimento)
npm run generate:types:watch

# Build inclui geração automática
npm run build
```

### Shared Types

```bash
cd shared-types

# Gerar types base do GraphQL
npm run generate:types

# Watch mode
npm run generate:types:watch
```

## Configuração

### Frontend (`web/codegen.ts`)

Gera:
- Types TypeScript do schema
- Operations (queries/mutations)
- React Query hooks tipados

### Shared Types (`shared-types/codegen.ts`)

Gera:
- Types base do schema GraphQL
- Scalars customizados

## Workflow de Desenvolvimento

### 1. Alterações no Backend

Quando você altera resolvers ou types no backend:

1. O NestJS atualiza `platform/src/schema.gql` automaticamente
2. Commite as mudanças do schema

### 2. Sincronização Automática (Pre-commit)

O hook pre-commit detecta mudanças no schema e:

1. Regenera types para `shared-types`
2. Regenera types e hooks para `web`
3. Adiciona os arquivos gerados ao commit

### 3. Uso no Frontend

Importe os hooks gerados:

```typescript
import { useGetUserQuery, useCreateUserMutation } from '@/generated/graphql';

function UserComponent({ userId }: { userId: string }) {
  const { data, loading, error } = useGetUserQuery({
    variables: { id: userId }
  });
  
  const [createUser] = useCreateUserMutation();
  
  // Types são inferidos automaticamente!
}
```

## CI/CD

O build do frontend inclui geração automática:

```json
{
  "scripts": {
    "build": "npm run generate:types && next build"
  }
}
```

## Troubleshooting

### Erro: "Cannot find module '@/generated/graphql'"

Execute:
```bash
cd web && npm run generate:types
```

### Erro: "Schema file not found"

Verifique se o backend está rodando ou se o arquivo `platform/src/schema.gql` existe.

### Types desatualizados

Se os types não refletem as mudanças mais recentes:

1. Verifique se o schema foi atualizado
2. Regenere manualmente: `npm run generate:types`
3. Reinicie o TypeScript server no IDE

## Dependências

### Frontend
- `@graphql-codegen/cli` - CLI do codegen
- `@graphql-codegen/typescript` - Gerador de types
- `@graphql-codegen/typescript-operations` - Operações tipadas
- `@graphql-codegen/typescript-react-query` - Hooks React Query
- `@graphql-codegen/client-preset` - Preset cliente

### Shared Types
- `@graphql-codegen/cli` - CLI do codegen
- `@graphql-codegen/typescript` - Gerador de types base
