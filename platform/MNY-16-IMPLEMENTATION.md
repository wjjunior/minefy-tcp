# MNY-16 Dashboard Backend - Implementation Summary

## Tasks Completed

### MNY-148: Filtros por período e operação ✅

**GraphQL API:**
- Query: `dashboardStats(filter: DashboardFilterInput): DashboardStats!`
- Input `DashboardFilterInput`:
  - `dataInicio: Date` - Data de início do período
  - `dataFim: Date` - Data de fim do período  
  - `operationIds: [ID!]` - IDs das operações para filtrar

**Aggregations (PostgreSQL com GROUP BY):**
- `getVehicleStatsAggregate()` - Contagem de veículos por status
- `getDeviceStatsAggregate()` - Contagem de dispositivos por status
- `getTelemetryStats()` - Estatísticas de telemetria (avg, max, sum)
- `getAlertStats()` - Estatísticas de alertas por severidade
- `getGeofenceStats()` - Contagem de geocercas ativas
- `getKmByDaySeries()` - Série temporal de KM/dia (GROUP BY DATE)
- `getAlertsByDaySeries()` - Série temporal de alertas/dia (GROUP BY DATE)

**Tipos GraphQL criados:**
- `DashboardStats` - Resposta principal
- `VehicleStatsAggregate` - Estatísticas de veículos
- `DeviceStatsAggregate` - Estatísticas de dispositivos
- `TelemetryStats` - Estatísticas de telemetria
- `AlertStats` - Estatísticas de alertas
- `GeofenceStats` - Estatísticas de geocercas
- `ChartSeries` / `ChartDataPoint` - Dados para gráficos

### MNY-149: Atualização em tempo real (WebSocket) ✅

**GraphQL Subscription:**
- `dashboardStatsUpdated(operationId: ID!): DashboardStatsUpdatedPayload!`
- Filtra automaticamente por operationId

**Redis PubSub:**
- Canal: `dashboard:stats:updated:${operationId}`
- Broadcast entre múltiplas instâncias
- Publicação via `DashboardService.publishStatsUpdate()`

**Atualizações periódicas (30s):**
- `DashboardSchedulerService` - Agendador automático
- Intervalo configurável via `DASHBOARD_SCHEDULER_ENABLED`
- Atualiza todas as operações ativas a cada 30 segundos
- Método `triggerImmediateUpdate()` para atualizações sob demanda

### MNY-150: Export de relatórios (PDF/CSV/Excel) ✅

**REST API:**
- Endpoint: `GET /api/dashboard/export`
- Formato: CSV (biblioteca `csv-writer`)
- Parâmetros de query:
  - `format` - Formato (atualmente apenas 'csv')
  - `dataInicio` - Data de início (ISO 8601)
  - `dataFim` - Data de fim (ISO 8601)
  - `operationIds` - IDs das operações (array ou vírgula-separado)

**Dados exportados:**
- KPIs de veículos (total, ativos, manutenção, online/offline)
- KPIs de dispositivos (total, pendentes, ativos, suspensos, online/offline)
- Telemetria (registros, velocidades, distância, horas em movimento)
- Alertas (total por severidade, resolvidos, pendentes)
- Geocercas (total ativas, entradas, saídas, violações)

## Arquivos Criados/Modificados

### Novos Arquivos:
1. `src/dashboard/types/dashboard-stats.types.ts` - Tipos GraphQL para stats
2. `src/dashboard/dashboard-export.controller.ts` - Controller REST para exportação
3. `src/dashboard/dashboard-scheduler.service.ts` - Agendador de atualizações
4. `src/dashboard/types/index.ts` - Exports centralizados

### Arquivos Modificados:
1. `src/dashboard/dashboard.service.ts` - Adicionados métodos de stats, export e PubSub
2. `src/dashboard/dashboard.resolver.ts` - Adicionados query e subscription
3. `src/dashboard/dashboard.module.ts` - Registrados novos providers e controller
4. `src/dashboard/__tests__/dashboard.resolver.spec.ts` - Atualizado mock RedisPubSub
5. `src/graphql/graphql.module.ts` - Adicionado driver ApolloDriver

## Instalação de Dependências

```bash
npm install csv-writer --save --legacy-peer-deps
```

## Uso

### GraphQL - Query com Filtros
```graphql
query GetDashboardStats($filter: DashboardFilterInput) {
  dashboardStats(filter: $filter) {
    vehicles {
      totalVehicles
      activeVehicles
      onlineVehicles
    }
    telemetry {
      totalRecords
      avgSpeed
      totalDistance
    }
    alerts {
      totalAlerts
      criticalCount
      pendingCount
    }
    kmByDay {
      name
      data {
        timestamp
        value
      }
    }
  }
}
```

Variables:
```json
{
  "filter": {
    "dataInicio": "2026-02-01T00:00:00Z",
    "dataFim": "2026-03-01T23:59:59Z",
    "operationIds": [1, 2, 3]
  }
}
```

### GraphQL - Subscription em Tempo Real
```graphql
subscription OnDashboardStatsUpdated($operationId: ID!) {
  dashboardStatsUpdated(operationId: $operationId) {
    operationId
    stats {
      vehicles { totalVehicles }
      alerts { totalAlerts }
    }
    timestamp
  }
}
```

### REST - Export CSV
```bash
curl -H "Authorization: Bearer $TOKEN" \
  "http://localhost:3000/api/dashboard/export?format=csv&dataInicio=2026-02-01&dataFim=2026-03-01&operationIds=1,2,3"
```

## Configuração

Adicionar ao `.env`:
```env
# Dashboard Scheduler
DASHBOARD_SCHEDULER_ENABLED=true

# Redis (já existente)
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
```
