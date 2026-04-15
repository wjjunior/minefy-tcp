# Security Policy

## Supported versions

This repository is a personal portfolio project. Only the `main` branch
receives security fixes; older tags and feature branches are not
maintained.

## Reporting a vulnerability

If you discover a security vulnerability in `minefy-tcp`, please **do
not** open a public GitHub issue. Report it privately so it can be
addressed before disclosure:

- Open a [private security advisory](https://github.com/wjjunior/minefy-tcp/security/advisories/new)
  on GitHub, or
- Email the maintainer: see the `Maintainer` line in [README.md](README.md).

Please include:

- A short description of the issue and its impact
- Steps to reproduce (a minimal proof of concept is ideal)
- The affected commit SHA or version
- Any relevant logs or traces

The maintainer will acknowledge the report within 5 business days and
aim to ship a fix or mitigation within 30 days for high-severity
issues. You'll be credited in the fix commit unless you request
otherwise.

## Scope

In scope:

- `ingestor/` — TCP server, parser, database layer, Redis publisher
- `platform/` — NestJS GraphQL API, auth, multi-tenancy, alert engine
- `web/` — Next.js dashboard, Apollo client, auth flow
- `docker-compose.yml` and the CI workflows under `.github/`

Out of scope:

- Third-party dependencies (report upstream to the library maintainer)
- Deployment-specific misconfiguration of any self-hosted instance
- Historical commits or deleted branches — the public history is a
  snapshot rebuilt for review, and older commits may reference paths
  and patterns that have since been replaced

## Known hardening follow-ups

The repository is actively tracking these items — they are known and
do not need to be re-reported:

- Access tokens are stored in `localStorage`; migration to `httpOnly`
  cookies is required before a meaningful Next.js edge middleware
  auth gate can be added. Today's protection is a client-side
  `RouteGuard` component (see `web/app/admin/components/RouteGuard.tsx`).
- `platform/src/schema.gql` is a code-first snapshot that is not
  regenerated on every commit. Expanding the GraphQL codegen coverage
  on the web side requires refreshing the snapshot.
- Duplicate GraphQL operation names across the web hooks
  (`GetVehicles`, `UpdateGeofence`, `GetGeofences`) must be renamed
  before the codegen `documents` glob can be widened.
