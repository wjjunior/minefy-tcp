# 📜 GRIMÓRIO — minefy-tcp (Minefy Fleet Tracking Platform)

> **Versão:** 1.0.0
> **Data:** 2026-02-23
> **Autor:** Demiurge (Stakeholder Agent)
> **Aprovado por:** Wagner-sama
> **Status:** Todos os blocos aprovados — pronto para desenvolvimento

---

## 1. Visão Geral do Projeto

### 1.1 Nome
**Minefy** — Plataforma de Rastreamento Veicular e Gestão de Frotas

### 1.2 Objetivo
Sistema completo de rastreamento veicular em tempo real para empresas com múltiplas operações (minerações, fábricas, centros de distribuição). Recebe telemetria de dispositivos GPS GalileoSky via protocolo TCP proprietário, processa e distribui dados em tempo real, gera alertas inteligentes e apresenta tudo em um dashboard web interativo com mapa.

### 1.3 Problema que Resolve
- Falta de visibilidade sobre frotas em operações distribuídas geograficamente
- Impossibilidade de monitorar veículos em tempo real
- Ausência de alertas automáticos (velocidade, geocerca, combustível)
- Dificuldade de gerar relatórios operacionais de frota
- Necessidade de segregar dados entre múltiplas empresas (multi-tenant)

### 1.4 Público-Alvo
- Empresas de mineração com frotas de caminhões e máquinas
- Indústrias com operações fabris distribuídas
- Empresas de logística e transporte
- Integradores de telemetria veicular

### 1.5 Escala Esperada
- **Atual:** ~50 dispositivos simultâneos
- **Meta:** 100+ dispositivos
- **Volume estimado:** ~864.000 registros de telemetria/dia (100 devices × 10s interval)

### 1.6 Stack Tecnológica

| Camada | Tecnologia | Função |
|--------|-----------|--------|
| **Ingestor** | Python 3.12, asyncio, SQLAlchemy async, asyncpg | Recepção TCP, decodificação protocolo GalileoSky, persistência PG, publish Redis |
| **Platform** | NestJS, TypeScript, GraphQL, WebSocket | API, alertas, geocercas, auth, multi-tenancy, notificações |
| **Web** | Next.js 14+, React, Apollo Client, Leaflet/Mapbox | Dashboard interativo com mapa em tempo real |
| **Database** | PostgreSQL 16 + PostGIS | Persistência, queries geoespaciais |
| **Broker** | Redis 7 | Pub/Sub entre serviços, cache, sessions |
| **Infra** | Docker Compose | Orquestração local e produção |

---

## 2. Arquitetura

### 2.1 Visão Geral

```
Dispositivos GalileoSky (GPS/CAN bus)
        │
        ▼ (TCP porta 9281)
┌─────────────────┐
│   INGESTOR      │ Python 3.12 + asyncio
│   (ingestor/)   │
│                 │
│  • Recebe TCP   │         Redis Pub/Sub
│  • Decode proto │  ─────────────────────>  ┌─────────────────────┐
│  • Valida CRC   │   telemetry:received     │   PLATFORM          │
│  • Persiste PG  │   device:connected       │   (platform/)       │
│  • Publish Redis│   device:disconnected    │                     │
│                 │   device:registered      │  • GraphQL API      │
└────────┬────────┘                          │  • WebSocket RT     │
         │                                   │  • Alert Engine     │
         ▼                                   │  • Geocercas PostGIS│
┌─────────────────┐                          │  • Auth Multi-tenant│
│   PostgreSQL    │◄─────────────────────────│  • Notificações     │
│   + PostGIS     │                          └──────────┬──────────┘
└─────────────────┘                                     │
                                                        ▼
┌─────────────────┐                          ┌─────────────────────┐
│     Redis 7     │                          │   WEB               │
│  (Pub/Sub +     │                          │   (web/)            │
│   Cache)        │                          │                     │
└─────────────────┘                          │  • Next.js 14+      │
                                             │  • Mapa interativo  │
                                             │  • Real-time WS     │
                                             │  • Apollo GraphQL   │
                                             └─────────────────────┘
```

### 2.2 Estrutura do Monorepo

```
minefy-tcp/
├── docker-compose.yml
├── .env.example
├── README.md
├── docs/
│   └── GRIMOIRE.md              ← este documento
│
├── ingestor/                    ← Python 3.12
│   ├── src/
│   │   ├── config.py
│   │   ├── main.py
│   │   ├── database/
│   │   │   ├── engine.py
│   │   │   ├── models.py
│   │   │   └── writer.py
│   │   ├── protocol/
│   │   │   ├── crc.py
│   │   │   ├── tags.py
│   │   │   ├── ext_tags.py
│   │   │   ├── tag_parsers.py
│   │   │   └── packet_parser.py
│   │   ├── server/
│   │   │   ├── tcp_server.py
│   │   │   └── connection.py
│   │   └── utils/
│   │       └── logging.py
│   ├── tests/
│   ├── alembic/
│   ├── scripts/
│   │   └── simulate_device.py
│   ├── Dockerfile
│   └── pyproject.toml
│
├── platform/                    ← NestJS
│   ├── src/
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── tenant/
│   │   │   ├── contract/
│   │   │   ├── user/
│   │   │   ├── operation/
│   │   │   ├── device/
│   │   │   ├── vehicle/
│   │   │   ├── driver/          (Fase 2)
│   │   │   ├── telemetry/
│   │   │   ├── alert/
│   │   │   ├── geofence/
│   │   │   └── notification/
│   │   ├── graphql/
│   │   ├── websocket/
│   │   └── redis/
│   ├── test/
│   ├── Dockerfile
│   └── package.json
│
├── web/                         ← Next.js
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── lib/
│   │   └── hooks/
│   ├── public/
│   ├── Dockerfile
│   ├── next.config.js
│   └── package.json
│
└── shared/                      ← Schemas/types compartilhados
    └── events/                  ← Definição dos eventos Redis
```

### 2.3 Eventos Redis (Contrato entre serviços)

#### Canal: `telemetry:received`
```json
{
  "imei": "867959035419043",
  "deviceId": 42,
  "recordedAt": "2026-02-23T20:58:00Z",
  "position": { "lat": -23.55052, "lon": -46.63331 },
  "speed": 85.5,
  "direction": 180.0,
  "elevation": 850,
  "hdop": 1.2,
  "satellites": 8,
  "gpsValid": true,
  "fuelLevel": 72.3,
  "engineRpm": 2500,
  "coolantTemp": 88,
  "fuelUsed": 1204.5,
  "mileage": 45230.5,
  "ecoDrive": { "accel": 0.15, "brake": 0.08, "cornering": 0.12 }
}
```

#### Canal: `device:connected`
```json
{
  "imei": "867959035419043",
  "clientAddr": "192.168.1.100:54321",
  "connectedAt": "2026-02-23T20:58:00Z"
}
```

#### Canal: `device:disconnected`
```json
{
  "imei": "867959035419043",
  "clientAddr": "192.168.1.100:54321",
  "disconnectedAt": "2026-02-23T21:05:00Z",
  "packetsReceived": 342,
  "bytesReceived": 48576
}
```

#### Canal: `device:registered`
```json
{
  "imei": "867959035419043",
  "deviceId": 42,
  "registeredAt": "2026-02-23T20:58:00Z",
  "registrationStatus": "pending"
}
```

---

## 3. Personas e User Journeys

### 3.1 Personas

| Persona | Descrição | Acesso |
|---------|-----------|--------|
| **Super Admin** | Equipe Minefy. Gerencia todos os tenants, contratos, suporte | Cross-tenant, todas funcionalidades |
| **Owner** | Dono da empresa cliente. Configura tudo no seu tenant | Todas operações do tenant, configurações |
| **Admin** | Gerente de operações. Gerencia usuários e regras | Todas operações do tenant, config de alertas e usuários |
| **Operator** | Operador de sala de controle. Monitora frota em tempo real | Operações específicas, responde alertas |
| **Viewer** | Acesso somente leitura (cliente do tenant, auditor) | Operações específicas, apenas visualização |

### 3.2 User Journeys

#### Journey 1 — Operador monitora frota
1. Login → Dashboard principal
2. Seleciona operação "Mina Carajás Norte" no dropdown
3. Mapa exibe todos os veículos da operação com auto-zoom
4. Vê caminhão CAM-042 em vermelho (alerta de velocidade)
5. Clica no ícone → popup mostra detalhes (placa, velocidade, motorista)
6. Notificação sonora: novo alerta de geocerca
7. Abre tela de Alertas → reconhece alerta com nota
8. Volta ao mapa → monitora

#### Journey 2 — Admin configura nova operação
1. Login → Configurações → Operações
2. Cria operação "Fábrica Cubatão"
3. Acessa tela de Devices → ativa 5 devices pendentes vinculando a veículos
4. Acessa tela de Geocercas → desenha perímetro da fábrica
5. Acessa Configurações de Alertas → cria regra de velocidade (máx 40km/h)
6. Convida operador "João" com acesso apenas a esta operação

#### Journey 3 — Super Admin onboarda novo tenant
1. Login no painel Super Admin
2. Cria tenant "Mineradora XYZ" com CNPJ
3. Cria contrato com vigência e limites
4. Cria usuário owner para o tenant
5. Owner recebe email e configura sua empresa

---

## 4. Modelo de Dados

### 4.1 Diagrama de Entidades (ERD)

```
┌──────────────┐
│   Tenant     │
│              │ 1
│ id           │──────┐
│ name         │      │
│ cnpj         │      │ N
│ email        │  ┌───┴──────────┐
│ phone        │  │  Contract    │
│ logo         │  │              │
│ status       │  │ id           │
│ settings     │  │ tenant_id FK │
│ created_at   │  │ start_date   │
└──────┬───────┘  │ end_date     │
       │          │ retention_d  │
       │ 1        │ max_devices  │
       │          │ status       │
       │          └──────────────┘
       │
       │ N
┌──────┴───────┐
│  Operation   │
│              │ 1
│ id           │──────────────┐
│ tenant_id FK │              │
│ name         │              │
│ type         │              │ N
│ address      │          ┌───┴──────────┐
│ center_point │          │  Vehicle     │
│ area (geom)  │          │              │
│ timezone     │          │ id           │
│ status       │          │ operation_id │
│ settings     │          │ plate        │
└──────┬───────┘          │ model        │
       │                  │ year         │
       │ N                │ type         │
   ┌───┴──────────┐      │ color        │
   │  Geofence    │      │ chassis      │
   │              │      │ driver_id FK │
   │ id           │      │ device_id FK │
   │ operation_id │      │ status       │
   │ name         │      └──────────────┘
   │ type         │
   │ geometry     │
   │ color        │      ┌──────────────┐
   │ trigger_on   │      │   Device     │
   │ active_hours │      │              │
   │ status       │      │ id           │
   └──────────────┘      │ imei (unique)│
                         │ tenant_id FK │
       │ N               │ hw_version   │
   ┌───┴──────────┐      │ fw_version   │
   │  AlertRule   │      │ device_id    │
   │              │      │ reg_status   │
   │ id           │      │ first_seen   │
   │ operation_id │      │ last_seen    │
   │ type         │      │ is_active    │
   │ params (JSON)│      └──────────────┘
   │ vehicle_scope│
   │ channels     │
   │ active_hours │
   │ cooldown_min │      ┌──────────────┐
   │ status       │      │  Telemetry   │
   └──────────────┘      │              │
                         │ id           │
                         │ device_id FK │
                         │ recorded_at  │
                         │ received_at  │
                         │ position(geo)│
                         │ latitude     │
                         │ longitude    │
                         │ satellites   │
                         │ gps_valid    │
                         │ speed        │
                         │ direction    │
                         │ elevation    │
                         │ hdop         │
                         │ fuel_level   │
                         │ coolant_temp │
                         │ engine_rpm   │
                         │ fuel_used    │
                         │ mileage      │
                         │ eco_accel    │
                         │ eco_brake    │
                         │ eco_cornering│
                         │ extended_data│
                         │ raw_packet   │
                         └──────────────┘

┌──────────────┐      ┌──────────────────┐
│   User       │      │ user_operations  │
│              │ N:N  │                  │
│ id           │──────│ user_id FK       │
│ tenant_id FK │      │ operation_id FK  │
│ name         │      └──────────────────┘
│ email        │
│ password_hash│
│ role         │      ┌──────────────────┐
│ phone        │      │  AlertEvent      │
│ status       │      │                  │
│ last_login   │      │ id               │
└──────────────┘      │ alert_rule_id FK │
                      │ vehicle_id FK    │
┌──────────────┐      │ device_id FK     │
│   Driver     │      │ position (geo)   │
│  (Fase 2)    │      │ triggered_at     │
│              │      │ trigger_value    │
│ id           │      │ status           │
│ tenant_id FK │      │ resolved_by FK   │
│ name         │      │ resolved_at      │
│ cnh          │      │ notes            │
│ cnh_category │      └──────────────────┘
│ cnh_expiry   │
│ phone        │      ┌──────────────────┐
│ status       │      │ ConnectionLog    │
└──────────────┘      │                  │
                      │ id               │
                      │ device_id FK     │
                      │ client_addr      │
                      │ connected_at     │
                      │ disconnected_at  │
                      │ packets_received │
                      │ bytes_received   │
                      └──────────────────┘
```

### 4.2 Detalhamento das Entidades

#### Tenant (Empresa)
| Campo | Tipo | Obrigatório | Descrição |
|-------|------|-------------|-----------|
| id | Integer PK | auto | Identificador único |
| name | String(200) | sim | Nome da empresa |
| cnpj | String(14) | sim, unique | CNPJ sem formatação |
| email | String(255) | sim | Email principal |
| phone | String(20) | não | Telefone |
| logo | String(500) | não | URL do logo |
| status | Enum | sim | `active`, `suspended`, `cancelled` |
| settings | JSONB | não | Configurações (timezone, unidades, idioma) |
| created_at | DateTime TZ | auto | Data de criação |

#### Contract (Contrato)
| Campo | Tipo | Obrigatório | Descrição |
|-------|------|-------------|-----------|
| id | Integer PK | auto | Identificador único |
| tenant_id | Integer FK | sim | Referência ao tenant |
| start_date | Date | sim | Início do contrato |
| end_date | Date | não | Fim do contrato (null = indeterminado) |
| retention_days | Integer | sim | Dias para reter telemetria após fim |
| max_devices | Integer | sim | Limite de devices no contrato |
| status | Enum | sim | `active`, `expired`, `cancelled` |
| notes | Text | não | Observações |
| created_at | DateTime TZ | auto | Data de criação |

#### Operation (Operação/Planta)
| Campo | Tipo | Obrigatório | Descrição |
|-------|------|-------------|-----------|
| id | Integer PK | auto | Identificador único |
| tenant_id | Integer FK | sim | Referência ao tenant |
| name | String(200) | sim | Nome (ex: "Mina Carajás Norte") |
| type | Enum | sim | `mining`, `factory`, `distribution`, `other` |
| address | String(500) | não | Endereço textual |
| center_point | Geography(Point) | não | Coordenada central para mapa |
| area | Geography(Polygon) | não | Perímetro da operação |
| timezone | String(50) | sim | Fuso horário (ex: "America/Sao_Paulo") |
| status | Enum | sim | `active`, `inactive` |
| settings | JSONB | não | Config próprias (limites padrão de velocidade, etc.) |
| created_at | DateTime TZ | auto | Data de criação |

#### Vehicle (Veículo)
| Campo | Tipo | Obrigatório | Descrição |
|-------|------|-------------|-----------|
| id | Integer PK | auto | Identificador único |
| operation_id | Integer FK | sim | Operação à qual pertence |
| plate | String(10) | sim | Placa do veículo |
| model | String(100) | não | Modelo (ex: "Volvo FH 540") |
| year | SmallInt | não | Ano de fabricação |
| type | Enum | sim | `truck`, `car`, `motorcycle`, `machine`, `other` |
| color | String(30) | não | Cor |
| chassis | String(17) | não | Número do chassi |
| current_driver_id | Integer FK | não | Motorista atual (Fase 2) |
| current_device_id | Integer FK | não | Device GPS vinculado (unique) |
| status | Enum | sim | `active`, `maintenance`, `inactive` |
| created_at | DateTime TZ | auto | Data de criação |

#### Device (Dispositivo GPS)
| Campo | Tipo | Obrigatório | Descrição |
|-------|------|-------------|-----------|
| id | Integer PK | auto | Identificador único |
| imei | String(15) | sim, unique | IMEI do dispositivo |
| tenant_id | Integer FK | não | Tenant (null quando pending sem associação) |
| hw_version | SmallInt | não | Versão do hardware |
| fw_version | SmallInt | não | Versão do firmware |
| device_id | Integer | não | Identificador interno do dispositivo |
| registration_status | Enum | sim | `pending`, `active`, `suspended`, `decommissioned` |
| first_seen | DateTime TZ | auto | Primeira conexão |
| last_seen | DateTime TZ | auto | Última telemetria recebida |
| is_active | Boolean | sim | Se está recebendo dados |

#### User (Usuário)
| Campo | Tipo | Obrigatório | Descrição |
|-------|------|-------------|-----------|
| id | Integer PK | auto | Identificador único |
| tenant_id | Integer FK | não | Tenant (null para Super Admin) |
| name | String(200) | sim | Nome completo |
| email | String(255) | sim, unique | Email (usado para login) |
| password_hash | String(255) | sim | Senha com bcrypt |
| role | Enum | sim | `super_admin`, `owner`, `admin`, `operator`, `viewer` |
| phone | String(20) | não | Telefone |
| avatar | String(500) | não | URL do avatar |
| status | Enum | sim | `active`, `inactive`, `invited` |
| last_login | DateTime TZ | não | Último login |
| preferences | JSONB | não | Notificações, idioma, etc. |
| created_at | DateTime TZ | auto | Data de criação |

#### Geofence (Geocerca)
| Campo | Tipo | Obrigatório | Descrição |
|-------|------|-------------|-----------|
| id | Integer PK | auto | Identificador único |
| operation_id | Integer FK | sim | Operação à qual pertence |
| name | String(200) | sim | Nome (ex: "Área de Detonação") |
| type | Enum | sim | `polygon`, `circle` |
| geometry | Geography | sim | Polígono ou ponto+raio (PostGIS) |
| color | String(7) | sim | Cor hex para exibição no mapa |
| trigger_on | Enum | sim | `enter`, `exit`, `both` |
| active_hours | JSONB | não | Janela de horário ativo (null = sempre) |
| vehicle_ids | Integer[] | não | Veículos específicos (null = todos da operação) |
| status | Enum | sim | `active`, `inactive` |
| created_at | DateTime TZ | auto | Data de criação |

#### AlertRule (Regra de Alerta)
| Campo | Tipo | Obrigatório | Descrição |
|-------|------|-------------|-----------|
| id | Integer PK | auto | Identificador único |
| operation_id | Integer FK | sim | Operação à qual pertence |
| type | Enum | sim | `speed`, `geofence`, `offline`, `battery`, `fuel_drop`, `coolant` |
| params | JSONB | sim | Parâmetros (ex: `{"maxSpeed": 80}`) |
| vehicle_scope | Enum | sim | `all` ou `specific` |
| vehicle_ids | Integer[] | não | Se scope=specific, lista de veículos |
| channels | String[] | sim | Canais: `["in_app", "email", "webhook"]` |
| active_hours | JSONB | não | Janela de horário (null = sempre) |
| cooldown_min | Integer | sim | Minutos antes de repetir alerta (default 15) |
| status | Enum | sim | `active`, `paused` |
| created_at | DateTime TZ | auto | Data de criação |

#### AlertEvent (Evento de Alerta)
| Campo | Tipo | Obrigatório | Descrição |
|-------|------|-------------|-----------|
| id | BigInteger PK | auto | Identificador único |
| alert_rule_id | Integer FK | sim | Regra que disparou |
| vehicle_id | Integer FK | sim | Veículo que trigou |
| device_id | Integer FK | sim | Device que enviou a telemetria |
| position | Geography(Point) | sim | Posição GPS no momento do alerta |
| triggered_at | DateTime TZ | sim | Momento do disparo |
| trigger_value | String(100) | sim | Valor que causou (ex: "speed=125") |
| status | Enum | sim | `new`, `seen`, `acknowledged`, `resolved` |
| resolved_by | Integer FK | não | Usuário que resolveu |
| resolved_at | DateTime TZ | não | Data de resolução |
| notes | Text | não | Observações do operador |

#### Driver (Motorista) — Fase 2
| Campo | Tipo | Obrigatório | Descrição |
|-------|------|-------------|-----------|
| id | Integer PK | auto | Identificador único |
| tenant_id | Integer FK | sim | Tenant |
| name | String(200) | sim | Nome completo |
| cnh | String(11) | sim | Número da CNH |
| cnh_category | String(5) | sim | Categoria (A, B, C, D, E) |
| cnh_expiry | Date | sim | Validade da CNH |
| phone | String(20) | não | Telefone |
| status | Enum | sim | `active`, `inactive` |

#### Telemetry
| Campo | Tipo | Obrigatório | Descrição |
|-------|------|-------------|-----------|
| id | BigInteger PK | auto | Identificador único |
| device_id | Integer FK | sim | Device que enviou |
| recorded_at | DateTime TZ | sim | Timestamp do dispositivo |
| received_at | DateTime TZ | auto | Timestamp de recebimento |
| position | Geography(Point, 4326) | não | Posição geoespacial (PostGIS) |
| latitude | Float | não | Latitude (redundante para leitura rápida) |
| longitude | Float | não | Longitude (redundante para leitura rápida) |
| satellites | SmallInt | não | Satélites visíveis |
| gps_valid | Boolean | não | GPS com fix válido |
| speed | Float | não | Velocidade km/h |
| direction | Float | não | Direção em graus |
| elevation | Float | não | Altitude metros |
| hdop | Float | não | Precisão horizontal |
| fuel_level | Float | não | Nível combustível % |
| coolant_temp | Float | não | Temperatura líquido arrefecimento °C |
| engine_rpm | Integer | não | RPM do motor |
| fuel_used | Float | não | Combustível total consumido L |
| mileage | Float | não | Quilometragem total km |
| eco_accel | Float | não | Score aceleração (g) |
| eco_brake | Float | não | Score frenagem (g) |
| eco_cornering | Float | não | Score curvas (g) |
| extended_data | JSONB | não | Dados de tags extended |
| raw_packet | LargeBinary | não | Pacote binário original |

**Índices:**
- `(device_id, recorded_at DESC)` — queries de histórico
- GiST em `position` — queries geoespaciais
- `device_id` — FK lookup

#### ConnectionLog
| Campo | Tipo | Obrigatório | Descrição |
|-------|------|-------------|-----------|
| id | BigInteger PK | auto | Identificador único |
| device_id | Integer FK | não | Device (se identificado) |
| client_addr | String(45) | não | IP:porta do cliente |
| connected_at | DateTime TZ | auto | Momento da conexão |
| disconnected_at | DateTime TZ | não | Momento da desconexão |
| packets_received | Integer | sim | Pacotes recebidos nesta conexão |
| bytes_received | BigInteger | sim | Bytes recebidos nesta conexão |

---

## 5. Requisitos Funcionais

### Ingestor (Python)

| ID | Descrição | Critérios de Aceite | Prioridade |
|----|-----------|-------------------|-----------|
| RF001 | Receber conexões TCP de dispositivos GalileoSky na porta configurável | Aceitar múltiplas conexões simultâneas; timeout configurável; log de connect/disconnect | Must (MVP) |
| RF002 | Decodificar pacotes Main (0x01) com tags TLV standard | Extrair GPS, CAN bus, sensores, eco-drive de ~60 tags mapeadas | Must (MVP) |
| RF003 | Decodificar pacotes Comprimidos (0x08) com zlib | Descomprimir payload e reutilizar parser de tags existente | Must (MVP) |
| RF004 | Validar CRC-16 Modbus em todos os pacotes | Descartar pacotes com CRC inválido; logar warning | Must (MVP) |
| RF005 | Enviar ACK (0x02 + CRC) para cada pacote válido | ACK enviado imediatamente após parse bem-sucedido | Must (MVP) |
| RF006 | Persistir telemetria no PostgreSQL em batch | Buffer configurável (default 50 records ou 5s); retry em caso de falha | Must (MVP) |
| RF007 | Auto-registrar devices desconhecidos com status `pending` | Device criado ao receber primeiro pacote de IMEI novo | Must (MVP) |
| RF008 | Devices pending gravam telemetria normalmente | Não descartar dados de devices não ativados | Must (MVP) |
| RF009 | Atualizar `Device.last_seen` a cada flush | UPDATE no device com timestamp atual | Must (MVP) |
| RF010 | Atualizar `Device.hw_version` e `fw_version` | Gravar versões recebidas nos tags 0x01/0x02 | Should (MVP) |
| RF011 | Registrar ConnectionLog a cada connect/disconnect | Gravar IP, timestamps, packets e bytes recebidos | Must (MVP) |
| RF012 | Publicar eventos no Redis Pub/Sub | Canais: telemetry:received, device:connected, device:disconnected, device:registered | Must (MVP) |
| RF013 | Parsear extended tags (0xFE) relevantes | Combustível, localização, velocidade das extended tags | Should (MVP) |

### Platform (NestJS)

| ID | Descrição | Critérios de Aceite | Prioridade |
|----|-----------|-------------------|-----------|
| RF100 | Autenticação JWT (access + refresh token) | Login por email/senha; access token 15min; refresh 7d; bcrypt | Must (MVP) |
| RF101 | Isolamento multi-tenant via Guard | Toda query filtra por tenant_id do JWT; impossível acessar dados de outro tenant | Must (MVP) |
| RF102 | Roles: super_admin, owner, admin, operator, viewer | Permissões granulares por role conforme Seção 3.1 | Must (MVP) |
| RF103 | Permissão por operação | Usuários operator/viewer vinculados a operações específicas via user_operations | Must (MVP) |
| RF104 | CRUD de Tenants (Super Admin) | Criar, editar, suspender, cancelar tenants | Must (MVP) |
| RF105 | CRUD de Contratos (Super Admin) | Criar, editar contratos com datas e limites | Must (MVP) |
| RF106 | CRUD de Operações | Owner/Admin cria operações com nome, tipo, localização, timezone | Must (MVP) |
| RF107 | CRUD de Veículos | Criar veículo vinculado a operação com placa, modelo, tipo | Must (MVP) |
| RF108 | Ativar device (pending → active) | Vincular device a veículo e tenant; mudar status | Must (MVP) |
| RF109 | Suspender/Descomissionar device | Mudar status do device; desvincular veículo se necessário | Must (MVP) |
| RF110 | CRUD de Usuários do tenant | Owner/Admin convida por email; define role e operações | Must (MVP) |
| RF111 | Consumir Redis `telemetry:received` | Subscriber que processa cada telemetria recebida | Must (MVP) |
| RF112 | Alert Engine: avaliar regras a cada telemetria | Para cada telemetria, verificar todas as AlertRules ativas da operação | Must (MVP) |
| RF113 | Alerta de excesso de velocidade | Disparar quando `speed > AlertRule.params.maxSpeed` | Must (MVP) |
| RF114 | Alerta de device offline | Disparar quando device sem telemetria por X minutos (configurável) | Must (MVP) |
| RF115 | Alerta de bateria baixa | Disparar quando `batteryVoltage < limite` | Must (MVP) |
| RF116 | Alerta de queda de combustível | Disparar quando `fuelLevel` cai mais que X% em Y minutos | Must (MVP) |
| RF117 | Alerta de temperatura do motor | Disparar quando `coolantTemp > limite` | Must (MVP) |
| RF118 | Alerta de geocerca (entrada/saída) | Verificar `ST_Contains(geofence, position)` via PostGIS; disparar conforme trigger_on | Must (MVP) |
| RF119 | Cooldown de alertas | Não repetir mesmo tipo de alerta para mesmo veículo dentro do cooldown_min | Must (MVP) |
| RF120 | Persistir AlertEvent | Gravar cada alerta disparado com todos os dados contextuais | Must (MVP) |
| RF121 | CRUD de Geocercas | Criar polígono ou círculo via GeoJSON; vincular a operação | Must (MVP) |
| RF122 | CRUD de AlertRules | Criar regras configuráveis por tipo, params, veículos, canais, horário | Must (MVP) |
| RF123 | Notificação in-app via WebSocket | Enviar alerta para dashboards conectados em real-time | Must (MVP) |
| RF124 | Notificação por email | Enviar email quando alerta disparar (Resend ou SendGrid) | Must (MVP) |
| RF125 | Notificação por webhook | POST para URL configurada pelo tenant com payload do alerta | Must (MVP) |
| RF126 | GraphQL API completa | Queries, Mutations, Subscriptions conforme schema Seção 5.3 | Must (MVP) |
| RF127 | WebSocket para telemetria real-time | Subscriptions para posição de veículos com filtro por operação | Must (MVP) |
| RF128 | Replay de rota | Query de telemetria entre duas datas para um veículo, retorna pontos ordenados | Must (MVP) |
| RF129 | Cache de última posição no Redis | `device:{imei}:last` atualizado a cada telemetria para leitura instantânea | Should (MVP) |
| RF130 | CRUD de Motoristas | Criar, editar, vincular a veículo | Should (Fase 2) |
| RF131 | Notificação por WhatsApp | Integração Twilio ou Meta API | Should (Fase 2) |
| RF132 | Purge de dados por retenção | Job diário que deleta telemetria expirada conforme contrato | Should (Fase 2) |

### Web (Next.js)

| ID | Descrição | Critérios de Aceite | Prioridade |
|----|-----------|-------------------|-----------|
| RF200 | Tela de Login | Email + senha; "Esqueci minha senha" com reset por email | Must (MVP) |
| RF201 | Wizard de primeiro acesso | Configurar empresa, primeiro veículo, primeiro device | Must (MVP) |
| RF202 | Dashboard com mapa principal | Mapa do Brasil com veículos plotados em tempo real; atualização via WebSocket | Must (MVP) |
| RF203 | Seletor de Operação | Dropdown no header; filtra mapa + KPIs + alertas; persiste seleção no localStorage | Must (MVP) |
| RF204 | Auto-zoom bounding box | Calcular menor zoom que contém todos os veículos da operação; recalcular ao sair do bounds | Must (MVP) |
| RF205 | Zoom manual com "Recentrar" | Quando usuário faz zoom/pan manual, manter até clicar botão "Recentrar" | Must (MVP) |
| RF206 | Ícones de veículos por status | Verde=movimento, Amarelo=parado+ligado, Cinza=parado+desligado, Vermelho=alerta | Must (MVP) |
| RF207 | Popup de veículo no mapa | Click mostra placa, velocidade, motorista, último update | Must (MVP) |
| RF208 | Geocercas como overlays no mapa | Polígonos coloridos com transparência sobre o mapa | Must (MVP) |
| RF209 | KPIs sidebar | Veículos online/offline, alertas abertos, km total hoje | Must (MVP) |
| RF210 | Lista de alertas recentes no dashboard | Últimos alertas com link para tela de alertas | Must (MVP) |
| RF211 | Tela de Veículos | Lista com filtros; detalhe com mapa individual + gráficos + histórico | Must (MVP) |
| RF212 | Replay de rota no mapa | Selecionar período; animar veículo percorrendo a rota no mapa | Must (MVP) |
| RF213 | Tela de Alertas | Lista com filtros por tipo/status/veículo/período; ações: ver/reconhecer/resolver | Must (MVP) |
| RF214 | Som de notificação | Tocar som no browser quando alerta novo chega (configurável on/off) | Must (MVP) |
| RF215 | Tela de Geocercas | Mapa com ferramentas de desenho (polígono, círculo); CRUD inline | Must (MVP) |
| RF216 | Tela de Devices | Lista com status; CTA "Ativar" para devices pending; health monitor | Must (MVP) |
| RF217 | Tela de Configurações | Usuários, regras de alerta, notificações, dados da empresa, contrato | Must (MVP) |
| RF218 | Relatório de km rodados | Total por veículo/período; exportação PDF/CSV | Must (MVP) |
| RF219 | Relatório de alertas | Quantidade por tipo/veículo/período; exportação PDF/CSV | Must (MVP) |
| RF220 | Relatórios avançados | Velocidade, consumo, tempo parado, eco score, geocercas | Should (Fase 2) |
| RF221 | Painel Super Admin | Lista de tenants, métricas, criar/suspender tenants, health do sistema | Should (Fase 2) |
| RF222 | Visão "Todas as Operações" | Mapa com clusters por operação; comparativo entre operações | Should (Fase 2) |

### 5.3 GraphQL Schema

```graphql
type Query {
  # Auth
  me: User!

  # Tenant
  tenant: Tenant!

  # Operations
  operations: [Operation!]!
  operation(id: ID!): Operation!

  # Devices
  devices(filter: DeviceFilter): [Device!]!
  device(id: ID!): Device!

  # Vehicles
  vehicles(operationId: ID!, filter: VehicleFilter): [Vehicle!]!
  vehicle(id: ID!): Vehicle!

  # Telemetry
  telemetryHistory(deviceId: ID!, from: DateTime!, to: DateTime!): [Telemetry!]!
  routeReplay(vehicleId: ID!, from: DateTime!, to: DateTime!): [RoutePoint!]!

  # Alerts
  alertRules(operationId: ID!): [AlertRule!]!
  alertEvents(operationId: ID!, filter: AlertEventFilter): [AlertEvent!]!

  # Geofences
  geofences(operationId: ID!): [Geofence!]!

  # Dashboard
  fleetOverview(operationId: ID!): FleetOverview!
}

type Mutation {
  # Auth
  login(email: String!, password: String!): AuthPayload!
  refreshToken(token: String!): AuthPayload!
  forgotPassword(email: String!): Boolean!
  resetPassword(token: String!, password: String!): Boolean!

  # Operations
  createOperation(input: CreateOperationInput!): Operation!
  updateOperation(id: ID!, input: UpdateOperationInput!): Operation!

  # Vehicles
  createVehicle(input: CreateVehicleInput!): Vehicle!
  updateVehicle(id: ID!, input: UpdateVehicleInput!): Vehicle!

  # Devices
  activateDevice(imei: String!, vehicleId: ID!): Device!
  suspendDevice(id: ID!): Device!
  decommissionDevice(id: ID!): Device!

  # Users
  inviteUser(input: InviteUserInput!): User!
  updateUser(id: ID!, input: UpdateUserInput!): User!
  deactivateUser(id: ID!): User!

  # Geofences
  createGeofence(input: CreateGeofenceInput!): Geofence!
  updateGeofence(id: ID!, input: UpdateGeofenceInput!): Geofence!
  deleteGeofence(id: ID!): Boolean!

  # Alert Rules
  createAlertRule(input: CreateAlertRuleInput!): AlertRule!
  updateAlertRule(id: ID!, input: UpdateAlertRuleInput!): AlertRule!
  toggleAlertRule(id: ID!, active: Boolean!): AlertRule!

  # Alert Events
  acknowledgeAlert(id: ID!, note: String!): AlertEvent!
  resolveAlert(id: ID!, note: String): AlertEvent!

  # Tenant config (Super Admin)
  createTenant(input: CreateTenantInput!): Tenant!
  updateTenant(id: ID!, input: UpdateTenantInput!): Tenant!
  suspendTenant(id: ID!): Tenant!
}

type Subscription {
  telemetryUpdate(operationId: ID!): Telemetry!
  alertTriggered(operationId: ID!): AlertEvent!
  deviceStatusChanged(operationId: ID!): DeviceStatus!
}
```

---

## 6. Requisitos Não-Funcionais

| ID | Categoria | Descrição | Critério |
|----|----------|-----------|---------|
| RNF001 | Performance | Latência de ingestão TCP → persistência PG | < 100ms por pacote |
| RNF002 | Performance | Latência Redis pub → WebSocket no dashboard | < 500ms end-to-end |
| RNF003 | Performance | Tempo de resposta GraphQL queries | < 200ms para queries simples; < 1s para relatórios |
| RNF004 | Escalabilidade | Suportar 100+ devices simultâneos | Sem degradação perceptível |
| RNF005 | Disponibilidade | Uptime do ingestor TCP | 99.9% (não perder telemetria) |
| RNF006 | Segurança | Autenticação JWT com bcrypt | Tokens expiram; refresh rotation |
| RNF007 | Segurança | Isolamento multi-tenant | Impossível acessar dados de outro tenant via API |
| RNF008 | Segurança | Senhas | bcrypt com salt; mínimo 8 caracteres |
| RNF009 | Segurança | HTTPS | TLS em todas as conexões HTTP/WebSocket |
| RNF010 | Dados | Retenção conforme contrato | Purge automático após retention_days |
| RNF011 | Dados | Backup PostgreSQL | Diário, com retenção de 30 dias |
| RNF012 | Geoespacial | Queries PostGIS | Geocercas avaliadas em < 50ms por telemetria |
| RNF013 | Compatibilidade | Browser | Chrome, Firefox, Edge (últimas 2 versões) |
| RNF014 | Compatibilidade | Resolução | Desktop 1366×768 mínimo; responsivo |

---

## 7. Integrações

| Sistema | Tipo | Dados | Frequência | Fase |
|---------|------|-------|-----------|------|
| **GalileoSky (devices)** | TCP binário proprietário | Telemetria GPS + CAN | Real-time (cada 10s) | MVP |
| **PostgreSQL + PostGIS** | SQLAlchemy async | Persistência completa | Real-time | MVP |
| **Redis** | Pub/Sub + Cache | Eventos entre serviços | Real-time | MVP |
| **Resend ou SendGrid** | API REST | Emails transacionais (alertas, convites) | Sob demanda | MVP |
| **Webhook (tenants)** | HTTP POST | Payload de alertas | Sob demanda | MVP |
| **Grafana (terceiros)** | PostgreSQL como datasource | Telemetria, alertas | Sob demanda | Fase 2 |
| **Twilio / Meta** | API REST | WhatsApp/SMS (alertas) | Sob demanda | Fase 2 |

---

## 8. Telas e Fluxos

### 8.1 Mapa de Telas

```
Login
 └── Dashboard Principal (mapa + KPIs + alertas)
      ├── [Header] Seletor de Operação
      ├── Veículos
      │    └── Detalhe do Veículo (mapa + gráficos + replay)
      ├── Alertas
      ├── Geocercas (mapa + desenho)
      ├── Devices
      ├── Relatórios
      │    ├── Km Rodados
      │    └── Alertas
      └── Configurações
           ├── Usuários
           ├── Regras de Alerta
           ├── Notificações
           ├── Dados da Empresa
           └── Contrato (somente leitura)

[Super Admin]
 └── Painel Admin
      ├── Tenants
      ├── Contratos
      └── Health do Sistema
```

### 8.2 Comportamento do Auto-Zoom

1. Coletar posições de todos os veículos online da operação selecionada
2. Calcular bounding box (min_lat, max_lat, min_lon, max_lon)
3. Adicionar padding de 10-15% nas bordas
4. `map.fitBounds()` com animação suave
5. A cada telemetria via WebSocket:
   - Atualizar posição do veículo (animação de movimento)
   - Se veículo SAIU do bounds atual → recalcular e re-fit
   - Se veículo se moveu DENTRO do bounds → não alterar zoom
6. Se usuário fez zoom/pan manual → desativar auto-fit
7. Botão "Recentrar" reativa o auto-fit

**Edge cases:**
- 1 veículo → zoom fixo nível 16, centrado nele
- Todos parados → manter último bounds
- Nenhum online → mostrar área da operação ou últimas posições conhecidas

### 8.3 Stack Frontend

| Lib | Função |
|-----|--------|
| Next.js 14+ (App Router) | Framework, SSR, routing |
| Apollo Client | GraphQL queries, mutations, subscriptions |
| Leaflet ou Mapbox GL | Mapa interativo (a definir com Wagner-sama) |
| Tailwind CSS | Styling |
| shadcn/ui | Componentes UI |
| Recharts ou Tremor | Gráficos e KPIs |
| React Hook Form + Zod | Formulários com validação |

---

## 9. Roadmap de Features

### Fase 1 — MVP

**Ingestor Python:**
- [x] Servidor TCP asyncio (existe)
- [x] Parser Main Packet 0x01 (existe)
- [x] CRC-16 Modbus (existe)
- [x] Database writer com batch (existe)
- [x] Auto-registro de devices (existe)
- [ ] Fix: ConnectionLog populado
- [ ] Fix: Device.last_seen atualizado
- [ ] Fix: hw_version/fw_version preenchidos
- [ ] Parser Compressed 0x08
- [ ] Redis Publish (telemetry, device events)
- [ ] Reestruturar para ingestor/

**Migrations:**
- [ ] PostGIS: coluna position + índice GiST
- [ ] Índice composto (device_id, recorded_at DESC)
- [ ] Novas tabelas: tenants, contracts, operations, users, user_operations, vehicles, geofences, alert_rules, alert_events
- [ ] Alterar devices: + tenant_id, registration_status

**Platform NestJS:**
- [ ] Auth (JWT + bcrypt + refresh)
- [ ] Tenant Guard (multi-tenant isolation)
- [ ] Módulo Tenant (CRUD)
- [ ] Módulo Contract (CRUD)
- [ ] Módulo Operation (CRUD)
- [ ] Módulo User (CRUD + convite)
- [ ] Módulo Device (ativar, suspender, decommission)
- [ ] Módulo Vehicle (CRUD)
- [ ] Módulo Telemetry (Redis subscriber + queries + subscriptions + replay)
- [ ] Módulo Geofence (CRUD + avaliação PostGIS)
- [ ] Módulo Alert (Rules CRUD + Engine + Events)
- [ ] Módulo Notification (in-app + email + webhook)
- [ ] GraphQL Schema completo
- [ ] WebSocket Gateway

**Web Next.js:**
- [ ] Login + Forgot Password
- [ ] Wizard de primeiro acesso
- [ ] Dashboard com mapa + KPIs + alertas recentes
- [ ] Seletor de Operação
- [ ] Auto-zoom bounding box + "Recentrar"
- [ ] Ícones de status dos veículos
- [ ] Popup de veículo
- [ ] Geocercas como overlays
- [ ] Tela de Veículos (lista + detalhe + replay)
- [ ] Tela de Alertas (lista + ações + som)
- [ ] Tela de Geocercas (mapa + desenho)
- [ ] Tela de Devices (lista + ativação)
- [ ] Tela de Configurações
- [ ] Relatório Km Rodados
- [ ] Relatório Alertas

**Infra:**
- [ ] Docker Compose (postgres + redis + ingestor + platform + web)
- [ ] .env.example atualizado

### Fase 2

- [ ] Módulo Driver (motoristas)
- [ ] Eco Score ranking de motoristas
- [ ] Relatórios avançados (velocidade, consumo, tempo parado, eco score, geocercas)
- [ ] Exportação PDF/CSV em todos os relatórios
- [ ] Notificação WhatsApp (Twilio/Meta)
- [ ] Painel Super Admin
- [ ] Visão "Todas as Operações" com clusters
- [ ] Purge de dados por retenção (job diário)
- [ ] Branding por tenant (logo na tela de login)
- [ ] Cache de geocercas ativas no Redis
- [ ] Rate limiting de alertas via Redis
- [ ] Session store no Redis

### Fase 3

- [ ] Push notifications mobile (FCM)
- [ ] App mobile (PWA ou React Native)
- [ ] API pública com documentação OpenAPI
- [ ] Integração Grafana como datasource
- [ ] Relatórios agendados por email
- [ ] Multi-idioma (i18n)
- [ ] Modo offline para operações remotas

---

## 10. Sugestões de Demiurge

| # | Sugestão | Status | Fase | Notas |
|---|----------|--------|------|-------|
| 1.1 | Entidade Tenant | ✅ Aprovada | MVP | |
| 1.2 | Entidade Contract | ✅ Aprovada | MVP | |
| 1.3 | Device Registration Status (pending→active) | ✅ Aprovada | MVP | Devices pending GRAVAM telemetria |
| 1.4 | Entidade Vehicle | ✅ Aprovada | MVP | |
| 1.5 | Entidade Driver | ✅ Aprovada | Fase 2 | |
| 2.1 | Motor de Alertas RT | ✅ Aprovada | MVP | No NestJS |
| 2.2 | Geocercas PostGIS | ✅ Aprovada | MVP | Por operação |
| 2.3 | Regras configuráveis por tenant | ✅ Aprovada | MVP | Por operação |
| 2.4 | Canais de notificação | ✅ Aprovada | MVP (in-app+email+webhook) | WhatsApp Fase 2 |
| 2.5 | Histórico de alertas | ✅ Aprovada | MVP | |
| 2.6 | Migração PostGIS | ✅ Aprovada | MVP | |
| A.1 | Monorepo (ingestor + platform + web) | ✅ Aprovada | MVP | |
| A.2 | Contrato eventos Redis | ✅ Aprovada | MVP | |
| A.3 | Alert Engine no NestJS | ✅ Aprovada | MVP | |
| A.4 | Redis como Cache | ✅ Aprovada | MVP parcial | |
| A.5 | Alterações Python Ingestor | ✅ Aprovada | MVP | |
| 4.1–4.10 | Dashboard Next.js completo | ✅ Aprovada | MVP | |
| 4.11 | Transferência veículo entre operações | ❌ Rejeitada | — | Won't Have: não será utilizada |
| 4.12 | Visão "Todas as Operações" | ✅ Aprovada | Fase 2 | |
| ADJ.1 | Entidade Operation | ✅ Aprovada | MVP | Hierarquia: Tenant→Operation→Vehicle |
| ADJ.2 | Permissão por Operação | ✅ Aprovada | MVP | user_operations N:N |
| ADJ.3 | Seletor de Operação | ✅ Aprovada | MVP | Persiste localStorage |
| ADJ.4 | Auto-Zoom Bounding Box | ✅ Aprovada | MVP | Manual mantém até "Recentrar" |
| ADJ.5 | Cascata de filtros por operação | ✅ Aprovada | MVP | |
| 5.1–5.9 | Correções técnicas + infra | ✅ Aprovada | MVP | |
| 5.10 | Purge de retenção | ✅ Aprovada | Fase 2 | |

---

## 11. Perguntas Pendentes

| # | Pergunta | Status |
|---|----------|--------|
| 1 | Mapa: Google Maps, Mapbox ou Leaflet? | ⏳ Aguardando Wagner-sama |
| 2 | Geocercas por operação (confirmado implicitamente) | ✅ Confirmado |

---

## Changelog

| Data | Versão | Alteração |
|------|--------|-----------|
| 2026-02-23 | 1.0.0 | Grimório inicial — todos os 5 blocos aprovados por Wagner-sama |
