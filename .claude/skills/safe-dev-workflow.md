---
name: safe-dev-workflow
description: Use for any code change to ensure quality and safety
---

# Safe Development Workflow

## Step 1: Understand
- Read all relevant source files before changing anything
- Identify the scope of the change (ingestor/platform/web/shared-types)
- Check for existing tests covering this area

## Step 2: Implement
- Make changes incrementally
- Follow existing code patterns and conventions
- Respect module boundaries (NestJS modules, Python packages, Next.js app router)

## Step 3: Verify

Run quality gates for the affected component:

### Ingestor (Python)
- [ ] **Tests**: `cd ingestor && python -m pytest tests/ -v`
- [ ] **Type check**: verify no runtime type errors in changed files

### Platform (NestJS)
- [ ] **Type check**: `cd platform && npx tsc --noEmit`
- [ ] **Tests**: `cd platform && npx jest`
- [ ] **Lint**: `cd platform && npx eslint "{src,test}/**/*.ts" --fix`

### Web (Next.js)
- [ ] **Type check**: `cd web && npx tsc --noEmit`
- [ ] **Lint**: `cd web && npx next lint`
- [ ] **Build**: `cd web && npm run build`

### Monorepo-wide
- [ ] **Build all**: `pnpm -r build`
- [ ] **Test all**: `pnpm -r test`

## Step 4: Review
- Re-read the diff to catch mistakes
- Ensure no debug code or temporary changes remain
- Verify no secrets or credentials were introduced
