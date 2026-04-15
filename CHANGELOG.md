# Changelog — Minefy TCP

## Public-readiness pass — 2026-04-15

Targeted refactor to bring the repo to staff-level quality ahead of
opening it to the public. Every commit on this pass is green on
`tsc`, `jest`, `eslint`, `pytest`, `next lint`, and `next build`.

### Security / public-readiness
- Add MIT LICENSE; README badge and footer updated to match.
- Harden `docker-compose.yml`: JWT_SECRET and JWT_REFRESH_SECRET now
  fail-fast (`${VAR:?}`), CORS and NEXT_PUBLIC_API_URL defaults drop
  the hardcoded production VPS IP.
- Redact production VPS IP from `.env.example`, `scripts/deploy.sh`,
  and `docs/plans/*` — replaced with the `<VPS_IP>` placeholder.
- Rewrite `.gitignore` with proper Node / Python / IDE / secrets
  coverage.
- Remove tracked dev artifacts (`.kimi/` session logs, legacy
  `package-lock.json` / `yarn.lock`, `TECH_DEBT_SUMMARY.md`,
  `review-mny-112.md`), delete empty `src/ tests/ alembic/` shells at
  the repo root, and consolidate on `pnpm-lock.yaml`.

### Documentation
- Rewrite the README architecture diagram, feature matrix, project
  layout, API section (GraphQL-first), and roadmap to match reality
  (the web dashboard, alert engine, and Redis pub/sub are shipped,
  not "Fase 2"). Drop the legal-text contradiction and the fictional
  team list.
- Seed `docs/adr/` with five ADRs: monorepo layout, multi-tenancy via
  `AsyncLocalStorage`, parser auto-calibration, GraphQL-first API,
  async bulk-insert batch writer.
- Add `docs/ARCHITECTURE.md` — a reviewer tour of the system with an
  end-to-end request flow, file map per service, hot spots, and
  intentional tradeoffs.

### Ingestor (non-parser, TDD)
- Serialise `DatabaseWriter` device cache mutations with
  `asyncio.Lock`; steady-state cache-hit path remains lock-free.
- Bound the telemetry buffer (`MAX_BUFFER_SIZE`, default 5000) and
  emit a `telemetry_buffer_overflow` warning when oldest rows are
  dropped on persistent flush failure.
- Rewrite `DatabaseLogHandler.close_async` to cancel-and-gather the
  periodic task under a bounded wait, eliminating the cancel-then-
  flush race.
- Use `time.monotonic()` consistently in `FlespiValidator` (was
  mixing `asyncio.get_event_loop().time()` with monotonic
  elsewhere).
- Enforce a connection TTL (`CONNECTION_TTL`, default 600s) in the
  TCP handler. A device that dripped one byte every 119s could
  previously stay open forever; now each read is bounded by the
  remaining TTL and closes with a structured log.
- Fix a pre-existing baseline failure in `test_models.py`: add
  `raw_packet_samples` to `EXPECTED_TABLES`.

### Platform
- Replace `any` in all 16 `AdminService` CRUD method signatures with
  the existing `Admin*Input` / `Admin*FilterInput` types.
- Push `tenantId` into the initial `findOne` where-clause in
  `UsersService.resendInvite` (defensive → preventive tenant
  scoping). Replace `usedAt: null as any` with TypeORM `IsNull()`.
- Delete the 140-entry hardcoded `VALID_TIMEZONES` set in the
  operations resolver; delegate to `OperationsService.isValidTimezone`
  which uses `Intl.DateTimeFormat`. Add regression tests covering
  IANA zones that were missing from the legacy list.
- Type the Apollo GraphQL config (`ApolloDriverConfig`,
  `GraphQLFormattedError`, `GraphQLError` narrowing). Drop a dead
  `cors` field and an unconsumed dev-only `apollo.sandbox` cast.
- Delete the dead `devices.e2e-spec.ts` — it imported `supertest`
  which was never added to dependencies, so the file could never run
  and was the only source of residual tsc errors.

### Web
- Enable `typescript-operations` plugin in `codegen.ts`. Regenerate
  `src/generated/graphql.ts` (45 → 2297 lines). The `documents` glob
  is deliberately narrow until the platform schema snapshot is
  refreshed and the duplicate operation names (`GetVehicles`,
  `UpdateGeofence`, `GetGeofences`) are renamed; the comment in
  `codegen.ts` tracks the fix-up path.
- Remove four `as Record<string, any>` casts and a stray `as any` in
  dashboard/trips, admin/users, and useAlerts hooks; replace with
  typed `useQuery` / `useMutation` / `useSubscription` generics.
  Narrow `catch (err: any)` to `catch (err)` with
  `err instanceof Error`.
- Type the `SankeyChart` component with `d3-sankey` generics, removing
  four `as any` casts on the layout result.
- Add a client-side `RouteGuard` component consuming the existing
  `AuthContext` and wire it into admin, dashboard, alerts, geofences,
  and settings layouts. The dashboard layout previously had no auth
  check at all.

### CI
- Drop `|| true` from the four lint/test steps in
  `.github/workflows/build-and-test.yml`. Lint and test failures now
  block the build.

## [MNY-13] Sistema de Alertas - Notificações por Email e Webhook

### MNY-98: Notificações por Email ✅
**Status:** Implementado

**Funcionalidades:**
- Múltiplos provedores de email: SMTP, SendGrid, AWS SES
- Templates de email personalizáveis por operação e tipo de alerta
- Envio assíncrono via fila Bull/Redis
- Template HTML responsivo padrão
- API REST: `POST /api/alerts/notify/email`

**Arquivos:**
- `platform/src/alert-notifications/` — Módulo completo
- `platform/src/alert-notifications/email-providers.service.ts` — Provedores de email
- `platform/src/alert-notifications/processors/email.processor.ts` — Processador de fila
- `platform/src/alert-notifications/templates/alert-email.template.ts` — Template padrão

**Configuração:**
```bash
EMAIL_PROVIDER=smtp|sendgrid|ses
EMAIL_FROM_ADDRESS=alerts@minefy.io
SMTP_HOST=smtp.gmail.com
SENDGRID_API_KEY=SG.xxx
AWS_ACCESS_KEY_ID=...
```

### MNY-99: Notificações por Webhook ✅
**Status:** Implementado

**Funcionalidades:**
- Configuração de webhooks por operação
- Retry com exponential backoff (até 3 tentativas)
- Validação de assinatura HMAC-SHA256
- Registro de deliveries com status
- API REST: `POST /api/alerts/webhook`

**Arquivos:**
- `platform/src/alert-notifications/processors/webhook.processor.ts` — Processador com retry
- `platform/src/entities/webhook.entity.ts` — Entidade Webhook
- `platform/src/entities/webhook-delivery.entity.ts` — Entrega de webhooks
- `platform/src/migrations/1772489253914-CreateAlertNotificationTables.ts` — Migration

**Headers de segurança enviados:**
- `X-Minefy-Signature`: HMAC-SHA256 do payload
- `X-Minefy-Timestamp`: Timestamp da requisição
- `X-Minefy-Event-Type`: Tipo do evento

**Retry Policy:**
- Tentativa 1: Imediata
- Tentativa 2: 2s + jitter
- Tentativa 3: 4s + jitter
- Máximo delay: 1 hora

---

## [MNY-9] CAN Bus Parser, Bulk Insert & Device Auto-Registration

### MNY-77: Parser de tags CAN bus ✅
**Status:** Completo (já implementado)

Parsers implementados para tags CAN bus GalileoSky:
- **CAN_A0 (0xC0)**: Combustível usado desde fabricação (litros)
- **CAN_A1 (0xC1)**: Nível de combustível (%), temperatura líquido arrefecimento (°C), RPM do motor
- **CAN_B0 (0xD6)**: Odômetro do veículo (quilometragem)
- **CAN32BITR0 (0xD4)**: Tempo de operação do motor (segundos/horas)
- **CAN32BITR1 (0xD5)**: Nível de combustível do CAN-LOG (litros)
- **CAN8BITR0 (0xC4)**: Velocidade e indicador de marcha ré
- **CAN8BITR1 (0xC5)**: Status PTO (Power Take-Off)
- **CAN16BITRx (0xC8-0xCC)**: Registradores genéricos de 16 bits

**Arquivos:**
- `ingestor/src/protocol/tag_parsers.py` — Funções parse_can_*
- `ingestor/src/protocol/tags.py` — Mapeamento de tags CAN

### MNY-79: Persistência otimizada com bulk insert ✅
**Status:** Implementado

**Otimizações:**
1. **Bulk insert** usando `session.execute(Telemetry.__table__.insert(), bulk_data)`
2. **Agrupamento por device** para minimizar lookups de IMEI
3. **Performance melhorada** — insere todos os registros em uma única transação SQL

**Antes:**
```python
for row in rows_to_write:
    telemetry = Telemetry(...)
    session.add(telemetry)  # INSERT individual por row
```

**Depois:**
```python
bulk_data = [...]  # Lista de dicts
await session.execute(Telemetry.__table__.insert(), bulk_data)  # Bulk INSERT
```

**Arquivos modificados:**
- `ingestor/src/database/writer.py` — Método `flush()` otimizado

### MNY-80: Auto-registro de devices + logs estruturados ✅
**Status:** Implementado

**Melhorias:**
1. **Captura de metadata do protocolo**: `hardwareVersion`, `firmwareVersion`, `deviceIdentifier`
2. **Auto-registro** — devices são criados automaticamente ao receber primeira telemetria
3. **Atualização inteligente** — metadata do device é atualizada quando muda (ex: firmware upgrade)
4. **Logs estruturados** com eventos:
   - `device_auto_registered` — Quando novo device é criado
   - `device_metadata_updated` — Quando metadata muda

**Exemplo de log:**
```json
{
  "event": "device_auto_registered",
  "imei": "867959035419043",
  "device_id": 42,
  "hw_version": 12,
  "fw_version": 34,
  "device_identifier": 5678
}
```

**Arquivos modificados:**
- `ingestor/src/database/writer.py` — Método `_get_or_create_device()` melhorado

### Testes
- ✅ 77 testes passando
- Cobertura: parsers CAN, bulk insert, device registration
- Suite de regressão mantida

### Breaking Changes
Nenhum — mudanças são backward-compatible.

### Performance Esperada
- **Bulk insert**: ~10-100x mais rápido para batches grandes (depende do batch_size)
- **Device caching**: Reduz queries por device de N para 1 por batch
- **Logs estruturados**: Facilita debugging e monitoramento

### Próximos Passos
- [ ] Benchmark de performance (comparar antes/depois)
- [ ] Adicionar métricas (Prometheus) para flush time
- [ ] Alertas quando device desconhecido aparece
