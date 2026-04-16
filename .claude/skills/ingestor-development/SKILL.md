---
name: ingestor-development
description: Use whenever working on the Python ingestor service for minefy-tcp — async TCP server, SQLAlchemy/asyncpg, batch writer, Redis pub/sub, connection state, Alembic migrations, or any code in ingestor/ that is NOT protocol parsing. Trigger on terms like "ingestor", "TCP server", "batch writer", "alembic", "asyncio", "asyncpg", "pubsub", "connection state".
---

# Ingestor Development Patterns

## Stack

- Python 3.12
- `asyncio` event loop (uvloop opcional)
- SQLAlchemy 2.x async + `asyncpg`
- `redis.asyncio` para pub/sub
- Alembic para migrations
- pytest + pytest-asyncio para testes

## Layout

```
ingestor/
├── src/
│   ├── config.py        # Settings (pydantic-settings)
│   ├── main.py          # entry point — boot do server
│   ├── server/          # TCP server, connection_handler
│   ├── database/        # engine, session, batch_writer, models
│   ├── protocol/        # PARSER — não tocar aqui (ver protocol-parser)
│   ├── pubsub/          # Redis publisher
│   ├── state/           # connection state cache
│   ├── validation/      # data validators
│   └── utils/           # logging, helpers
├── tests/               # pytest
└── alembic/             # migrations
```

## Regra-mestre: ASYNC ONLY

ZERO I/O bloqueante no event loop. Tudo que faz I/O é `async`:
- DB → `AsyncSession` + `await session.execute(...)`
- Redis → `redis.asyncio`
- HTTP → `httpx.AsyncClient` (não `requests`)
- Sleep → `await asyncio.sleep()` (não `time.sleep`)

Se precisa rodar código bloqueante de biblioteca terceira: `await asyncio.to_thread(func, args)`.

## TCP Server pattern

- `asyncio.start_server` cria o listener
- Cada conexão = 1 task (`connection_handler`)
- Connection state vive em `state/` (dict ou cache TTL) indexado por IMEI (não por socket — devices reconectam)
- Reads são `await reader.read(N)` com timeout via `asyncio.wait_for`
- Sempre tratar `ConnectionResetError`, `IncompleteReadError`, `TimeoutError` separadamente

## Batch Writer pattern (HOT PATH)

Batch writer agrega registros e flush em lote para o DB. Mudanças aqui afetam throughput de toda a frota.

Princípios:
- **Tamanho do batch** vs **latência do flush** — trade-off explícito, configurável.
- **Backpressure**: se o DB está lento, fila não pode crescer infinitamente. Use `asyncio.Queue` com `maxsize`.
- **Erro em flush ≠ perder dados.** Reenfileire ou persista local.
- **Métricas**: contar inserts, falhas, tamanho médio do batch — exponha via log estruturado.

Antes de mudar o batch writer:
1. Leia o código completo
2. Identifique todos os produtores e o consumidor
3. Meça antes (se possível, com payloads sintéticos)
4. Mude
5. Meça depois

## SQLAlchemy async

```python
async with AsyncSessionLocal() as session:
    async with session.begin():
        result = await session.execute(stmt)
        rows = result.scalars().all()
```

- Use `async with session.begin()` para transações.
- NÃO faça `session.query()` (síncrono). Use `select()` + `session.execute()`.
- Lazy loading não funciona — use `selectinload()` ou `joinedload()` explícitos.

## Redis Pub/Sub

- Publisher é simples: `await redis.publish(channel, json.dumps(payload))`
- Subscribers ficam no platform (NestJS), não no ingestor
- Channels comuns: `telemetry.<tenantId>`, `events.<tenantId>` — confirmar com platform-engineer ao criar novos

## Alembic migrations

```bash
# Gerar
cd ingestor && alembic revision --autogenerate -m "descrição curta"

# Aplicar
cd ingestor && alembic upgrade head

# Reverter última
cd ingestor && alembic downgrade -1
```

Regras:
- Revise SEMPRE o SQL gerado — autogenerate erra com PostGIS, índices parciais, tipos custom
- Inclua `downgrade()` quando reversível for trivial
- NÃO renomeie colunas em produção sem estratégia de double-write
- Migrations precisam rodar sem dados perdidos — teste com cópia de produção quando possível

## Logging

- `INFO` = eventos significativos (conexão estabelecida, batch flushed N rows)
- `DEBUG` = detalhes (cada pacote, cada query)
- `WARNING` = recuperável (parsing falhou, retry programado)
- `ERROR` = falha não recuperável dentro de uma operação
- **NUNCA** logar payload completo, IMEI completo (ofuscar), JWT, secrets em INFO

## Testes

```bash
# Tudo
cd ingestor && python -m pytest tests/ -v

# Módulo específico
cd ingestor && python -m pytest tests/test_batch_writer.py -v

# Marker
cd ingestor && python -m pytest tests/ -v -m "not slow"
```

Padrões de teste:
- Use `pytest-asyncio` (`@pytest.mark.asyncio`)
- Mock o DB apenas em testes unitários — testes de integração devem usar Postgres real (memory diz: parser tests rodam local; integration tests dependem de stack)
- Fixtures async em `conftest.py`

## Erros comuns

- `requests.get` em handler async → bloqueia event loop, derruba throughput
- `time.sleep` no loop → idem
- Esquecer `await` (silencioso, retorna coroutine não consumida)
- Compartilhar `AsyncSession` entre tasks (não é thread-safe entre tasks concorrentes)
- Migration sem `downgrade` quando seria trivial
- Alembic autogenerate de PostGIS — muitas vezes precisa edição manual

## Comandos de operação

```bash
# Rodar local
cd ingestor && python -m src.main

# Rodar via docker
docker compose up -d ingestor

# Logs do ingestor
docker compose logs -f ingestor
```
