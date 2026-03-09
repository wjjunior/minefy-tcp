# UserArray Parsing + has_can Flag Design

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Parse GalileoSky UserArray (tag 0xEA) mining cycle data and add has_can device flag.

**Architecture:** Make tag 0xEA variable-length in the parser, add 5 dedicated telemetry columns for cycle data, add has_can boolean to Device entity in both platform and ingestor.

**Tech Stack:** Python (ingestor parser), NestJS/TypeORM (platform), PostgreSQL

---

## 1. Tag 0xEA Parser — Variable Length

Current: fixed 68 bytes. Change to: read available bytes up to 68, parse in 4-byte uint32 LE chunks.

Map first 5 positions:

| Position | Field | Type |
|----------|-------|------|
| [0] | geofence_id | uint32 (0 = outside) |
| [1] | cycle_start | Unix Time → datetime |
| [2] | queue_time_secs | uint32 (seconds) |
| [3] | loading_time_secs | uint32 (seconds) |
| [4] | cycle_end | Unix Time → datetime |

Positions 5-16 ignored if present.

## 2. Telemetry Columns

New columns on telemetry table:
- `geofence_id: Integer, nullable`
- `cycle_start_at: DateTime(timezone=True), nullable`
- `queue_time_secs: Integer, nullable`
- `loading_time_secs: Integer, nullable`
- `cycle_end_at: DateTime(timezone=True), nullable`

## 3. Device has_can Flag

- `has_can: Boolean, default false` on Device entity (platform + ingestor)
- Exposed in admin create/update/list device
- Informational only — does not affect parsing

## 4. Data Flow

```
Device → packet with 0xEA → parser decodes up to 17 uint32 values
→ writer maps first 5 to cycle columns → telemetry row saved
```
