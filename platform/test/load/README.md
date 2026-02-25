# WebSocket Load Testing (MNY-84)

This directory contains load testing tools for the Minefy WebSocket server.

## Overview

The load test simulates:
- **50 devices** publishing telemetry data via Redis (mimicking the Ingestor)
- **100 WebSocket clients** connected to the Platform API
- Measures **latency** (P50, P95, P99) and **throughput** (messages/second)

## SLA Requirements (MNY-84)

- ✅ **Latency P95 < 500ms**
- ✅ **Throughput ≥ 50 messages/second**

## Prerequisites

1. **Redis running** (e.g., via docker-compose)
2. **Platform API running** with WebSocket support
3. **Node.js dependencies installed**:
   ```bash
   cd /data/projects/minefy-tcp/platform
   npm install
   ```

## Running the Load Test

### Quick Start (All-in-One)

```bash
npm run test:load
```

This runs the full orchestrated load test for 60 seconds with default settings.

### Individual Simulators

#### Device Simulator (Redis Publisher)

Simulates 50 devices sending telemetry:

```bash
npm run test:load:devices
```

Environment variables:
- `REDIS_HOST` (default: localhost)
- `REDIS_PORT` (default: 6379)

#### Client Simulator (WebSocket Subscribers)

Simulates 100 WebSocket clients:

```bash
npm run test:load:clients
```

Environment variables:
- `SERVER_URL` (default: http://localhost:3000)

### Custom Configuration

```bash
# Custom device count
DEVICE_COUNT=100 npm run test:load

# Custom duration (90 seconds)
DURATION_SECONDS=90 npm run test:load

# Custom throughput target
MESSAGES_PER_SECOND=100 npm run test:load

# All custom params
REDIS_HOST=redis \
REDIS_PORT=6379 \
SERVER_URL=http://platform:3000 \
DEVICE_COUNT=50 \
CLIENT_COUNT=100 \
MESSAGES_PER_SECOND=50 \
DURATION_SECONDS=60 \
npm run test:load
```

## Output Metrics

### Device Simulator
- Total messages sent
- Average messages per second
- Elapsed time

### Client Simulator
- Connected clients count
- Messages received
- Throughput (msg/s)
- Latency metrics:
  - Min, Max, Avg
  - P50, P95, P99
- SLA compliance (✅ or ❌)

## Example Output

```
═══════════════════════════════════════════════════════════════
  MINEFY TCP - WebSocket Load Test (MNY-84)
═══════════════════════════════════════════════════════════════
  Devices:         50
  Clients:         100
  Target Rate:     50 msg/s
  Duration:        60s
  Redis:           localhost:6379
  Server:          http://localhost:3000
═══════════════════════════════════════════════════════════════

[Stats] Devices: 250 msgs (50.0 msg/s) | Clients: 100 connected, 240 msgs (48.0 msg/s) | Latency P95: 320ms
[Stats] Devices: 500 msgs (50.0 msg/s) | Clients: 100 connected, 490 msgs (49.0 msg/s) | Latency P95: 310ms
...

[ClientSimulator] Stopped
[ClientSimulator] Connected clients: 100
[ClientSimulator] Messages received: 2980
[ClientSimulator] Throughput: 49.67 msg/s
[ClientSimulator] Latency metrics:
  - Min: 15ms
  - Max: 450ms
  - Avg: 120.34ms
  - P50: 110ms
  - P95: 290ms
  - P99: 380ms
✅ SLA MET: P95 latency < 500ms
❌ SLA FAILED: Throughput < 50 msg/s

═══════════════════════════════════════════════════════════════
  Load Test Complete
═══════════════════════════════════════════════════════════════
```

## Monitoring During Tests

### WebSocket Server Logs

```bash
docker logs -f minefy-tcp-platform
```

Look for:
- Client connections/disconnections
- Telemetry emissions
- Rate limiting warnings
- Redis connection status

### Redis Monitor

```bash
docker exec -it minefy-tcp-redis redis-cli monitor
```

Watch for:
- `PUBLISH telemetry:received`
- `PUBLISH device:connected`
- Subscription events

## Troubleshooting

### Clients fail to connect

- Check if Platform API is running: `curl http://localhost:3000/health`
- Check CORS settings in Platform API
- Verify WebSocketModule is loaded

### No messages received

- Check Redis connectivity: `docker exec minefy-tcp-redis redis-cli ping`
- Verify device simulator is publishing: `docker exec minefy-tcp-redis redis-cli monitor`
- Check that TelemetryGateway subscribed to Redis channels

### High latency (P95 > 500ms)

- Check server resources (CPU, memory)
- Review rate limiting configuration
- Verify Redis performance
- Consider horizontal scaling

### Low throughput (< 50 msg/s)

- Increase `messagesPerSecond` in device simulator
- Check rate limiter settings (may be throttling)
- Verify client count (should be 100)

## Integration with CI/CD

Add to your pipeline:

```yaml
# .github/workflows/load-test.yml
- name: Run Load Test
  run: |
    npm run test:load
  env:
    REDIS_HOST: redis
    SERVER_URL: http://platform:3000
    DURATION_SECONDS: 30
```

## Next Steps

- [ ] Add metrics export to Prometheus/Grafana
- [ ] Implement distributed load testing
- [ ] Add stress testing (beyond SLA limits)
- [ ] Create continuous monitoring dashboard
