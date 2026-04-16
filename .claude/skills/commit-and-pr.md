---
name: commit-and-pr
description: Use when committing code or creating pull requests — enforces conventional commits and PR standards
---

# Commit and PR Workflow

## Conventional Commits

Format: `<type>(<scope>): <description>`

### Types
- `feat` — new feature
- `fix` — bug fix
- `refactor` — code restructuring without behavior change
- `chore` — maintenance, dependencies, config
- `style` — formatting, whitespace, semicolons
- `test` — adding or updating tests
- `perf` — performance improvement
- `ci` — CI/CD pipeline changes
- `docs` — documentation only

### Scopes (from project modules)
- `ingestor` — Python TCP ingestor service
- `platform` — NestJS API platform
- `web` — Next.js web dashboard
- `shared-types` — shared TypeScript types
- `parser` — Galileosky protocol parser
- `auth` — authentication/authorization
- `devices` — device management
- `telemetry` — telemetry data
- `geofences` — geofence management
- `alerts` — alert engine and rules
- `vehicles` — vehicle management
- `operations` — mining operations
- `db` — database, migrations, schemas
- `docker` — Docker and compose config
- `nginx` — reverse proxy config

### Rules
- Use imperative mood: "add feature" not "added feature"
- Lowercase first letter of description
- No period at the end
- Max 72 characters total
- NEVER include Co-Authored-By lines
- Body (optional): explain WHY, not WHAT

### Examples
```
feat(devices): add IMEI validation on registration
fix(parser): skip empty padding records in compressed packets
refactor(platform): extract tenant context into shared decorator
chore(docker): update PostGIS to 16-3.4
test(ingestor): add integration tests for batch writer
```

## Pull Request Template

```markdown
## Summary
Brief description of what this PR does and why.

### Changes
- Bullet list of specific changes made
- Group by component if touching multiple services

## Testing
- How the changes were tested
- Commands run, scenarios verified
- [ ] Ingestor tests pass
- [ ] Platform tests pass
- [ ] Web builds successfully
- [ ] Manual testing done (if applicable)

## Checklist
- [ ] Code follows existing patterns and conventions
- [ ] No secrets or credentials committed
- [ ] Database migrations included (if schema changed)
- [ ] Environment variables documented (if new ones added)
```
