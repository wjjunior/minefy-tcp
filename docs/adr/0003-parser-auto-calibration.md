# ADR-0003: Auto-calibrate per-device tag sizes in the GalileoSky parser

- Status: Accepted
- Date: 2026-03-17

## Context

The GalileoSky protocol uses a TLV-style tag catalog inside compressed packets
(`0x08`). Each tag has an "official" size in the vendor spec, but in the field we
found devices whose firmware advertises the same tag ID with a **different byte
width** than the spec. Concrete example: tag `0x5B` (Refrigeration) is documented as
7 bytes but several deployed units send it as 6 bytes. Using the spec size mid-packet
causes a one-byte drift that cascades into every subsequent tag, producing ghost
records with wildly invalid temperatures and coordinates.

We considered three approaches:

1. **Per-device config files** — ship a YAML per IMEI mapping tag ID → byte width.
2. **Fleet-global size overrides** — one set of fixed exceptions for the whole parser.
3. **Runtime auto-calibration** — probe the packet layout once per connection and
   record the actual widths for that device.

Option 1 does not scale: we onboard new devices without knowing their firmware build.
Option 2 ping-pongs: fixing one fleet breaks another.

## Decision

Implement `_calibrate_tag_sizes` in `ingestor/src/protocol/packet_parser.py`. On the
first compressed packet from a connection, the parser:

1. Walks the tag catalog with the spec-default sizes
2. Checks whether the extended data header alignment lands on a valid boundary
3. If not, flips the size for ambiguous tags (currently `0x5B` — 6↔7 — and a small
   allow-list of known drifters) and re-checks
4. Caches the resulting size map on the `ConnectionHandler` so every subsequent
   packet on that connection uses the calibrated widths

Parser-wide defaults stay on the spec values. Per-device overrides are ephemeral and
disappear when the TCP connection closes.

## Consequences

**Buys us**
- New devices Just Work if their layout matches any candidate in the probe set
- We can roll out a new deployment without a config PR
- Divergence from the spec is observable in logs (`_calibrate_tag_sizes` emits a
  structured log event with the calibrated map) instead of silently corrupting data

**Costs us**
- The probe runs once per connection — cheap, but adds a small startup latency to the
  first packet
- Devices with **unknown** drifters (sizes we have never seen) still produce garbage
  until someone adds them to the probe set; `ParserDivergence` rows flag these for
  triage

**Sharp edges**
- Calibration is all-or-nothing per connection: if the first packet is itself
  malformed, we lock in a wrong map for that session. The batch writer's
  `_safe_int32` guard catches the worst consequences, but the long-term fix is to
  re-probe on CRC-valid but structurally suspicious packets. Tracked as a follow-up.
- Adding a new drifter to the probe set requires a test packet from the field, not
  just the spec PDF.
