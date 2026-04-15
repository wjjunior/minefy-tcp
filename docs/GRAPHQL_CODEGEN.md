# GraphQL Code Generator - Type Sync

## Overview

This document describes the automatic type synchronization workflow between the backend GraphQL schema and the Next.js frontend.

## Structure

```
minefy-tcp/
├── platform/
│   └── src/
│       └── schema.gql          # GraphQL schema (auto-generated)
├── web/
│   ├── codegen.ts              # Codegen configuration
│   └── src/
│       └── generated/
│           ├── graphql.ts      # Generated types and hooks
│           └── schema.json     # Introspection schema
└── shared-types/
    ├── codegen.ts              # Codegen configuration
    └── src/
        ├── graphql.ts          # Base GraphQL types
        └── domain.ts           # Shared domain types
```

## Scripts

### Web (Frontend)

```bash
cd web

# Generate types once
npm run generate:types

# Generate types in watch mode (development)
npm run generate:types:watch

# Build includes automatic generation
npm run build
```

### Shared Types

```bash
cd shared-types

# Generate base GraphQL types
npm run generate:types

# Watch mode
npm run generate:types:watch
```

## Configuration

### Frontend (`web/codegen.ts`)

Generates:
- TypeScript types from the schema
- Operations (queries/mutations)
- Typed React Query hooks

### Shared Types (`shared-types/codegen.ts`)

Generates:
- Base types from the GraphQL schema
- Custom scalars

## Development Workflow

### 1. Backend Changes

When you change resolvers or types in the backend:

1. NestJS updates `platform/src/schema.gql` automatically
2. Commit the schema changes

### 2. Automatic Sync (Pre-commit)

The pre-commit hook detects schema changes and:

1. Regenerates types for `shared-types`
2. Regenerates types and hooks for `web`
3. Adds the generated files to the commit

### 3. Frontend Usage

Import the generated hooks:

```typescript
import { useGetUserQuery, useCreateUserMutation } from '@/generated/graphql';

function UserComponent({ userId }: { userId: string }) {
  const { data, loading, error } = useGetUserQuery({
    variables: { id: userId }
  });
  
  const [createUser] = useCreateUserMutation();
  
  // Types are inferred automatically!
}
```

## CI/CD

The frontend build includes automatic generation:

```json
{
  "scripts": {
    "build": "npm run generate:types && next build"
  }
}
```

## Troubleshooting

### Error: "Cannot find module '@/generated/graphql'"

Run:
```bash
cd web && npm run generate:types
```

### Error: "Schema file not found"

Check that the backend is running or that the `platform/src/schema.gql` file exists.

### Stale types

If the types don't reflect the latest changes:

1. Check that the schema has been updated
2. Regenerate manually: `npm run generate:types`
3. Restart the TypeScript server in your IDE

## Dependencies

### Frontend
- `@graphql-codegen/cli` - Codegen CLI
- `@graphql-codegen/typescript` - Type generator
- `@graphql-codegen/typescript-operations` - Typed operations
- `@graphql-codegen/typescript-react-query` - React Query hooks
- `@graphql-codegen/client-preset` - Client preset

### Shared Types
- `@graphql-codegen/cli` - Codegen CLI
- `@graphql-codegen/typescript` - Base type generator
