# Auth + RLS + RBAC Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement JWT authentication, row-level security tenant isolation, and role-based access control for the NestJS platform API.

**Architecture:** JWT access tokens (15min) + refresh tokens (7d) stored via Passport strategy; tenant isolation via AsyncLocalStorage middleware injected after JwtAuthGuard; RBAC enforced by a global RolesGuard that reads the JWT role claim.

**Tech Stack:** NestJS, @nestjs/jwt, @nestjs/passport, passport-jwt, bcrypt, AsyncLocalStorage (Node built-in)

---

## Task 1: Install dependencies

**Files:**
- Modify: `platform/package.json` (via npm install)

**Step 1: Install runtime packages**

```bash
cd /data/projects/minefy-tcp/platform
npm install @nestjs/passport @nestjs/jwt passport passport-jwt bcrypt
```

Expected: packages added to dependencies.

**Step 2: Install type definitions**

```bash
npm install --save-dev @types/passport-jwt @types/bcrypt
```

Expected: packages added to devDependencies.

**Step 3: Verify no build errors yet**

```bash
npm run build 2>&1 | tail -5
```

---

## Task 2: Auth DTOs

**Files:**
- Create: `platform/src/auth/dto/login.dto.ts`
- Create: `platform/src/auth/dto/auth-response.dto.ts`

**Step 1: Create login.dto.ts**

```typescript
import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(6)
  password!: string;
}
```

**Step 2: Create auth-response.dto.ts**

```typescript
export class AuthResponseDto {
  accessToken!: string;
  refreshToken!: string;
  expiresIn!: number; // seconds
}
```

---

## Task 3: JWT Strategy + Public decorator

**Files:**
- Create: `platform/src/auth/decorators/public.decorator.ts`
- Create: `platform/src/auth/jwt.strategy.ts`

**Step 1: Create public.decorator.ts**

```typescript
import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
```

**Step 2: Create jwt.strategy.ts**

```typescript
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

export interface JwtPayload {
  sub: number;
  tenantId: number | null;
  role: string;
  email: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('JWT_SECRET', 'change-me-in-production'),
    });
  }

  validate(payload: JwtPayload): JwtPayload {
    return payload;
  }
}
```

---

## Task 4: JwtAuthGuard

**Files:**
- Create: `platform/src/auth/jwt-auth.guard.ts`

**Step 1: Create jwt-auth.guard.ts**

```typescript
import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from './decorators/public.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;
    return super.canActivate(context);
  }

  handleRequest<TUser>(err: Error | null, user: TUser): TUser {
    if (err || !user) {
      throw err ?? new UnauthorizedException();
    }
    return user;
  }
}
```

---

## Task 5: AuthService

**Files:**
- Create: `platform/src/auth/auth.service.ts`

**Step 1: Create auth.service.ts**

```typescript
import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from '../entities/user.entity';
import { LoginDto } from './dto/login.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { JwtPayload } from './jwt.strategy';

const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_EXPIRY = '7d';
const ACCESS_TOKEN_SECONDS = 15 * 60;

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private userRepo: Repository<User>,
    private jwtService: JwtService,
    private config: ConfigService,
  ) {}

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const user = await this.userRepo.findOne({ where: { email: dto.email } });
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    return this.issueTokens(user);
  }

  async refresh(refreshToken: string): Promise<AuthResponseDto> {
    let payload: JwtPayload;
    try {
      payload = this.jwtService.verify<JwtPayload>(refreshToken, {
        secret: this.config.get<string>('JWT_REFRESH_SECRET', 'refresh-secret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const user = await this.userRepo.findOne({ where: { id: payload.sub } });
    if (!user) throw new UnauthorizedException('User not found');

    return this.issueTokens(user);
  }

  private issueTokens(user: User): AuthResponseDto {
    const payload: JwtPayload = {
      sub: user.id,
      tenantId: user.tenantId,
      role: user.role,
      email: user.email,
    };

    const accessToken = this.jwtService.sign(payload, {
      expiresIn: ACCESS_TOKEN_EXPIRY,
    });

    const refreshToken = this.jwtService.sign(payload, {
      secret: this.config.get<string>('JWT_REFRESH_SECRET', 'refresh-secret'),
      expiresIn: REFRESH_TOKEN_EXPIRY,
    });

    return { accessToken, refreshToken, expiresIn: ACCESS_TOKEN_SECONDS };
  }
}
```

---

## Task 6: AuthController

**Files:**
- Create: `platform/src/auth/auth.controller.ts`

**Step 1: Create auth.controller.ts**

```typescript
import { Body, Controller, Post } from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { Public } from './decorators/public.decorator';

class RefreshDto {
  refreshToken!: string;
}

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Public()
  @Post('login')
  login(@Body() dto: LoginDto): Promise<AuthResponseDto> {
    return this.authService.login(dto);
  }

  @Public()
  @Post('refresh')
  refresh(@Body() dto: RefreshDto): Promise<AuthResponseDto> {
    return this.authService.refresh(dto.refreshToken);
  }
}
```

---

## Task 7: AuthModule + register APP_GUARD in AppModule

**Files:**
- Create: `platform/src/auth/auth.module.ts`
- Modify: `platform/src/app.module.ts`

**Step 1: Create auth.module.ts**

```typescript
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { APP_GUARD } from '@nestjs/core';
import { User } from '../entities/user.entity';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './jwt.strategy';
import { JwtAuthGuard } from './jwt-auth.guard';

@Module({
  imports: [
    PassportModule,
    TypeOrmModule.forFeature([User]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET', 'change-me-in-production'),
        signOptions: { expiresIn: '15m' },
      }),
    }),
  ],
  providers: [
    AuthService,
    JwtStrategy,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
  controllers: [AuthController],
  exports: [AuthService],
})
export class AuthModule {}
```

**Step 2: Update app.module.ts to import AuthModule**

Add `import { AuthModule } from './auth/auth.module';` and `AuthModule` to the imports array.

**Step 3: Mark health endpoint as @Public()**

In `platform/src/health/health.controller.ts`, add `@Public()` to the GET /health handler.

**Step 4: Build to verify**

```bash
cd /data/projects/minefy-tcp/platform && npm run build 2>&1 | tail -20
```

Expected: no errors.

**Step 5: Commit**

```bash
cd /data/projects/minefy-tcp/platform && git add -A && git commit -m 'feat(platform): MNY-43 auth module JWT + Passport'
```

---

## Task 8: Tenant Context (RLS)

**Files:**
- Create: `platform/src/common/tenant/tenant.context.ts`
- Create: `platform/src/common/tenant/tenant.middleware.ts`
- Create: `platform/src/common/tenant/tenant.interceptor.ts`

**Step 1: Create tenant.context.ts**

```typescript
import { AsyncLocalStorage } from 'async_hooks';

export interface TenantContext {
  tenantId: number | null;
  isSuperAdmin: boolean;
}

export const tenantStorage = new AsyncLocalStorage<TenantContext>();

export function getTenantContext(): TenantContext | undefined {
  return tenantStorage.getStore();
}
```

**Step 2: Create tenant.middleware.ts**

```typescript
import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { tenantStorage, TenantContext } from './tenant.context';
import { JwtPayload } from '../../auth/jwt.strategy';
import { UserRole } from '../../entities/user.entity';

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction): void {
    const user = req.user as JwtPayload | undefined;

    const ctx: TenantContext = {
      tenantId: user?.tenantId ?? null,
      isSuperAdmin: user?.role === UserRole.SUPER_ADMIN,
    };

    tenantStorage.run(ctx, () => next());
  }
}
```

**Step 3: Create tenant.interceptor.ts**

```typescript
import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { Request } from 'express';
import { tenantStorage, TenantContext } from './tenant.context';
import { JwtPayload } from '../../auth/jwt.strategy';
import { UserRole } from '../../entities/user.entity';

@Injectable()
export class TenantInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<Request>();
    const user = req.user as JwtPayload | undefined;

    const ctx: TenantContext = {
      tenantId: user?.tenantId ?? null,
      isSuperAdmin: user?.role === UserRole.SUPER_ADMIN,
    };

    return new Observable((subscriber) => {
      tenantStorage.run(ctx, () => {
        next.handle().subscribe(subscriber);
      });
    });
  }
}
```

---

## Task 9: Tenant-aware TypeORM subscriber

**Files:**
- Create: `platform/src/common/tenant/tenant.subscriber.ts`

**Step 1: Create tenant.subscriber.ts**

This subscriber auto-injects `WHERE tenant_id = X` on load queries using a TypeORM EntitySubscriberInterface. Since TypeORM doesn't natively support RLS via subscribers on SELECT, we expose a helper that repositories can use.

```typescript
import { getTenantContext } from './tenant.context';

/**
 * Returns a TypeORM where clause fragment that enforces tenant isolation.
 * Super_admin bypasses the filter (returns empty object).
 *
 * Usage in a repository:
 *   const filter = tenantFilter();
 *   return this.repo.find({ where: { ...filter, ...otherConditions } });
 */
export function tenantFilter(): { tenantId?: number } {
  const ctx = getTenantContext();
  if (!ctx || ctx.isSuperAdmin) return {};
  if (ctx.tenantId === null) return { tenantId: undefined }; // unauthenticated – caller should reject
  return { tenantId: ctx.tenantId };
}
```

---

## Task 10: Register TenantMiddleware globally in AppModule

**Files:**
- Modify: `platform/src/app.module.ts`

**Step 1: Update AppModule to implement NestModule and apply TenantMiddleware**

```typescript
import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { TenantMiddleware } from './common/tenant/tenant.middleware';
// ... existing imports ...

@Module({ /* same */ })
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(TenantMiddleware).forRoutes('*');
  }
}
```

**Step 2: Build and commit**

```bash
cd /data/projects/minefy-tcp/platform
npm run build 2>&1 | tail -20
git add -A && git commit -m 'feat(platform): MNY-50 RLS tenant isolation'
```

---

## Task 11: RBAC – roles.enum.ts + roles.decorator.ts

**Files:**
- Create: `platform/src/common/rbac/roles.enum.ts`
- Create: `platform/src/common/rbac/roles.decorator.ts`

**Step 1: Create roles.enum.ts**

Re-export UserRole under a more convenient alias to avoid importing from entities:

```typescript
export { UserRole as Role } from '../../entities/user.entity';
```

**Step 2: Create roles.decorator.ts**

```typescript
import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../../entities/user.entity';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
```

---

## Task 12: RBAC – permissions.ts

**Files:**
- Create: `platform/src/common/rbac/permissions.ts`

**Step 1: Create permissions.ts**

```typescript
import { UserRole } from '../../entities/user.entity';

/**
 * Role hierarchy: higher index = more permissions.
 * Super_admin bypasses all checks.
 */
export const ROLE_HIERARCHY: Record<UserRole, number> = {
  [UserRole.SUPER_ADMIN]: 100,
  [UserRole.OWNER]: 80,
  [UserRole.ADMIN]: 60,
  [UserRole.OPERATOR]: 40,
  [UserRole.VIEWER]: 20,
};

export function hasMinRole(userRole: UserRole, minRole: UserRole): boolean {
  return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[minRole];
}
```

---

## Task 13: RBAC – roles.guard.ts

**Files:**
- Create: `platform/src/common/rbac/roles.guard.ts`

**Step 1: Create roles.guard.ts**

```typescript
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { UserRole } from '../../entities/user.entity';
import { ROLES_KEY } from './roles.decorator';
import { JwtPayload } from '../../auth/jwt.strategy';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles || requiredRoles.length === 0) return true;

    const req = context.switchToHttp().getRequest<Request>();
    const user = req.user as JwtPayload | undefined;

    if (!user) throw new ForbiddenException();

    if (user.role === UserRole.SUPER_ADMIN) return true;

    if (!requiredRoles.includes(user.role as UserRole)) {
      throw new ForbiddenException(
        `Required roles: ${requiredRoles.join(', ')}`,
      );
    }

    return true;
  }
}
```

---

## Task 14: RBAC – operation.guard.ts

**Files:**
- Create: `platform/src/common/rbac/operation.guard.ts`

**Step 1: Create operation.guard.ts**

This guard ensures OPERATOR and VIEWER roles can only access operations explicitly assigned to them via the `user_operations` table.

```typescript
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Request } from 'express';
import { User, UserRole } from '../../entities/user.entity';
import { JwtPayload } from '../../auth/jwt.strategy';

@Injectable()
export class OperationGuard implements CanActivate {
  constructor(
    @InjectRepository(User) private userRepo: Repository<User>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    const jwtUser = req.user as JwtPayload | undefined;

    if (!jwtUser) throw new ForbiddenException();

    // Roles above OPERATOR have unrestricted access
    if (
      jwtUser.role === UserRole.SUPER_ADMIN ||
      jwtUser.role === UserRole.OWNER ||
      jwtUser.role === UserRole.ADMIN
    ) {
      return true;
    }

    // OPERATOR/VIEWER: check operation assignment
    const operationId = Number(
      req.params['operationId'] ?? req.params['id'],
    );
    if (!operationId) return true; // no operation context – let route handle it

    const user = await this.userRepo.findOne({
      where: { id: jwtUser.sub },
      relations: ['operations'],
    });

    if (!user) throw new ForbiddenException();

    const hasAccess = user.operations.some((op) => op.id === operationId);
    if (!hasAccess) {
      throw new ForbiddenException('Not assigned to this operation');
    }

    return true;
  }
}
```

---

## Task 15: Register RolesGuard as APP_GUARD + export barrel

**Files:**
- Create: `platform/src/common/rbac/index.ts`
- Modify: `platform/src/auth/auth.module.ts` — add RolesGuard as APP_GUARD

**Step 1: Create index.ts barrel**

```typescript
export { Role } from './roles.enum';
export { Roles, ROLES_KEY } from './roles.decorator';
export { RolesGuard } from './roles.guard';
export { OperationGuard } from './operation.guard';
export { hasMinRole, ROLE_HIERARCHY } from './permissions';
```

**Step 2: Add RolesGuard as APP_GUARD in AuthModule providers**

```typescript
import { RolesGuard } from '../common/rbac/roles.guard';

// In providers array, add after JwtAuthGuard provider:
{
  provide: APP_GUARD,
  useClass: RolesGuard,
},
```

**Step 3: Build + commit**

```bash
cd /data/projects/minefy-tcp/platform
npm run build 2>&1 | tail -20
git add -A && git commit -m 'feat(platform): MNY-55 RBAC roles + permissions'
```

---

## Task 16: Final build verification

**Step 1: Full build**

```bash
cd /data/projects/minefy-tcp/platform && npm run build 2>&1
```

Expected: `Successfully compiled` with zero errors.
