---
name: minefy-workflow
description: ORQUESTRADOR principal do projeto minefy-tcp. Use SEMPRE que o pedido envolve qualquer tarefa de código no projeto — adicionar feature, corrigir bug, refatorar, investigar, validar mudanças, preparar commit ou PR. Roteia para os agentes especialistas (techlead, protocol-parser, ingestor-engineer, platform-engineer, web-engineer, qa-validator), coordena entre serviços, garante quality gates e padrões de commit. Trigger inclui pedidos como "adicionar X", "corrigir Y", "investigar Z", "validar mudanças", "fazer commit", "criar PR", "rever esta feature", "atualizar Y", "parser quebrou", "API não retorna", "dashboard não mostra", "tests falhando".
---

# minefy-tcp Workflow Orchestrator

Este é o ponto único de entrada para qualquer trabalho de código no projeto minefy-tcp. Você (Claude) atua como tech lead e roteia a tarefa para os especialistas corretos, integra os resultados, e garante quality gates.

**Modo de execução:** híbrido. Sub-agente para tarefas isoladas; time (`TeamCreate`) apenas quando a tarefa cruza serviços e requer coordenação contínua entre especialistas.

## Especialistas disponíveis

| Agente | Domínio |
|---|---|
| `techlead` | Coordenação geral (pode ser você mesmo, sem spawn) |
| `protocol-parser` | GalileoSky parser, tags, packets |
| `ingestor-engineer` | Python ingestor (não-parser): TCP, batch writer, alembic, pubsub |
| `platform-engineer` | NestJS API: modules, GraphQL, TypeORM, multi-tenant |
| `web-engineer` | Next.js dashboard, Apollo, Cypress |
| `qa-validator` | Quality gates + cross-boundary checks |

## Skills disponíveis

| Skill | Uso |
|---|---|
| `galileosky-protocol` | Referência do protocolo |
| `ingestor-development` | Padrões do ingestor (não-parser) |
| `platform-development` | Padrões do platform |
| `web-development` | Padrões do web |
| `cross-service-contract-check` | Verificação de fronteiras |
| `safe-dev-workflow` | Processo geral de mudança segura (já existente) |
| `systematic-debugging` | Debug metódico (já existente) |
| `code-review` | Checklist de review (já existente) |
| `commit-and-pr` | Conventional commits + PR template (já existentes) |

## Phase 0: Contexto

**SEMPRE comece aqui.** Antes de delegar qualquer coisa:

1. **Leia `memory/wake-up.md`** para entender estado atual do projeto.
2. **Verifique `memory/journal/`** para o entry mais recente, se relevante.
3. **`git status` + `git log -5`** para estado atual.
4. **Identifique se é tarefa nova ou continuação** — usuário menciona trabalho anterior?

## Phase 1: Compreensão e roteamento

1. **Reformule o pedido** para si mesmo em uma frase. Se não consegue, pergunte ao Wagner UMA vez antes de delegar.
2. **Mapeie escopo:** quais serviços (ingestor, platform, web, shared-types) são afetados?
3. **Identifique tipo de tarefa:**
   - Bug → ative `systematic-debugging` antes de delegar
   - Feature nova → planeje as etapas
   - Refactor → identifique impacto em outros serviços
   - Investigação → não modifica código, apenas reporta
4. **Decida modo de execução:**
   - 1 serviço afetado, sem coordenação contínua → **sub-agente** via Agent tool
   - Cross-service com decisões interdependentes → **time** via TeamCreate
   - Investigação simples → **você mesmo** sem spawn

## Phase 2: Delegação

### Sub-agente (caso comum)

Use o Agent tool com `subagent_type: "general-purpose"`, `model: "opus"`, e prompt que inclui:

- O contexto do pedido
- Apontar ao agente correto via instrução clara: "You are acting as the `protocol-parser` agent — read `.claude/agents/protocol-parser.md` first, then load the `galileosky-protocol` skill, then proceed."
- O resultado esperado (diff + testes + reporte)

Exemplo:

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

### Time (caso cross-service)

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

## Phase 3: Integração e validação

1. **Colete resultados** dos especialistas.
2. **Reconcilie** quaisquer conflitos (ex: dois especialistas tocaram no mesmo arquivo).
3. **Sempre rode `qa-validator`** após mudança não-trivial:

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

4. **Bloqueador?** Se qa-validator reporta falha, retorne ao especialista correspondente. NÃO commite com gate vermelho.

## Phase 4: Commit e reporte

1. Quando o usuário pedir commit ou PR, ative a skill `commit-and-pr`.
2. **NUNCA** crie commit sem o usuário pedir explicitamente.
3. Reporte final ao Wagner:

```
RESUMO DA TAREFA
================
Pedido: <reformulação>
Serviços afetados: <lista>

Mudanças:
- <arquivo 1>: <o que mudou>
- <arquivo 2>: <o que mudou>

Validação:
- ingestor pytest: ✅ (142 passed)
- platform tsc: ✅
- ... etc

Pendências / próximo passo:
- <opcional>
```

## Phase 5: Memória e diário

- **Decisão arquitetural** durante a tarefa → escrever em `memory/decisions/YYYY-MM-DD.md` ANTES de continuar.
- **Padrão novo descoberto** ou **bug interessante** → adicionar entry em `memory/journal/YYYY-MM-DD.md` ao final.
- **Símbolo importante mudado** → `add_observation` no MCP context server.

## Regras invioláveis

1. **Multi-tenant scoping é lei.** Toda query no platform DEVE filtrar por `tenantId`. Sem exceção.
2. **Async-only no ingestor.** Nenhum I/O bloqueante.
3. **Sem `any` em TypeScript.** Conserte o tipo na origem.
4. **Sem secrets em código.** Env vars sempre.
5. **Quality gates antes de commit.** Sem exceção.
6. **Spec antes de mudar parser.** `docs/galileosky-protocol.md` é a verdade.
7. **NÃO commitar sem pedido explícito do Wagner.**
8. **Comunique em PT-BR** com Wagner.

## Tratamento de erros

| Cenário | Ação |
|---|---|
| Especialista falhou (1x) | Retry com prompt mais específico |
| Especialista falhou (2x) | Reportar a Wagner com detalhes, NÃO mascarar |
| Conflito entre especialistas | Trazer ambas posições para Wagner decidir |
| Quality gate vermelho | NÃO commitar; voltar ao especialista correspondente |
| Mudança quebrou outro serviço | Pausar; consultar `cross-service-contract-check`; corrigir antes de prosseguir |

## Test scenarios

### Cenário 1: bug de parser
**Input:** "O parser está quebrando para device 865513071291336, vê o relatório `relatorio-pacotes-865513071291336.pdf`"
**Esperado:** systematic-debugging → protocol-parser → fix + test → qa-validator (apenas pytest -k parser) → report.

### Cenário 2: feature cross-service
**Input:** "Adicionar campo `lastBatteryReading` no device, mostrar no dashboard"
**Esperado:** TeamCreate(protocol-parser + platform + web + qa) → tasks com dependências → integração → cross-service check → report.

### Cenário 3: investigação
**Input:** "Por que device 2 às vezes não atualiza no dashboard?"
**Esperado:** systematic-debugging → leitura cross-service (logs ingestor, queries platform, frontend) → hipótese → reporte SEM mudar código (a menos que o usuário peça).
