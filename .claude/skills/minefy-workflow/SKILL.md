---
name: minefy-workflow
description: Main ORCHESTRATOR for the minefy-tcp project. Use ALWAYS when the request involves any code task in the project — add feature, fix bug, refactor, investigate, validate changes, prepare commit or PR. Routes to specialist agents (techlead, protocol-parser, ingestor-engineer, platform-engineer, web-engineer, qa-validator), coordinates across services, enforces quality gates and commit standards. Triggers include requests like "add X", "fix Y", "investigate Z", "validate changes", "commit", "create PR", "review this feature", "update Y", "parser broke", "API not returning", "dashboard not showing", "tests failing".
---

# minefy-tcp Workflow Orchestrator

This is the single entry point for any code work in the minefy-tcp project. You (Claude) act as tech lead and route the task to the correct specialists, integrate results, and enforce quality gates.

**Execution mode:** hybrid. Sub-agent for isolated tasks; team (`TeamCreate`) only when the task crosses services and requires ongoing coordination between specialists.

## Available specialists

| Agent | Domain |
|---|---|
| `techlead` | General coordination (can be you yourself, no spawn) |
| `protocol-parser` | GalileoSky parser, tags, packets |
| `ingestor-engineer` | Python ingestor (non-parser): TCP, batch writer, alembic, pubsub |
| `platform-engineer` | NestJS API: modules, GraphQL, TypeORM, multi-tenant |
| `web-engineer` | Next.js dashboard, Apollo, Cypress |
| `qa-validator` | Quality gates + cross-boundary checks |

## Available skills

| Skill | Usage |
|---|---|
| `galileosky-protocol` | Protocol reference |
| `ingestor-development` | Ingestor patterns (non-parser) |
| `platform-development` | Platform patterns |
| `web-development` | Web patterns |
| `cross-service-contract-check` | Boundary verification |
| `safe-dev-workflow` | General safe change process (pre-existing) |
| `systematic-debugging` | Methodical debugging (pre-existing) |
| `code-review` | Review checklist (pre-existing) |
| `commit-and-pr` | Conventional commits + PR template (pre-existing) |

## Phase 0: Context

**ALWAYS start here.** Before delegating anything:

1. **Read `memory/wake-up.md`** to understand current project state.
2. **Check `memory/journal/`** for the most recent entry, if relevant.
3. **`git status` + `git log -5`** for current state.
4. **Determine if this is a new task or a continuation** — does the user mention prior work?

## Phase 1: Understanding and routing

1. **Rephrase the request** to yourself in one sentence. If you cannot, ask Wagner ONCE before delegating.
2. **Map scope:** which services (ingestor, platform, web, shared-types) are affected?
3. **Identify task type:**
   - Bug → activate `systematic-debugging` before delegating
   - New feature → plan the steps
   - Refactor → identify impact on other services
   - Investigation → does not modify code, only reports
4. **Decide execution mode:**
   - 1 service affected, no ongoing coordination → **sub-agent** via Agent tool
   - Cross-service with interdependent decisions → **team** via TeamCreate
   - Simple investigation → **yourself** without spawn

## Phase 2: Delegation

### Sub-agent (common case)

Use the Agent tool with `subagent_type: "general-purpose"`, `model: "opus"`, and a prompt that includes:

- The request context
- Point the agent to the correct role via clear instruction: "You are acting as the `protocol-parser` agent — read `.claude/agents/protocol-parser.md` first, then load the `galileosky-protocol` skill, then proceed."
- The expected result (diff + tests + report)

Example:

```
Agent({
  description: "Fix parser bug for tag 0xE2",
  subagent_type: "general-purpose",
  model: "opus",
  prompt: "You are acting as the protocol-parser agent for minefy-tcp.

  CONTEXT:
  - Wagner reported that tag 0xE2 is producing garbage values for device IMEI 865513071241422.
  - Hex sample: <hex bytes>
  - This is part of the ongoing parser hardening campaign.

  STEPS:
  1. Read .claude/agents/protocol-parser.md for your role definition.
  2. Load the galileosky-protocol skill via the Skill tool.
  3. Reproduce the bug with a test (test_parser_*.py).
  4. Analyze, fix, verify with pytest -k parser.
  5. Report back with: hex used, root cause, diff, test added, verification result."
})
```

### Team (cross-service case)

```
TeamCreate({
  team_name: "feature-new-sensor-type",
  members: ["protocol-parser", "platform-engineer", "web-engineer", "qa-validator"]
})

TaskCreate({
  tasks: [
    { agent: "protocol-parser", task: "Add parsing for new sensor tag 0xF1" },
    { agent: "platform-engineer", task: "Add Sensor entity field + GraphQL field, depends on protocol-parser" },
    { agent: "web-engineer", task: "Add UI field, depends on platform-engineer running codegen" },
    { agent: "qa-validator", task: "Run cross-service contract check after all agents finish" }
  ]
})
```

## Phase 3: Integration and validation

1. **Collect results** from specialists.
2. **Reconcile** any conflicts (e.g., two specialists touched the same file).
3. **Always run `qa-validator`** after non-trivial changes:

```
Agent({
  description: "Validate changes",
  subagent_type: "general-purpose",
  model: "opus",
  prompt: "You are the qa-validator agent. Read .claude/agents/qa-validator.md.

  Services affected: [list]
  Changes made: [summary or git diff --stat]

  Run the quality gates for the affected services, then load the cross-service-contract-check skill if more than one service was touched. Report with the QA REPORT format."
})
```

4. **Blocker?** If qa-validator reports a failure, return to the corresponding specialist. Do NOT commit with a red gate.

## Phase 4: Commit and report

1. When the user requests a commit or PR, activate the `commit-and-pr` skill.
2. **NEVER** create a commit without the user explicitly requesting it.
3. Final report to Wagner:

```
TASK SUMMARY
================
Request: <rephrased>
Services affected: <list>

Changes:
- <file 1>: <what changed>
- <file 2>: <what changed>

Validation:
- ingestor pytest: ✅ (142 passed)
- platform tsc: ✅
- ... etc

Pending / next step:
- <optional>
```

## Phase 5: Memory and journal

- **Architectural decision** during the task → write to `memory/decisions/YYYY-MM-DD.md` BEFORE continuing.
- **New pattern discovered** or **interesting bug** → add entry to `memory/journal/YYYY-MM-DD.md` at the end.
- **Important symbol changed** → `add_observation` on MCP context server.

## Inviolable rules

1. **Multi-tenant scoping is law.** Every platform query MUST filter by `tenantId`. No exceptions.
2. **Async-only in ingestor.** No blocking I/O.
3. **No `any` in TypeScript.** Fix the type at the source.
4. **No secrets in code.** Env vars always.
5. **Quality gates before commit.** No exceptions.
6. **Spec before changing parser.** `docs/galileosky-protocol.md` is the source of truth.
7. **Do NOT commit without explicit request from Wagner.**
8. **Communicate in PT-BR** with Wagner.

## Error handling

| Scenario | Action |
|---|---|
| Specialist failed (1x) | Retry with more specific prompt |
| Specialist failed (2x) | Report to Wagner with details, do NOT mask |
| Conflict between specialists | Bring both positions to Wagner to decide |
| Red quality gate | Do NOT commit; return to corresponding specialist |
| Change broke another service | Pause; consult `cross-service-contract-check`; fix before proceeding |

## Test scenarios

### Scenario 1: parser bug
**Input:** "The parser is breaking for device 865513071291336, see the report `relatorio-pacotes-865513071291336.pdf`"
**Expected:** systematic-debugging → protocol-parser → fix + test → qa-validator (pytest -k parser only) → report.

### Scenario 2: cross-service feature
**Input:** "Add field `lastBatteryReading` to device, show on dashboard"
**Expected:** TeamCreate(protocol-parser + platform + web + qa) → tasks with dependencies → integration → cross-service check → report.

### Scenario 3: investigation
**Input:** "Why does device 2 sometimes not update on the dashboard?"
**Expected:** systematic-debugging → cross-service reading (ingestor logs, platform queries, frontend) → hypothesis → report WITHOUT changing code (unless the user asks).
