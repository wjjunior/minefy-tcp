# Flespi Parser Validation — Design Spec

## Purpose

Temporary validation layer that compares the minefy-tcp Galileosky parser output against Flespi's parser to identify and fix divergences. The goal is to converge our parser quality with Flespi's, then discard this integration entirely.

## Context

- **Current state:** The ingestor parses Galileosky TLV (0x01) and compressed (0x08) packets with 60+ tags
- **Problem:** No independent validation that our parser interprets fields correctly (units, endianness, bit packing)
- **Solution:** Mirror raw TCP packets to a Flespi Galileosky channel, poll their API for parsed results, compare field-by-field
- **Scale:** 2-3 devices in production, low volume — synchronous approach is viable

## Architecture

### Data Flow

```
Device TCP → ConnectionHandler → try parse_packet()
                                      │
                                 ┌────┴────┐
                                 │         │
                              success    failure
                                 │         │
                                 ▼         ▼
                          records[]    error info
                                 │         │
                                 └────┬────┘
                                      │
                              FlespiValidator (ALWAYS receives raw packet)
                                      ├─ mirror raw bytes → Flespi Channel (TCP)
                                      ├─ wait ~1.5s for Flespi to process
                                      ├─ GET /gw/channels/{id}/messages (by timestamp+ident)
                                      ├─ if parse OK: compare field-by-field
                                      ├─ if parse FAILED: log Flespi output as reference
                                      └─ store divergences in database
                                      │
                                      ▼
                              DatabaseWriter (only if parse OK, unchanged)
```

The validator runs AFTER the ACK is sent and telemetry is buffered — it does not delay the device communication. If the validator itself fails, it logs a warning and never blocks the pipeline.

### Integration Point

In `tcp_server.py`, after each packet is processed (success or failure):

```python
for packet in packets:
    parsed_records = None
    parse_error = None
    try:
        result = parse_packet(packet)
        parsed_records = result.records
        # ... buffer telemetry, send ACK (as today)
    except (ValueError, Exception) as e:
        parse_error = str(e)
        logger.error(...)

    # Flespi validation — runs ALWAYS, success or failure
    if self._flespi_validator:
        try:
            await self._flespi_validator.validate(
                raw_packet=packet,
                parsed_records=parsed_records,
                parse_error=parse_error,
            )
        except Exception as e:
            logger.warning(f"Flespi validation error: {e}")
```

The `FlespiValidator` is injected into `TcpServer.__init__()` only when `FLESPI_VALIDATION_ENABLED=true`. When disabled, zero overhead.

## FlespiValidator Behavior

### TCP Mirror

- Persistent async TCP connection to the Flespi channel (`ch1360359.flespi.gw:36876`)
- Uses `asyncio.open_connection()`, reconnects automatically on failure
- Sends the raw packet bytes exactly as received from the device
- Runs for every packet, regardless of local parse result

### API Polling

- After mirroring, waits `FLESPI_POLL_DELAY` seconds (default 1.5s) for Flespi to process
- Calls `GET https://flespi.io/gw/channels/{channel_id}/messages` with `Authorization: FlespiToken {token}`
- Filters by recent timestamp to find the corresponding message(s)
- Uses `aiohttp` for async HTTP

### Message Matching

A single Galileosky packet (especially compressed 0x08) can contain multiple records. To correlate our records with Flespi messages:

- **Primary match:** `ident` (IMEI) + `timestamp` (tolerance ±1s)
- **Tiebreaker:** `position.latitude` + `position.longitude` if multiple matches
- **Unmatched records:** logged as `unmatched` for investigation

### Comparison Logic

For each matched pair (local record, Flespi message):

1. Iterate over `FIELD_MAPPING` entries
2. For each mapped field, extract value from both sides
3. Apply conversion function if needed (e.g., mV → V)
4. Compare with configured tolerance (e.g., coordinates ±0.00001°)
5. Record divergences by type

For `parse_failed` cases: store the full Flespi message as reference with the local error and raw packet.

## Field Mapping

Configurable dictionary mapping local field names to Flespi parameter names, with optional conversion functions and comparison tolerances.

### Core Mappings

| Tag | Local Field | Flespi Field | Conversion | Tolerance |
|-----|------------|-------------|------------|-----------|
| 0x03 | `imei` | `ident` | — | exact |
| 0x20 | `dateTime` | `timestamp` | — | ±1s |
| 0x30 | `latitude` | `position.latitude` | — | ±0.00001° |
| 0x30 | `longitude` | `position.longitude` | — | ±0.00001° |
| 0x30 | `satellites` | `position.satellites` | — | exact |
| 0x30 | `gps_valid` | `position.valid` | — | exact |
| 0x33 | `speed` | `position.speed` | — | ±0.1 |
| 0x33 | `direction` | `position.direction` | — | ±0.1 |
| 0x34 | `elevation` | `position.altitude` | — | ±1 |
| 0x35 | `hdop` | `position.hdop` | — | ±0.1 |
| 0x42 | `power_supply_voltage` | `external.powersource.voltage` | mV→V (÷1000) | ±0.01 |
| 0x43 | `battery_voltage` | `battery.voltage` | mV→V (÷1000) | ±0.01 |
| 0x44 | `device_temperature` | `device.temperature` | — | ±0.1 |
| 0x45 | `accelerometer.x` | `x.acceleration` | — | ±0.01 |
| 0x45 | `accelerometer.y` | `y.acceleration` | — | ±0.01 |
| 0x45 | `accelerometer.z` | `z.acceleration` | — | ±0.01 |
| 0xC0 | `fuelUsed` | `can.fuel.consumed` | — | ±0.1 |
| 0xC1 | `fuelLevel` | `can.fuel.level` | — | ±0.1 |
| 0xC1 | `coolantTemperature` | `can.engine.temperature` | — | ±0.1 |
| 0xC1 | `engineSpeed` | `can.engine.rpm` | — | ±1 |
| 0xD4 | `engine_time_hours` | `can.engine.motorhours` | — | ±0.01 |
| 0xD5 | `fuel_level_liters` | `can.fuel.level` | — | ±0.1 |
| 0xD6 | `mileage` | `can.vehicle.mileage` | — | ±0.1 |
| 0xB3 | `gps_mileage` | `vehicle.mileage` | — | ±0.1 |
| 0x40 | `digital_outputs` | `dout` | — | exact |
| 0x41 | `digital_inputs` | `din` | — | exact |
| 0x50-55 | `analog_input_N` | `ain` | — | ±1 |
| 0x90 | `numberOfVisible` | `gps.visible.satellites` | — | exact |
| 0x90 | `snrSignalNoiseAverage` | `gps.average.snr` | — | ±0.1 |
| 0xEA | `user_array_raw` | `user.data.hex` | bytes→hex | exact |

### Discovery Mode

Fields returned by Flespi that have no mapping are stored as `unmapped_flespi_fields` in the divergence record. This serves as a roadmap for tags to implement. On the first packets, the full Flespi JSON is logged for manual inspection.

Fields we parse that Flespi does not return (e.g., UserArray sub-fields like `geofence_id`, `cycle_start_at`) are ignored in comparison — they are our proprietary interpretation.

## Divergence Storage

### Table Schema

```sql
CREATE TABLE parser_divergences (
    id              BIGSERIAL PRIMARY KEY,
    detected_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    device_imei     VARCHAR(15) NOT NULL,
    packet_timestamp TIMESTAMPTZ,

    -- Context
    divergence_type VARCHAR(20) NOT NULL,  -- 'field_mismatch', 'missing_in_local', 'missing_in_flespi', 'parse_failed'
    field_local     VARCHAR(100),
    field_flespi    VARCHAR(100),

    -- Values
    value_local     TEXT,                  -- JSON-encoded
    value_flespi    TEXT,                  -- JSON-encoded

    -- Debug
    raw_packet      BYTEA,
    local_error     TEXT,
    flespi_message  JSONB,

    -- Lifecycle
    resolved        BOOLEAN DEFAULT FALSE,
    resolved_at     TIMESTAMPTZ,
    notes           TEXT
);

CREATE INDEX idx_divergences_imei_ts ON parser_divergences(device_imei, detected_at);
CREATE INDEX idx_divergences_type ON parser_divergences(divergence_type);
CREATE INDEX idx_divergences_unresolved ON parser_divergences(resolved) WHERE NOT resolved;
```

### Divergence Types

- **`field_mismatch`** — Both parsed the field, values differ beyond tolerance
- **`missing_in_local`** — Flespi returned the field, our parser did not (tag not implemented)
- **`missing_in_flespi`** — Our parser returned the field, Flespi did not (custom fields)
- **`parse_failed`** — Our parser threw an exception, Flespi succeeded (most valuable for learning)

### Useful Queries

```sql
-- Unresolved divergences grouped by field
SELECT field_local, field_flespi, divergence_type, COUNT(*)
FROM parser_divergences WHERE NOT resolved
GROUP BY field_local, field_flespi, divergence_type ORDER BY count DESC;

-- Packets our parser failed but Flespi parsed successfully
SELECT * FROM parser_divergences
WHERE divergence_type = 'parse_failed' AND NOT resolved;
```

## File Structure

### New Files

```
ingestor/src/validation/
├── __init__.py
├── flespi_validator.py      # FlespiValidator class (TCP mirror + API poll + comparison)
├── field_mapping.py         # FIELD_MAPPING dict + conversion functions
└── divergence_writer.py     # Write divergences to parser_divergences table
```

### Modified Files

```
ingestor/src/server/tcp_server.py    # Inject FlespiValidator, call validate()
ingestor/src/database/models.py      # Add ParserDivergence model
ingestor/src/config.py               # New FLESPI_* env vars
```

### Test Files

```
ingestor/tests/
├── test_flespi_validator.py     # Mock Flespi API, test field comparison
├── test_field_mapping.py        # Test unit conversions and mapping
└── test_divergence_writer.py    # Test divergence table writes
```

## Configuration

New environment variables:

```
FLESPI_VALIDATION_ENABLED=false        # Feature flag — off by default
FLESPI_TOKEN=<token>                   # Flespi API token
FLESPI_CHANNEL_ID=1360359              # Flespi channel ID
FLESPI_CHANNEL_HOST=ch1360359.flespi.gw
FLESPI_CHANNEL_PORT=36876
FLESPI_POLL_DELAY=1.5                  # Seconds to wait for Flespi to process
```

## Dependencies

- `aiohttp` — async HTTP client for Flespi REST API calls (new dependency)
- `asyncio` — native, for TCP mirror connection (no new dependency)

## Removal Plan

When the parser converges with Flespi:

1. Set `FLESPI_VALIDATION_ENABLED=false`
2. Delete `ingestor/src/validation/` directory
3. Remove FlespiValidator injection from `tcp_server.py`
4. Remove `ParserDivergence` model and migration
5. Drop `parser_divergences` table
6. Remove `FLESPI_*` env vars
7. Remove `aiohttp` dependency
8. Delete Flespi channel via API
