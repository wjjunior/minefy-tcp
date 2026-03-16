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
                                      ├─ drain Flespi ACK responses
                                      ├─ poll API with cursor/retry for parsed messages
                                      ├─ if parse OK: compare field-by-field
                                      ├─ if parse FAILED: log Flespi output as reference
                                      └─ store divergences in database
                                      │
                                      ▼
                              DatabaseWriter (only if parse OK, unchanged)
```

The validator runs AFTER the ACK is sent and telemetry is buffered — it does not delay the device communication. If the validator itself fails, it logs a warning and never blocks the pipeline.

### Integration Point

In `tcp_server.py`, the validator call is inserted after the existing packet processing logic. The existing try/except structure (lines 82-128) is preserved — `ValueError` and `Exception` remain as separate handlers. The validator call goes after the outer try/except block, capturing both success and failure:

```python
for packet in packets:
    parsed_records = None
    parse_error = None
    try:
        result = parse_packet(packet)
        parsed_records = result.records
        # ... existing logic: log, buffer telemetry, send ACK, flush (unchanged)

    except ValueError as e:
        parse_error = str(e)
        logger.error(f"[{client_address}] Parse error: {e}")
    except Exception as e:
        parse_error = str(e)
        logger.error(f"[{client_address}] Processing error: {e}")

    # Flespi validation — runs ALWAYS, after ACK/buffer on success, after error log on failure
    if self._flespi_validator:
        try:
            await self._flespi_validator.validate(
                raw_packet=packet,
                parsed_records=parsed_records,
                parse_error=parse_error,
            )
        except Exception as e:
            logger.warning(f"Flespi validation error (non-blocking): {e}")
```

The `FlespiValidator` is injected into `TcpServer.__init__()` only when `FLESPI_VALIDATION_ENABLED=true`. When disabled, `self._flespi_validator` is `None` and the `if` block is skipped — zero overhead.

## FlespiValidator Behavior

### TCP Mirror

- Persistent async TCP connection to the Flespi channel (`ch1360359.flespi.gw:36876`)
- Uses `asyncio.open_connection()`, reconnects automatically on failure
- Sends the raw packet bytes exactly as received from the device
- Runs for every packet, regardless of local parse result

**ACK handling:** Flespi's Galileosky channel sends ACK responses (0x02 + CRC) after receiving each packet. A background `asyncio.create_task` drains and discards these ACKs from the reader to prevent the TCP send buffer from stalling.

### Connection Lifecycle

- **Establish:** Lazy connect on first `validate()` call, not on `TcpServer.start()`
- **Cleanup:** `FlespiValidator.close()` called from `TcpServer.stop()` in the `finally` block
- **Reconnect:** If the connection drops, the next `validate()` call attempts reconnection
- **During reconnect:** Packets are silently dropped (not queued) — this is a validation tool, not a critical path

### API Polling

- After mirroring, uses a retry-based polling strategy instead of a fixed delay
- Tracks the last known message count/cursor for the channel
- Polls `GET https://flespi.io/gw/channels/{channel_id}/messages` up to 3 times, 1 second apart
- Checks if the message count has increased by the expected number of records
- Falls back to timestamp-based filtering only as a last resort
- Uses `aiohttp` for async HTTP
- Header: `Authorization: FlespiToken {token}`

**Archived/historical timestamps:** Compressed packets (0x08) can contain records with timestamps hours or days old. The polling strategy uses cursor-based pagination (tracking the last-seen message index) rather than relying on record timestamps, which avoids missing historical data.

### Message Matching

A single Galileosky packet (especially compressed 0x08) can contain multiple records. To correlate our records with Flespi messages:

- **Primary strategy:** Order-based matching — since we mirror the entire raw packet and Flespi parses it as one unit, the order of messages returned by Flespi should correspond to record order in the packet
- **Fallback:** `ident` (IMEI) + `timestamp` (tolerance ±1s) + `position.latitude`/`position.longitude` as tiebreaker
- **Unmatched records:** logged as `unmatched` for investigation

### Comparison Logic

For each matched pair (local record, Flespi message):

1. Iterate over `FIELD_MAPPING` entries
2. For each mapped field, extract value from both sides — supports dotted-path access for nested structures (e.g., `accelerometer.x` extracts `record["accelerometer"]["x"]`)
3. Apply conversion function if needed (e.g., mV → V, binary string → int)
4. Compare with configured tolerance (e.g., coordinates ±0.00001°)
5. Record divergences by type

**Deduplication:** An in-memory cache keyed on `(divergence_type, field_local, field_flespi)` skips writing duplicate divergences seen in the last 10 minutes. A counter tracks skipped duplicates and is logged periodically to keep the divergence table manageable.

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
| 0x42 | `value` (via `default_le`) | `external.powersource.voltage` | mV→V (÷1000) | ±0.01 |
| 0x43 | `value` (via `default_le`) | `battery.voltage` | mV→V (÷1000) | ±0.01 |
| 0x44 | `value` (via `default_le`) | `device.temperature` | — | ±0.1 |
| 0x45 | `accelerometer.x` | `x.acceleration` | nested access | ±0.01 |
| 0x45 | `accelerometer.y` | `y.acceleration` | nested access | ±0.01 |
| 0x45 | `accelerometer.z` | `z.acceleration` | nested access | ±0.01 |
| 0xC0 | `fuelUsed` | `can.fuel.consumed` | — | ±0.1 |
| 0xC1 | `fuelLevel` | `can.fuel.level` | — | ±0.1 |
| 0xC1 | `coolantTemperature` | `can.engine.temperature` | — | ±0.1 |
| 0xC1 | `engineSpeed` | `can.engine.rpm` | — | ±1 |
| 0xD4 | `engine_time_hours` | `can.engine.motorhours` | — | ±0.01 |
| 0xD5 | `fuel_level_liters` | `can.fuel.level` | — | ±0.1 |
| 0xD6 | `mileage` | `can.vehicle.mileage` | — | ±0.1 |
| 0xB3 | `gpsMileage` | `vehicle.mileage` | — | ±0.1 |
| 0x40 | `value` (digital outputs) | `dout` | binary_string→int | exact |
| 0x41 | `value` (digital inputs) | `din` | binary_string→int | exact |
| 0x50-55 | `voltage_mV` (via `input_voltage`) | `ain1`-`ain6` | mV→V (÷1000) | ±0.01 |
| 0x90 | `numberOfVisible` | `gps.visible.satellites` | — | exact |
| 0x90 | `snrSignalNoiseAverage` | `gps.average.snr` | — | ±0.1 |
| 0xEA | `user_array_raw` | `user.data.hex` | list[int]→hex | exact |

**Note on tags 0x42/0x43/0x44:** All three use `parse_default_le` which returns `{"value": ...}`. Since `record.update()` merges these dicts, multiple `default_le` tags in the same record overwrite each other — only the last one's `value` survives. This is a **known parser bug** that the validation tool will surface. The field_mapping implementation must be **tag-aware** (keyed on tag ID, not just field name) to correctly extract each value before record assembly overwrites them. During implementation, consider fixing the parser to use distinct keys (e.g., `powerSupplyVoltage`, `batteryVoltage`, `deviceTemperature`) as defined in the tag registry's `key` field.

**Note on tags 0x40/0x41:** Local parser returns a 16-char binary string (e.g., `"0000000100000010"`). Flespi returns an integer. The conversion function converts `binary_string → int` before comparison.

### Discovery Mode

Fields returned by Flespi that have no mapping are stored as `unmapped_flespi_fields` in the divergence record. This serves as a roadmap for tags to implement. On the first packets, the full Flespi JSON is logged for manual inspection.

Fields we parse that Flespi does not return (e.g., UserArray sub-fields like `geofence_id`, `cycle_start_at`) are ignored in comparison — they are our proprietary interpretation.

### Known Parser Issues to Surface

The validation tool is expected to immediately surface these known issues:
- **`parse_elevation` (tag 0x34):** Uses `struct.unpack("<H", ...)` (unsigned) but elevation can be negative (below sea level). Should be `<h` (signed). Flespi's `position.altitude` handles negative values correctly.
- **`default_le` field overwrite bug (tags 0x42, 0x43, 0x44, etc.):** Multiple tags using `parse_default_le` all return `{"value": ...}`, and `record.update()` causes later tags to overwrite earlier ones. Only the last `default_le` tag's value survives in the record. Fix: make the parser use the tag registry's `key` field (e.g., `powerSupplyVoltage`, `batteryVoltage`, `deviceTemperature`) as the dict key instead of generic `value`.

## Divergence Storage

### Table Schema

Create via Alembic migration for consistency with the existing project conventions.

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
    flespi_message  JSONB
);

CREATE INDEX idx_divergences_imei_ts ON parser_divergences(device_imei, detected_at);
CREATE INDEX idx_divergences_type ON parser_divergences(divergence_type);
```

### Divergence Types

- **`field_mismatch`** — Both parsed the field, values differ beyond tolerance
- **`missing_in_local`** — Flespi returned the field, our parser did not (tag not implemented)
- **`missing_in_flespi`** — Our parser returned the field, Flespi did not (custom fields)
- **`parse_failed`** — Our parser threw an exception, Flespi succeeded (most valuable for learning)

### Useful Queries

```sql
-- Divergences grouped by field
SELECT field_local, field_flespi, divergence_type, COUNT(*)
FROM parser_divergences
GROUP BY field_local, field_flespi, divergence_type ORDER BY count DESC;

-- Packets our parser failed but Flespi parsed successfully
SELECT * FROM parser_divergences
WHERE divergence_type = 'parse_failed';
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
FLESPI_POLL_DELAY=1.0                  # Seconds between poll retries
FLESPI_POLL_MAX_RETRIES=3              # Max poll attempts before giving up
```

## Dependencies

- `aiohttp` — async HTTP client for Flespi REST API calls (new dependency)
- `asyncio` — native, for TCP mirror connection (no new dependency)

## Removal Plan

When the parser converges with Flespi:

1. Set `FLESPI_VALIDATION_ENABLED=false`
2. Delete `ingestor/src/validation/` directory
3. Remove FlespiValidator injection from `tcp_server.py`
4. Remove `ParserDivergence` model and Alembic migration
5. Drop `parser_divergences` table
6. Remove `FLESPI_*` env vars
7. Remove `aiohttp` dependency
8. Delete Flespi channel via API
