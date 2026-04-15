# 📜 GRIMOIRE — minefy-tcp (Minefy Fleet Tracking Platform)

> **Version:** 1.0.0
> **Date:** 2026-02-23
> **Author:** Demiurge (Stakeholder Agent)
> **Approved by:** Wagner-sama
> **Status:** All blocks approved — ready for development

---

## 1. Project Overview

### 1.1 Name
**Minefy** — Vehicle Tracking and Fleet Management Platform

### 1.2 Goal
Full real-time vehicle tracking system for companies with multiple operations (mines, factories, distribution centers). Receives telemetry from GalileoSky GPS devices over a proprietary TCP protocol, processes and distributes data in real time, generates intelligent alerts, and presents everything in an interactive web dashboard with a map.

### 1.3 Problem It Solves
- Lack of visibility over fleets in geographically distributed operations
- Inability to monitor vehicles in real time
- No automatic alerts (speed, geofence, fuel)
- Difficulty generating operational fleet reports
- Need to segregate data across multiple companies (multi-tenant)

### 1.4 Target Audience
- Mining companies with truck and machine fleets
- Industries with distributed factory operations
- Logistics and transport companies
- Vehicle telemetry integrators

### 1.5 Expected Scale
- **Current:** ~50 simultaneous devices
- **Target:** 100+ devices
- **Estimated volume:** ~864,000 telemetry records/day (100 devices × 10s interval)

### 1.6 Tech Stack

| Layer | Technology | Role |
|--------|-----------|--------|
| **Ingestor** | Python 3.12, asyncio, SQLAlchemy async, asyncpg | TCP reception, GalileoSky protocol decoding, PG persistence, Redis publish |
| **Platform** | NestJS, TypeScript, GraphQL, WebSocket | API, alerts, geofences, auth, multi-tenancy, notifications |
| **Web** | Next.js 14+, React, Apollo Client, Leaflet/Mapbox | Interactive dashboard with real-time map |
| **Database** | PostgreSQL 16 + PostGIS | Persistence, geospatial queries |
| **Broker** | Redis 7 | Pub/Sub across services, cache, sessions |
| **Infra** | Docker Compose | Local and production orchestration |

---

## 2. Architecture

### 2.1 Overview

```
GalileoSky Devices (GPS/CAN bus)
        │
        ▼ (TCP port 9281)
┌─────────────────┐
│   INGESTOR      │ Python 3.12 + asyncio
│   (ingestor/)   │
│                 │
│  • Receive TCP  │         Redis Pub/Sub
│  • Decode proto │  ─────────────────────>  ┌─────────────────────┐
│  • Validate CRC │   telemetry:received     │   PLATFORM          │
│  • Persist PG   │   device:connected       │   (platform/)       │
│  • Publish Redis│   device:disconnected    │                     │
│                 │   device:registered      │  • GraphQL API      │
└────────┬────────┘                          │  • WebSocket RT     │
         │                                   │  • Alert Engine     │
         ▼                                   │  • PostGIS Geofences│
┌─────────────────┐                          │  • Multi-tenant Auth│
│   PostgreSQL    │◄─────────────────────────│  • Notifications    │
│   + PostGIS     │                          └──────────┬──────────┘
└─────────────────┘                                     │
                                                        ▼
┌─────────────────┐                          ┌─────────────────────┐
│     Redis 7     │                          │   WEB               │
│  (Pub/Sub +     │                          │   (web/)            │
│   Cache)        │                          │                     │
└─────────────────┘                          │  • Next.js 14+      │
                                             │  • Interactive map  │
                                             │  • Real-time WS     │
                                             │  • Apollo GraphQL   │
                                             └─────────────────────┘
```

### 2.2 Monorepo Structure

```
minefy-tcp/
├── docker-compose.yml
├── .env.example
├── README.md
├── docs/
│   └── GRIMOIRE.md              ← this document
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
│   │   │   ├── driver/          (Phase 2)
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
└── shared/                      ← Shared schemas/types
    └── events/                  ← Redis event definitions
```

### 2.3 Redis Events (Contract between services)

#### Channel: `telemetry:received`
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

#### Channel: `device:connected`
```json
{
  "imei": "867959035419043",
  "clientAddr": "192.168.1.100:54321",
  "connectedAt": "2026-02-23T20:58:00Z"
}
```

#### Channel: `device:disconnected`
```json
{
  "imei": "867959035419043",
  "clientAddr": "192.168.1.100:54321",
  "disconnectedAt": "2026-02-23T21:05:00Z",
  "packetsReceived": 342,
  "bytesReceived": 48576
}
```

#### Channel: `device:registered`
```json
{
  "imei": "867959035419043",
  "deviceId": 42,
  "registeredAt": "2026-02-23T20:58:00Z",
  "registrationStatus": "pending"
}
```

---

## 3. Personas and User Journeys

### 3.1 Personas

| Persona | Description | Access |
|---------|-----------|--------|
| **Super Admin** | Minefy team. Manages all tenants, contracts, support | Cross-tenant, all features |
| **Owner** | Customer company owner. Configures everything in their tenant | All tenant operations, configuration |
| **Admin** | Operations manager. Manages users and rules | All tenant operations, alert and user config |
| **Operator** | Control room operator. Monitors fleet in real time | Specific operations, responds to alerts |
| **Viewer** | Read-only access (tenant customer, auditor) | Specific operations, view only |

### 3.2 User Journeys

#### Journey 1 — Operator monitors fleet
1. Login → Main dashboard
2. Selects operation "Mina Carajás Norte" in the dropdown
3. Map shows all vehicles in the operation with auto-zoom
4. Sees truck CAM-042 in red (speed alert)
5. Clicks the icon → popup shows details (plate, speed, driver)
6. Sound notification: new geofence alert
7. Opens Alerts screen → acknowledges alert with a note
8. Returns to map → monitors

#### Journey 2 — Admin configures a new operation
1. Login → Settings → Operations
2. Creates operation "Fábrica Cubatão"
3. Opens Devices screen → activates 5 pending devices by linking to vehicles
4. Opens Geofences screen → draws the factory perimeter
5. Opens Alert Settings → creates a speed rule (max 40 km/h)
6. Invites operator "João" with access only to this operation

#### Journey 3 — Super Admin onboards a new tenant
1. Login to the Super Admin panel
2. Creates tenant "Mineradora XYZ" with CNPJ
3. Creates contract with term and limits
4. Creates owner user for the tenant
5. Owner receives email and configures their company

---

## 4. Data Model

### 4.1 Entity Diagram (ERD)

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
│  (Phase 2)   │      │ triggered_at     │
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

### 4.2 Entity Details

#### Tenant (Company)
| Field | Type | Required | Description |
|-------|------|-------------|-----------|
| id | Integer PK | auto | Unique identifier |
| name | String(200) | yes | Company name |
| cnpj | String(14) | yes, unique | CNPJ without formatting |
| email | String(255) | yes | Primary email |
| phone | String(20) | no | Phone |
| logo | String(500) | no | Logo URL |
| status | Enum | yes | `active`, `suspended`, `cancelled` |
| settings | JSONB | no | Settings (timezone, units, language) |
| created_at | DateTime TZ | auto | Creation date |

#### Contract
| Field | Type | Required | Description |
|-------|------|-------------|-----------|
| id | Integer PK | auto | Unique identifier |
| tenant_id | Integer FK | yes | Tenant reference |
| start_date | Date | yes | Contract start |
| end_date | Date | no | Contract end (null = open-ended) |
| retention_days | Integer | yes | Days to retain telemetry after end |
| max_devices | Integer | yes | Device limit on the contract |
| status | Enum | yes | `active`, `expired`, `cancelled` |
| notes | Text | no | Notes |
| created_at | DateTime TZ | auto | Creation date |

#### Operation (Operation/Site)
| Field | Type | Required | Description |
|-------|------|-------------|-----------|
| id | Integer PK | auto | Unique identifier |
| tenant_id | Integer FK | yes | Tenant reference |
| name | String(200) | yes | Name (e.g. "Mina Carajás Norte") |
| type | Enum | yes | `mining`, `factory`, `distribution`, `other` |
| address | String(500) | no | Text address |
| center_point | Geography(Point) | no | Center coordinate for the map |
| area | Geography(Polygon) | no | Operation perimeter |
| timezone | String(50) | yes | Timezone (e.g. "America/Sao_Paulo") |
| status | Enum | yes | `active`, `inactive` |
| settings | JSONB | no | Own config (default speed limits, etc.) |
| created_at | DateTime TZ | auto | Creation date |

#### Vehicle
| Field | Type | Required | Description |
|-------|------|-------------|-----------|
| id | Integer PK | auto | Unique identifier |
| operation_id | Integer FK | yes | Parent operation |
| plate | String(10) | yes | Vehicle plate |
| model | String(100) | no | Model (e.g. "Volvo FH 540") |
| year | SmallInt | no | Manufacture year |
| type | Enum | yes | `truck`, `car`, `motorcycle`, `machine`, `other` |
| color | String(30) | no | Color |
| chassis | String(17) | no | Chassis number |
| current_driver_id | Integer FK | no | Current driver (Phase 2) |
| current_device_id | Integer FK | no | Linked GPS device (unique) |
| status | Enum | yes | `active`, `maintenance`, `inactive` |
| created_at | DateTime TZ | auto | Creation date |

#### Device (GPS Device)
| Field | Type | Required | Description |
|-------|------|-------------|-----------|
| id | Integer PK | auto | Unique identifier |
| imei | String(15) | yes, unique | Device IMEI |
| tenant_id | Integer FK | no | Tenant (null while pending without association) |
| hw_version | SmallInt | no | Hardware version |
| fw_version | SmallInt | no | Firmware version |
| device_id | Integer | no | Device-internal identifier |
| registration_status | Enum | yes | `pending`, `active`, `suspended`, `decommissioned` |
| first_seen | DateTime TZ | auto | First connection |
| last_seen | DateTime TZ | auto | Last telemetry received |
| is_active | Boolean | yes | Whether it is receiving data |

#### User
| Field | Type | Required | Description |
|-------|------|-------------|-----------|
| id | Integer PK | auto | Unique identifier |
| tenant_id | Integer FK | no | Tenant (null for Super Admin) |
| name | String(200) | yes | Full name |
| email | String(255) | yes, unique | Email (used for login) |
| password_hash | String(255) | yes | Password with bcrypt |
| role | Enum | yes | `super_admin`, `owner`, `admin`, `operator`, `viewer` |
| phone | String(20) | no | Phone |
| avatar | String(500) | no | Avatar URL |
| status | Enum | yes | `active`, `inactive`, `invited` |
| last_login | DateTime TZ | no | Last login |
| preferences | JSONB | no | Notifications, language, etc. |
| created_at | DateTime TZ | auto | Creation date |

#### Geofence
| Field | Type | Required | Description |
|-------|------|-------------|-----------|
| id | Integer PK | auto | Unique identifier |
| operation_id | Integer FK | yes | Parent operation |
| name | String(200) | yes | Name (e.g. "Blasting Area") |
| type | Enum | yes | `polygon`, `circle` |
| geometry | Geography | yes | Polygon or point+radius (PostGIS) |
| color | String(7) | yes | Hex color for map display |
| trigger_on | Enum | yes | `enter`, `exit`, `both` |
| active_hours | JSONB | no | Active-hours window (null = always) |
| vehicle_ids | Integer[] | no | Specific vehicles (null = all in the operation) |
| status | Enum | yes | `active`, `inactive` |
| created_at | DateTime TZ | auto | Creation date |

#### AlertRule
| Field | Type | Required | Description |
|-------|------|-------------|-----------|
| id | Integer PK | auto | Unique identifier |
| operation_id | Integer FK | yes | Parent operation |
| type | Enum | yes | `speed`, `geofence`, `offline`, `battery`, `fuel_drop`, `coolant` |
| params | JSONB | yes | Parameters (e.g. `{"maxSpeed": 80}`) |
| vehicle_scope | Enum | yes | `all` or `specific` |
| vehicle_ids | Integer[] | no | If scope=specific, list of vehicles |
| channels | String[] | yes | Channels: `["in_app", "email", "webhook"]` |
| active_hours | JSONB | no | Hour window (null = always) |
| cooldown_min | Integer | yes | Minutes before repeating the alert (default 15) |
| status | Enum | yes | `active`, `paused` |
| created_at | DateTime TZ | auto | Creation date |

#### AlertEvent
| Field | Type | Required | Description |
|-------|------|-------------|-----------|
| id | BigInteger PK | auto | Unique identifier |
| alert_rule_id | Integer FK | yes | Rule that fired |
| vehicle_id | Integer FK | yes | Vehicle that triggered |
| device_id | Integer FK | yes | Device that sent the telemetry |
| position | Geography(Point) | yes | GPS position at alert time |
| triggered_at | DateTime TZ | yes | Fire time |
| trigger_value | String(100) | yes | Value that caused it (e.g. "speed=125") |
| status | Enum | yes | `new`, `seen`, `acknowledged`, `resolved` |
| resolved_by | Integer FK | no | User who resolved |
| resolved_at | DateTime TZ | no | Resolution date |
| notes | Text | no | Operator notes |

#### Driver — Phase 2
| Field | Type | Required | Description |
|-------|------|-------------|-----------|
| id | Integer PK | auto | Unique identifier |
| tenant_id | Integer FK | yes | Tenant |
| name | String(200) | yes | Full name |
| cnh | String(11) | yes | Driver's license number |
| cnh_category | String(5) | yes | Category (A, B, C, D, E) |
| cnh_expiry | Date | yes | License expiry |
| phone | String(20) | no | Phone |
| status | Enum | yes | `active`, `inactive` |

#### Telemetry
| Field | Type | Required | Description |
|-------|------|-------------|-----------|
| id | BigInteger PK | auto | Unique identifier |
| device_id | Integer FK | yes | Device that sent it |
| recorded_at | DateTime TZ | yes | Device timestamp |
| received_at | DateTime TZ | auto | Reception timestamp |
| position | Geography(Point, 4326) | no | Geospatial position (PostGIS) |
| latitude | Float | no | Latitude (redundant for fast read) |
| longitude | Float | no | Longitude (redundant for fast read) |
| satellites | SmallInt | no | Visible satellites |
| gps_valid | Boolean | no | GPS has a valid fix |
| speed | Float | no | Speed km/h |
| direction | Float | no | Direction in degrees |
| elevation | Float | no | Altitude meters |
| hdop | Float | no | Horizontal precision |
| fuel_level | Float | no | Fuel level % |
| coolant_temp | Float | no | Coolant temperature °C |
| engine_rpm | Integer | no | Engine RPM |
| fuel_used | Float | no | Total fuel consumed L |
| mileage | Float | no | Total mileage km |
| eco_accel | Float | no | Acceleration score (g) |
| eco_brake | Float | no | Braking score (g) |
| eco_cornering | Float | no | Cornering score (g) |
| extended_data | JSONB | no | Extended tag data |
| raw_packet | LargeBinary | no | Original binary packet |

**Indexes:**
- `(device_id, recorded_at DESC)` — history queries
- GiST on `position` — geospatial queries
- `device_id` — FK lookup

#### ConnectionLog
| Field | Type | Required | Description |
|-------|------|-------------|-----------|
| id | BigInteger PK | auto | Unique identifier |
| device_id | Integer FK | no | Device (if identified) |
| client_addr | String(45) | no | Client IP:port |
| connected_at | DateTime TZ | auto | Connection time |
| disconnected_at | DateTime TZ | no | Disconnection time |
| packets_received | Integer | yes | Packets received on this connection |
| bytes_received | BigInteger | yes | Bytes received on this connection |

---

## 5. Functional Requirements

### Ingestor (Python)

| ID | Description | Acceptance Criteria | Priority |
|----|-----------|-------------------|-----------|
| RF001 | Accept TCP connections from GalileoSky devices on a configurable port | Accept multiple simultaneous connections; configurable timeout; connect/disconnect logging | Must (MVP) |
| RF002 | Decode Main packets (0x01) with standard TLV tags | Extract GPS, CAN bus, sensors, eco-drive from ~60 mapped tags | Must (MVP) |
| RF003 | Decode Compressed packets (0x08) with zlib | Decompress payload and reuse existing tag parser | Must (MVP) |
| RF004 | Validate CRC-16 Modbus on every packet | Drop packets with invalid CRC; log warning | Must (MVP) |
| RF005 | Send ACK (0x02 + CRC) for each valid packet | ACK sent immediately after successful parse | Must (MVP) |
| RF006 | Persist telemetry in PostgreSQL in batches | Configurable buffer (default 50 records or 5s); retry on failure | Must (MVP) |
| RF007 | Auto-register unknown devices with status `pending` | Device created on receiving the first packet from a new IMEI | Must (MVP) |
| RF008 | Pending devices record telemetry normally | Do not drop data from non-activated devices | Must (MVP) |
| RF009 | Update `Device.last_seen` on every flush | UPDATE the device with the current timestamp | Must (MVP) |
| RF010 | Update `Device.hw_version` and `fw_version` | Record versions received in tags 0x01/0x02 | Should (MVP) |
| RF011 | Record ConnectionLog on every connect/disconnect | Record IP, timestamps, packets and bytes received | Must (MVP) |
| RF012 | Publish events on Redis Pub/Sub | Channels: telemetry:received, device:connected, device:disconnected, device:registered | Must (MVP) |
| RF013 | Parse relevant extended tags (0xFE) | Fuel, location, speed from extended tags | Should (MVP) |

### Platform (NestJS)

| ID | Description | Acceptance Criteria | Priority |
|----|-----------|-------------------|-----------|
| RF100 | JWT authentication (access + refresh token) | Login by email/password; 15min access token; 7d refresh; bcrypt | Must (MVP) |
| RF101 | Multi-tenant isolation via Guard | Every query filters by JWT `tenant_id`; impossible to access another tenant's data | Must (MVP) |
| RF102 | Roles: super_admin, owner, admin, operator, viewer | Granular permissions per role per Section 3.1 | Must (MVP) |
| RF103 | Per-operation permission | operator/viewer users bound to specific operations via user_operations | Must (MVP) |
| RF104 | Tenant CRUD (Super Admin) | Create, edit, suspend, cancel tenants | Must (MVP) |
| RF105 | Contract CRUD (Super Admin) | Create, edit contracts with dates and limits | Must (MVP) |
| RF106 | Operation CRUD | Owner/Admin creates operations with name, type, location, timezone | Must (MVP) |
| RF107 | Vehicle CRUD | Create vehicle linked to operation with plate, model, type | Must (MVP) |
| RF108 | Activate device (pending → active) | Link device to vehicle and tenant; change status | Must (MVP) |
| RF109 | Suspend/decommission device | Change device status; unlink vehicle if necessary | Must (MVP) |
| RF110 | Tenant user CRUD | Owner/Admin invites by email; sets role and operations | Must (MVP) |
| RF111 | Consume Redis `telemetry:received` | Subscriber that processes every received telemetry | Must (MVP) |
| RF112 | Alert Engine: evaluate rules on every telemetry | For each telemetry, check all active AlertRules for the operation | Must (MVP) |
| RF113 | Overspeed alert | Fire when `speed > AlertRule.params.maxSpeed` | Must (MVP) |
| RF114 | Device offline alert | Fire when device has no telemetry for X minutes (configurable) | Must (MVP) |
| RF115 | Low battery alert | Fire when `batteryVoltage < threshold` | Must (MVP) |
| RF116 | Fuel drop alert | Fire when `fuelLevel` drops more than X% in Y minutes | Must (MVP) |
| RF117 | Engine temperature alert | Fire when `coolantTemp > threshold` | Must (MVP) |
| RF118 | Geofence alert (enter/exit) | Check `ST_Contains(geofence, position)` via PostGIS; fire per `trigger_on` | Must (MVP) |
| RF119 | Alert cooldown | Do not repeat the same alert type for the same vehicle within `cooldown_min` | Must (MVP) |
| RF120 | Persist AlertEvent | Record every fired alert with full context data | Must (MVP) |
| RF121 | Geofence CRUD | Create polygon or circle via GeoJSON; bind to operation | Must (MVP) |
| RF122 | AlertRule CRUD | Create configurable rules by type, params, vehicles, channels, schedule | Must (MVP) |
| RF123 | In-app notification via WebSocket | Send alert to connected dashboards in real time | Must (MVP) |
| RF124 | Email notification | Send email when an alert fires (Resend or SendGrid) | Must (MVP) |
| RF125 | Webhook notification | POST to URL configured by the tenant with the alert payload | Must (MVP) |
| RF126 | Complete GraphQL API | Queries, Mutations, Subscriptions per schema Section 5.3 | Must (MVP) |
| RF127 | WebSocket for real-time telemetry | Subscriptions for vehicle position filtered by operation | Must (MVP) |
| RF128 | Route replay | Telemetry query between two dates for a vehicle, returns ordered points | Must (MVP) |
| RF129 | Last-position cache in Redis | `device:{imei}:last` updated on every telemetry for instant reads | Should (MVP) |
| RF130 | Driver CRUD | Create, edit, bind to vehicle | Should (Phase 2) |
| RF131 | WhatsApp notification | Twilio or Meta API integration | Should (Phase 2) |
| RF132 | Retention-based data purge | Daily job that deletes telemetry expired per contract | Should (Phase 2) |

### Web (Next.js)

| ID | Description | Acceptance Criteria | Priority |
|----|-----------|-------------------|-----------|
| RF200 | Login screen | Email + password; "Forgot my password" with email reset | Must (MVP) |
| RF201 | First-access wizard | Configure company, first vehicle, first device | Must (MVP) |
| RF202 | Main dashboard with map | Map of Brazil with vehicles plotted in real time; WebSocket updates | Must (MVP) |
| RF203 | Operation selector | Dropdown in header; filters map + KPIs + alerts; persists selection in localStorage | Must (MVP) |
| RF204 | Auto-zoom bounding box | Compute smallest zoom containing all vehicles in the operation; recompute on leaving bounds | Must (MVP) |
| RF205 | Manual zoom with "Recenter" | When the user zooms/pans manually, keep it until clicking "Recenter" | Must (MVP) |
| RF206 | Vehicle icons by status | Green=moving, Yellow=stopped+on, Gray=stopped+off, Red=alert | Must (MVP) |
| RF207 | Vehicle popup on the map | Click shows plate, speed, driver, last update | Must (MVP) |
| RF208 | Geofences as map overlays | Colored polygons with transparency over the map | Must (MVP) |
| RF209 | KPIs sidebar | Online/offline vehicles, open alerts, total km today | Must (MVP) |
| RF210 | Recent alerts list on dashboard | Latest alerts with a link to the alerts screen | Must (MVP) |
| RF211 | Vehicles screen | List with filters; detail with individual map + charts + history | Must (MVP) |
| RF212 | Route replay on the map | Select period; animate vehicle traversing the route on the map | Must (MVP) |
| RF213 | Alerts screen | List with filters by type/status/vehicle/period; actions: view/acknowledge/resolve | Must (MVP) |
| RF214 | Notification sound | Play a browser sound when a new alert arrives (configurable on/off) | Must (MVP) |
| RF215 | Geofences screen | Map with drawing tools (polygon, circle); inline CRUD | Must (MVP) |
| RF216 | Devices screen | List with status; "Activate" CTA for pending devices; health monitor | Must (MVP) |
| RF217 | Settings screen | Users, alert rules, notifications, company data, contract | Must (MVP) |
| RF218 | Distance-driven report | Total per vehicle/period; PDF/CSV export | Must (MVP) |
| RF219 | Alerts report | Count by type/vehicle/period; PDF/CSV export | Must (MVP) |
| RF220 | Advanced reports | Speed, consumption, stopped time, eco score, geofences | Should (Phase 2) |
| RF221 | Super Admin panel | Tenant list, metrics, create/suspend tenants, system health | Should (Phase 2) |
| RF222 | "All Operations" view | Map with clusters per operation; cross-operation comparison | Should (Phase 2) |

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

## 6. Non-Functional Requirements

| ID | Category | Description | Criterion |
|----|----------|-----------|---------|
| RNF001 | Performance | TCP ingestion → PG persistence latency | < 100ms per packet |
| RNF002 | Performance | Redis pub → dashboard WebSocket latency | < 500ms end-to-end |
| RNF003 | Performance | GraphQL query response time | < 200ms for simple queries; < 1s for reports |
| RNF004 | Scalability | Support 100+ simultaneous devices | No perceptible degradation |
| RNF005 | Availability | Ingestor TCP uptime | 99.9% (do not lose telemetry) |
| RNF006 | Security | JWT authentication with bcrypt | Tokens expire; refresh rotation |
| RNF007 | Security | Multi-tenant isolation | Impossible to access another tenant's data via the API |
| RNF008 | Security | Passwords | bcrypt with salt; minimum 8 characters |
| RNF009 | Security | HTTPS | TLS on all HTTP/WebSocket connections |
| RNF010 | Data | Contract-based retention | Automatic purge after retention_days |
| RNF011 | Data | PostgreSQL backup | Daily, with 30-day retention |
| RNF012 | Geospatial | PostGIS queries | Geofences evaluated in < 50ms per telemetry |
| RNF013 | Compatibility | Browser | Chrome, Firefox, Edge (last 2 versions) |
| RNF014 | Compatibility | Resolution | Desktop 1366×768 minimum; responsive |

---

## 7. Integrations

| System | Type | Data | Frequency | Phase |
|---------|------|-------|-----------|------|
| **GalileoSky (devices)** | Proprietary binary TCP | GPS + CAN telemetry | Real-time (every 10s) | MVP |
| **PostgreSQL + PostGIS** | SQLAlchemy async | Full persistence | Real-time | MVP |
| **Redis** | Pub/Sub + Cache | Cross-service events | Real-time | MVP |
| **Resend or SendGrid** | REST API | Transactional email (alerts, invites) | On demand | MVP |
| **Webhook (tenants)** | HTTP POST | Alert payload | On demand | MVP |
| **Grafana (third party)** | PostgreSQL as datasource | Telemetry, alerts | On demand | Phase 2 |
| **Twilio / Meta** | REST API | WhatsApp/SMS (alerts) | On demand | Phase 2 |

---

## 8. Screens and Flows

### 8.1 Screen Map

```
Login
 └── Main Dashboard (map + KPIs + alerts)
      ├── [Header] Operation selector
      ├── Vehicles
      │    └── Vehicle detail (map + charts + replay)
      ├── Alerts
      ├── Geofences (map + drawing)
      ├── Devices
      ├── Reports
      │    ├── Distance Driven
      │    └── Alerts
      └── Settings
           ├── Users
           ├── Alert Rules
           ├── Notifications
           ├── Company Data
           └── Contract (read only)

[Super Admin]
 └── Admin Panel
      ├── Tenants
      ├── Contracts
      └── System Health
```

### 8.2 Auto-Zoom Behavior

1. Collect positions of every online vehicle in the selected operation
2. Compute bounding box (min_lat, max_lat, min_lon, max_lon)
3. Add 10-15% padding on the edges
4. `map.fitBounds()` with smooth animation
5. On every telemetry via WebSocket:
   - Update vehicle position (movement animation)
   - If vehicle LEFT the current bounds → recompute and re-fit
   - If vehicle moved INSIDE the bounds → do not change zoom
6. If the user zoomed/panned manually → disable auto-fit
7. "Recenter" button reactivates auto-fit

**Edge cases:**
- 1 vehicle → fixed zoom level 16, centered on it
- All stopped → keep last bounds
- None online → show the operation area or last known positions

### 8.3 Frontend Stack

| Lib | Role |
|-----|--------|
| Next.js 14+ (App Router) | Framework, SSR, routing |
| Apollo Client | GraphQL queries, mutations, subscriptions |
| Leaflet or Mapbox GL | Interactive map (TBD with Wagner-sama) |
| Tailwind CSS | Styling |
| shadcn/ui | UI components |
| Recharts or Tremor | Charts and KPIs |
| React Hook Form + Zod | Forms with validation |

---

## 9. Feature Roadmap

### Phase 1 — MVP

**Python Ingestor:**
- [x] asyncio TCP server (exists)
- [x] Main Packet 0x01 parser (exists)
- [x] CRC-16 Modbus (exists)
- [x] Database writer with batch (exists)
- [x] Device auto-registration (exists)
- [ ] Fix: ConnectionLog populated
- [ ] Fix: Device.last_seen updated
- [ ] Fix: hw_version/fw_version filled
- [ ] Compressed 0x08 parser
- [ ] Redis Publish (telemetry, device events)
- [ ] Restructure into ingestor/

**Migrations:**
- [ ] PostGIS: position column + GiST index
- [ ] Composite index (device_id, recorded_at DESC)
- [ ] New tables: tenants, contracts, operations, users, user_operations, vehicles, geofences, alert_rules, alert_events
- [ ] Alter devices: + tenant_id, registration_status

**NestJS Platform:**
- [ ] Auth (JWT + bcrypt + refresh)
- [ ] Tenant Guard (multi-tenant isolation)
- [ ] Tenant module (CRUD)
- [ ] Contract module (CRUD)
- [ ] Operation module (CRUD)
- [ ] User module (CRUD + invite)
- [ ] Device module (activate, suspend, decommission)
- [ ] Vehicle module (CRUD)
- [ ] Telemetry module (Redis subscriber + queries + subscriptions + replay)
- [ ] Geofence module (CRUD + PostGIS evaluation)
- [ ] Alert module (Rules CRUD + Engine + Events)
- [ ] Notification module (in-app + email + webhook)
- [ ] Complete GraphQL schema
- [ ] WebSocket Gateway

**Next.js Web:**
- [ ] Login + Forgot Password
- [ ] First-access wizard
- [ ] Dashboard with map + KPIs + recent alerts
- [ ] Operation selector
- [ ] Auto-zoom bounding box + "Recenter"
- [ ] Vehicle status icons
- [ ] Vehicle popup
- [ ] Geofences as overlays
- [ ] Vehicles screen (list + detail + replay)
- [ ] Alerts screen (list + actions + sound)
- [ ] Geofences screen (map + drawing)
- [ ] Devices screen (list + activation)
- [ ] Settings screen
- [ ] Distance-driven report
- [ ] Alerts report

**Infra:**
- [ ] Docker Compose (postgres + redis + ingestor + platform + web)
- [ ] Updated .env.example

### Phase 2

- [ ] Driver module (drivers)
- [ ] Eco Score driver ranking
- [ ] Advanced reports (speed, consumption, stopped time, eco score, geofences)
- [ ] PDF/CSV export on all reports
- [ ] WhatsApp notification (Twilio/Meta)
- [ ] Super Admin panel
- [ ] "All Operations" view with clusters
- [ ] Retention-based data purge (daily job)
- [ ] Per-tenant branding (logo on login screen)
- [ ] Active-geofence cache in Redis
- [ ] Alert rate limiting via Redis
- [ ] Session store in Redis

### Phase 3

- [ ] Mobile push notifications (FCM)
- [ ] Mobile app (PWA or React Native)
- [ ] Public API with OpenAPI documentation
- [ ] Grafana integration as a datasource
- [ ] Scheduled reports by email
- [ ] Multi-language (i18n)
- [ ] Offline mode for remote operations

---

## 10. Demiurge Suggestions

| # | Suggestion | Status | Phase | Notes |
|---|----------|--------|------|-------|
| 1.1 | Tenant entity | ✅ Approved | MVP | |
| 1.2 | Contract entity | ✅ Approved | MVP | |
| 1.3 | Device Registration Status (pending→active) | ✅ Approved | MVP | Pending devices DO record telemetry |
| 1.4 | Vehicle entity | ✅ Approved | MVP | |
| 1.5 | Driver entity | ✅ Approved | Phase 2 | |
| 2.1 | Real-time Alert Engine | ✅ Approved | MVP | In NestJS |
| 2.2 | PostGIS geofences | ✅ Approved | MVP | Per operation |
| 2.3 | Configurable rules per tenant | ✅ Approved | MVP | Per operation |
| 2.4 | Notification channels | ✅ Approved | MVP (in-app+email+webhook) | WhatsApp Phase 2 |
| 2.5 | Alert history | ✅ Approved | MVP | |
| 2.6 | PostGIS migration | ✅ Approved | MVP | |
| A.1 | Monorepo (ingestor + platform + web) | ✅ Approved | MVP | |
| A.2 | Redis event contract | ✅ Approved | MVP | |
| A.3 | Alert Engine in NestJS | ✅ Approved | MVP | |
| A.4 | Redis as Cache | ✅ Approved | Partial MVP | |
| A.5 | Python Ingestor changes | ✅ Approved | MVP | |
| 4.1–4.10 | Complete Next.js dashboard | ✅ Approved | MVP | |
| 4.11 | Vehicle transfer between operations | ❌ Rejected | — | Won't Have: will not be used |
| 4.12 | "All Operations" view | ✅ Approved | Phase 2 | |
| ADJ.1 | Operation entity | ✅ Approved | MVP | Hierarchy: Tenant→Operation→Vehicle |
| ADJ.2 | Per-Operation permission | ✅ Approved | MVP | user_operations N:N |
| ADJ.3 | Operation selector | ✅ Approved | MVP | Persists in localStorage |
| ADJ.4 | Auto-Zoom Bounding Box | ✅ Approved | MVP | Manual stays until "Recenter" |
| ADJ.5 | Cascading filters by operation | ✅ Approved | MVP | |
| 5.1–5.9 | Technical corrections + infra | ✅ Approved | MVP | |
| 5.10 | Retention purge | ✅ Approved | Phase 2 | |

---

## 11. Open Questions

| # | Question | Status |
|---|----------|--------|
| 1 | Map: Google Maps, Mapbox or Leaflet? | ⏳ Awaiting Wagner-sama |
| 2 | Geofences per operation (implicitly confirmed) | ✅ Confirmed |

---

## Changelog

| Date | Version | Change |
|------|--------|-----------|
| 2026-02-23 | 1.0.0 | Initial grimoire — all 5 blocks approved by Wagner-sama |
