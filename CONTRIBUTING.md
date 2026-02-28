# Contributing Guide - Minefy TCP

## Overview

This project uses a monorepo structure with shared types managed through the `@minefy/types` package.

## Project Structure

```
minefy-tcp/
├── shared-types/          # Shared TypeScript types (DTOs, Entities, Enums)
├── platform/              # NestJS backend API
├── web/                   # Next.js frontend
└── ingestor/              # TCP telemetry ingestor (Python)
```

## Shared Types Package (@minefy/types)

### Purpose

The `shared-types` package provides centralized TypeScript type definitions used by both backend and frontend:
- **Entities**: Database models (User, Operation, Vehicle, Device, etc.)
- **DTOs**: Data Transfer Objects (CreateOperationDto, UpdateVehicleDto, etc.)
- **Enums**: Shared enumerations (UserRole, OperationStatus, etc.)

### Adding New Types

1. **Create the type file** in `shared-types/src/types/`:
   ```bash
   # For an entity
   touch shared-types/src/types/my-entity.entity.ts
   
   # For a DTO
   touch shared-types/src/types/create-my-entity.dto.ts
   ```

2. **Export from index** in `shared-types/src/index.ts`:
   ```typescript
   export * from './types/my-entity.entity';
   export * from './types/create-my-entity.dto';
   ```

3. **Build and verify**:
   ```bash
   cd shared-types
   npm run build
   ```

4. **Use in backend** (`platform/src/...`):
   ```typescript
   import { MyEntity } from '@minefy/types/my-entity.entity';
   import { CreateMyEntityDto } from '@minefy/types/create-my-entity.dto';
   ```

5. **Use in frontend** (`web/src/...`):
   ```typescript
   import { MyEntity, CreateMyEntityDto } from '@minefy/types';
   ```

### Type Conventions

#### Entities
- Extend TypeORM decorators (@Entity, @Column, etc.)
- Use numeric primary keys (@PrimaryGeneratedColumn())
- Include temporal fields (@CreateDateColumn, @UpdateDateColumn)
- Example: See `shared-types/src/types/user.entity.ts`

#### DTOs
- Use class-validator decorators (@IsString, @IsEnum, etc.)
- Follow naming: `Create{Entity}Dto`, `Update{Entity}Dto`, `List{Entity}Dto`
- Make optional fields use @IsOptional() + the validator
- Example: See `shared-types/src/types/create-operation.dto.ts`

#### Enums
- Define enums inside entity files or separate enum files
- Use string values (not numeric)
- Example:
  ```typescript
  export enum UserRole {
    SUPER_ADMIN = 'super_admin',
    OWNER = 'owner',
    ADMIN = 'admin',
    OPERATOR = 'operator',
    VIEWER = 'viewer',
  }
  ```

### Backward Compatibility

When modifying shared types:
- **Never remove** fields from existing DTOs/Entities (breaks consumers)
- **Always use** @IsOptional() for new DTO fields
- **Always add** @Column({ nullable: true }) for new Entity fields
- Create new Dto variants instead of changing existing ones (e.g., UpdateOperationV2Dto)

### Building and Testing

```bash
# Build shared-types
cd shared-types && npm run build

# Verify backend compiles with new types
cd ../platform && npm run build

# Verify frontend compiles with new types
cd ../web && npm run build
```

## Backend Development

### Setup

```bash
cd platform
npm install
npm run start:dev
```

### Structure

```
platform/src/
├── app.module.ts          # Root module
├── main.ts                # Entry point
├── auth/                  # Authentication (JWT, Passport)
├── users/                 # User management
├── operations/            # Operations (fleet routes)
├── vehicles/              # Vehicle management
├── devices/               # IoT device management
├── websocket/             # Real-time telemetry (Socket.io)
├── common/
│   ├── tenant/            # Multi-tenancy context
│   └── rbac/              # Role-based access control
└── health/                # Health checks
```

### Using Shared Types

Always import from `@minefy/types`:
```typescript
import { Operation } from '@minefy/types/operation.entity';
import { CreateOperationDto } from '@minefy/types/create-operation.dto';
```

Do NOT create duplicate entity definitions locally.

### Testing

```bash
npm run test          # Run all tests
npm run test:load     # Load testing for WebSocket
```

## Frontend Development

### Setup

```bash
cd web
npm install
npm run dev
```

### GraphQL Code Generator

The frontend uses GraphQL Code Generator to automatically generate TypeScript types from the GraphQL schema.

#### Configuration

- **Config file**: `web/codegen.ts`
- **Schema location**: `platform/src/schema.gql`
- **Generated files**: `web/src/generated/graphql.ts`

#### Available Scripts

```bash
# Generate types once
cd web && npm run generate:types

# Generate types in watch mode (for development)
cd web && npm run generate:types:watch

# Build includes type generation automatically
npm run build
```

#### Using Generated Types

Import hooks and types from the generated files:
```typescript
import { useGetUserQuery, useCreateUserMutation } from '@/generated/graphql';

// Use typed React Query hooks
const { data, loading } = useGetUserQuery({ variables: { id: '123' } });
const [createUser] = useCreateUserMutation();
```

#### Workflow

1. **Update GraphQL schema** (backend changes types/resolvers)
2. **Regenerate types**: `cd web && npm run generate:types`
3. **Use generated hooks** in frontend components
4. **Commit generated files** along with component changes

### Using Shared Types

Import from `@minefy/types`:
```typescript
import { Operation, OperationStatus } from '@minefy/types';
```

## Code Quality

### TypeScript

- Enable strict mode in tsconfig.json
- No `any` types unless absolutely necessary
- Use explicit return types on functions

### Linting

```bash
# Backend
cd platform && npm run lint

# Fix automatically
cd platform && npm run lint -- --fix
```

## Committing

Follow conventional commits:
- `feat(MNY-XX): Add new operation status`
- `fix(MNY-XX): Resolve vehicle query N+1`
- `chore: update dependencies`
- `docs: add API documentation`

## PR Checklist

Before submitting a PR:
- [ ] Code follows project conventions
- [ ] Shared types exported from `@minefy/types`
- [ ] Backend compiles: `cd platform && npm run build`
- [ ] Frontend compiles: `cd web && npm run build`
- [ ] No breaking changes to existing types
- [ ] Tests pass (if applicable)
- [ ] CHANGELOG.md updated

## Questions?

Refer to existing code in:
- `shared-types/src/types/` — Type examples
- `platform/src/operations/` — Backend module example
- `platform/src/users/` — Multi-tenancy + RBAC example
