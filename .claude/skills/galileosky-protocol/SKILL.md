---
name: galileosky-protocol
description: Use whenever working with the GalileoSky tracking protocol — packet parsing, tag definitions, MDS (Minimal Data Set), compressed packets, extended tags, coordinate conversion, device-specific calibration, or any code in ingestor/src/protocol/ and src/protocol/. Trigger on terms like "tag", "packet", "parser", "0xNN", "GalileoSky", "MDS", "compressed", "extended tag", "calibration".
---

# GalileoSky Protocol — Parser Reference

## Where the source of truth lives

| Resource | Location |
|---|---|
| Spec markdown (project canonical) | `docs/galileosky-protocol.md` |
| Official PDF | `galileosky-protocol.pdf` (root) |
| Canonical parser | `ingestor/src/protocol/` |
| Legacy/shared parser | `src/protocol/` |
| Tests | `ingestor/tests/test_*parser*.py`, `tests/test_*parser*.py` |
| Per-payload report generation | `scripts/generate_packet_report.py` |
| Report examples | `relatorio-pacotes-865513071241422*.pdf`, `relatorio-pacotes-865513071291336.pdf` |

**Always consult the markdown or PDF before modifying parsing.** Do not rely on memory or old commits.

## Core concepts

### Packet
A GalileoSky packet has:
- Header byte (`0x01` Main, `0x07` Header, `0x08` Extended Header, `0x15` Ignition data, etc — confirm in spec)
- Length (2 bytes, with high bit = "unsent flag")
- Tag stream (TLV-ish: tag ID + payload)
- CRC16 (2 bytes)

### Tags
- **Standard tags:** ~162 tags (IDs 0x00-0xFF mostly below 0x80)
- **Extended tags:** ~203 additional tags
- Each tag has a **fixed size** as documented, BUT **the same tag ID can have variable size across devices** depending on firmware.

### MDS (Minimal Data Set)
Critical subset of tags that must always be parsed (timestamp, lat/lon, speed, etc). Failing an MDS tag = packet discarded.

### Compressed packets
Some tags in Extended Header packets use delta compression. Check the spec before changing decompression logic.

### Coordinates
Lat/lon in **degrees * 1e6** format (int32). Conversion: `value / 1e6`. Watch for sign and the "satellites + corrections" byte that precedes them.

## Device variability (RULE)

This is the part that causes the most bugs in the project. Memorize:

- The same tag can mean different things on different devices (firmware, configuration, model).
- The project has already encountered this with tags like `0xE2`, `0x5B`, `0xEA`.
- **When data looks absurd, before changing the tag table, consider auto-calibration** based on observed values.
- Auto-calibration already implemented: `0xE2` device 2, `0x5B` device 2.

## Tags with known special handling

| Tag | Size | Handling |
|---|---|---|
| `0x21` | 2 bytes | Milliseconds — added for Main packet support |
| `0x5B` | 7 bytes default | Auto-calibrated for device 2 |
| `0xE2` | varies | Auto-calibrated for device 2 |
| `0xE3-0xE8` | user data | Handled individually, not as a block |
| `0xEA` | userArray | STRICT validation — reject garbage, prevent int32 overflow |

## Parser fix workflow

1. **Capture real payload.** Get hex bytes from the problematic device. Sources:
   - Ingestor log
   - `raw_packets` table in production DB (access via tunnel — see `memory/reference_production_db.md`)
   - `scripts/generate_packet_report.py` with specific IMEI
2. **Reproduce in test.** Create a new `test_parser_*` with the hex as bytes literal.
3. **Compare against spec.** Open `docs/galileosky-protocol.md` and locate the tag/feature in question. If the spec does not cover it, open the PDF.
4. **Hypothesis:** firmware variant? mis-mapped tag? compression? padding?
5. **Minimal parser fix.** Do not refactor other things along the way.
6. **Mirror?** Check if `src/protocol/` needs the same fix.
7. **Run the test:** `cd ingestor && python -m pytest tests/ -v -k parser`
8. **Update observations** on MCP context server: `add_observation` on the affected function symbol with the lesson learned.

## Defensive validation patterns

- Length before slice: never `payload[i:i+N]` without checking `len(payload) >= i+N`.
- Numeric values: validate plausible range (lat/lon within [-90/-180, 90/180], speed < 500 km/h).
- userArray (0xEA): validate count before iterating; reject if count > remaining size / element_size.
- Timestamp: reject values outside [2000, current year + 1].

## Common mistakes (already made)

- Hardcoding size without checking firmware (cause: variability)
- Forgetting `dispatch_tag` when adding a new tag (cause: tag silently ignored)
- Changing a tag default to "fix" one device (cause: breaks other devices) — use auto-calibration
- Not validating `userArray` (cause: int32 overflow in production)
- Editing only `ingestor/src/protocol/` and forgetting `src/protocol/`

## Useful commands

```bash
# Parser tests
cd ingestor && python -m pytest tests/ -v -k parser

# Generate packet report for an IMEI
python scripts/generate_packet_report.py --imei <IMEI>

# Find all defined tags
rg "0x[0-9A-Fa-f]{2}" ingestor/src/protocol/tags.py
```

## When something is not in the spec

If the spec does not cover the case (e.g., custom firmware), document in `memory/decisions/YYYY-MM-DD.md` before changing the parser. Include: example hex, observed behavior, hypothesis, decision, affected devices.
