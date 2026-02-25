# MNY-50 RLS + Tenant Isolation Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add transparent per-request tenant isolation using AsyncLocalStorage so all repository queries automatically scope to the authenticated user's tenant.

**Architecture:** A `TenantContext` (AsyncLocalStorage) stores `{tenantId, role}` per async context. A NestJS middleware populates it from `req.user` (set by JwtAuthGuard). An abstract `TenantBaseRepository<T>` overrides TypeORM's `find`, `findOne`, and `createQueryBuilder` to inject `WHERE tenant_id = :tenantId` automatically; `super_admin` users bypass the filter.

**Tech Stack:** NestJS middleware, Node.js `AsyncLocalStorage`, TypeORM `Repository<T>`, TypeScript generics.

---

### Task 1: Create tenant.context.ts

**Files:**
- Create: `platform/src/common/tenant/tenant.context.ts`

**Step 1: Create the file**

```typescript
import { AsyncLocalStorage } from 'async_hooks';

export interface TenantStore {
  tenantId: number | null;
  role: string;
}

const storage = new AsyncLocalStorage<TenantStore>();

export const TenantContext = {
  run<T>(store: TenantStore, fn: () => T): T {
    return storage.run(store, fn);
  },
  getTenantId(): number | null {
    return storage.getStore()?.tenantId ?? null;
  },
  getRole(): string | null {
    return storage.getStore()?.role ?? null;
  },
};
```

**Step 2: Verify TypeScript compiles**

Run: `cd platform && npx tsc --noEmit`
Expected: No errors for this file.

---

### Task 2: Create tenant.middleware.ts

**Files:**
- Create: `platform/src/common/tenant/tenant.middleware.ts`

**Context:** `req.user` is the `JwtPayload` object set by Passport's JWT strategy. Its shape is `{ sub, tenantId, role, email }`. Public routes (`@Public()`) still run the middleware but `req.user` will be undefined — we skip context in that case.

**Step 1: Create the file**

```typescript
import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { TenantContext } from './tenant.context';
import { JwtPayload } from '../../auth/jwt.strategy';

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  use(req: Request & { user?: JwtPayload }, _res: Response, next: NextFunction): void {
    const user = req.user;
    if (!user) {
      next();
      return;
    }
    TenantContext.run(
      { tenantId: user.tenantId, role: user.role },
      () => next(),
    );
  }
}
```

**Note:** `TenantContext.run(store, () => next())` ensures the AsyncLocalStorage store is active for the entire downstream async chain (controller, service, repository).

**Step 2: Verify TypeScript compiles**

Run: `cd platform && npx tsc --noEmit`
Expected: No errors.

---

### Task 3: Create tenant-base.repository.ts

**Files:**
- Create: `platform/src/common/tenant/tenant-base.repository.ts`

**Context:** TypeORM `Repository<T>` can be extended. We override three methods:
- `find` — adds `{ tenantId }` to `where` option
- `findOne` — same
- `createQueryBuilder` — appends `WHERE alias.tenant_id = :tenantId`

`super_admin` role bypasses the filter (they see all tenants). If the store is empty (middleware didn't run / public route) and role is not super_admin, we still apply the filter — `tenantId` will be `null`, making the query return nothing (safe default).

**Step 1: Create the file**

```typescript
import {
  Repository,
  FindManyOptions,
  FindOneOptions,
  ObjectLiteral,
  SelectQueryBuilder,
  QueryRunner,
} from 'typeorm';
import { TenantContext } from './tenant.context';

export abstract class TenantBaseRepository<
  Entity extends ObjectLiteral,
> extends Repository<Entity> {
  private isSuperAdmin(): boolean {
    return TenantContext.getRole() === 'super_admin';
  }

  override find(options?: FindManyOptions<Entity>): Promise<Entity[]> {
    if (this.isSuperAdmin()) return super.find(options);
    const tenantId = TenantContext.getTenantId();
    if (tenantId === null) return Promise.resolve([]);
    return super.find({
      ...options,
      where: { ...((options?.where as object) ?? {}), tenantId } as FindManyOptions<Entity>['where'],
    });
  }

  override findOne(
    options: FindOneOptions<Entity>,
  ): Promise<Entity | null> {
    if (this.isSuperAdmin()) return super.findOne(options);
    const tenantId = TenantContext.getTenantId();
    if (tenantId === null) return Promise.resolve(null);
    return super.findOne({
      ...options,
      where: { ...((options?.where as object) ?? {}), tenantId } as FindOneOptions<Entity>['where'],
    });
  }

  override createQueryBuilder(
    alias?: string,
    queryRunner?: QueryRunner,
  ): SelectQueryBuilder<Entity> {
    const qb = super.createQueryBuilder(alias, queryRunner);
    if (this.isSuperAdmin()) return qb;
    const tenantId = TenantContext.getTenantId();
    const col = `${alias ?? this.metadata.tableName}.tenant_id`;
    if (tenantId === null) return qb.andWhere('1=0');
    return qb.andWhere(`${col} = :tenantId`, { tenantId });
  }
}
```

**Step 2: Verify TypeScript compiles**

Run: `cd platform && npx tsc --noEmit`
Expected: No errors.

---

### Task 4: Create tenant.module.ts

**Files:**
- Create: `platform/src/common/tenant/tenant.module.ts`

**Step 1: Create the file**

```typescript
import { Module } from '@nestjs/common';
import { TenantMiddleware } from './tenant.middleware';

@Module({
  providers: [TenantMiddleware],
  exports: [TenantMiddleware],
})
export class TenantModule {}
```

**Step 2: Verify TypeScript compiles**

Run: `cd platform && npx tsc --noEmit`
Expected: No errors.

---

### Task 5: Update app.module.ts

**Files:**
- Modify: `platform/src/app.module.ts`

**Step 1: Add imports and implement NestModule**

Add to top imports:
```typescript
import { MiddlewareConsumer, NestModule } from '@nestjs/common';
import { TenantModule } from './common/tenant/tenant.module';
import { TenantMiddleware } from './common/tenant/tenant.middleware';
```

Change class signature:
```typescript
export class AppModule implements NestModule {
```

Add `TenantModule` to `imports` array in `@Module` decorator.

Add `configure` method inside the class:
```typescript
configure(consumer: MiddlewareConsumer): void {
  consumer.apply(TenantMiddleware).forRoutes('*');
}
```

**Step 2: Verify TypeScript compiles**

Run: `cd platform && npx tsc --noEmit`
Expected: No errors.

---

### Task 6: Build and commit

**Step 1: Run full build**

Run: `cd platform && npm run build`
Expected: Build succeeds with no errors.

**Step 2: Commit**

```bash
git add platform/src/common/tenant/ platform/src/app.module.ts
git commit -m "feat(platform): MNY-50 RLS tenant isolation"
```
