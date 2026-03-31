"""GalileoSky packet parser.

Handles Main (0x01) and Compressed (0x08) packets.
Compressed (0x08) uses a catalog-based format: a shared tag list defines
which tags appear, then each record stores a 10-byte Minimum Data Set
followed by packed tag values (no tag IDs) and extended tag data.
"""
import struct
import logging
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from enum import Enum

from src.protocol.crc import calculate_crc, validate_packet_crc
from src.protocol.tags import get_tag, get_extended_tag, get_compressed_tag_size
from src.protocol.tag_parsers import dispatch_tag

logger = logging.getLogger(__name__)


class PacketType(Enum):
    MAIN = 0x01
    CONFIRMATION = 0x02
    COMPRESSED = 0x08


@dataclass
class ParsedPacket:
    packet_type: PacketType
    records: list[dict] = field(default_factory=list)
    raw_hex: str = ""
    checksum: int = 0
    has_unsent_data: bool = False


def parse_packet(data: bytes) -> ParsedPacket:
    """Parse a complete GalileoSky packet from raw bytes.

    Args:
        data: Complete packet bytes including header, length, payload, and CRC.

    Returns:
        ParsedPacket with extracted records.

    Raises:
        ValueError: If CRC validation fails or header is unknown.
    """
    if len(data) < 6:
        raise ValueError(f"Packet too short: {len(data)} bytes (minimum 6)")

    header_byte = data[0]
    if header_byte not in (PacketType.MAIN.value, PacketType.COMPRESSED.value):
        raise ValueError(f"Unknown packet header: 0x{header_byte:02X}")

    if not validate_packet_crc(data):
        raise ValueError(f"CRC validation failed for packet: {data[:20].hex()}...")

    if header_byte == PacketType.MAIN.value:
        return _parse_main_packet(data)
    else:
        return _parse_compressed_packet(data)


def _parse_main_packet(data: bytes) -> ParsedPacket:
    """Parse a Main Packet (header 0x01)."""
    length_raw = struct.unpack_from("<H", data, 1)[0]
    has_unsent = (length_raw & 0x8000) != 0
    checksum = int.from_bytes(data[-2:], "little")

    payload = data[3:-2]
    records = _extract_tags_from_payload(payload)

    return ParsedPacket(
        packet_type=PacketType.MAIN,
        records=records,
        raw_hex=data.hex(),
        checksum=checksum,
        has_unsent_data=has_unsent,
    )


# ---------------------------------------------------------------------------
# Compressed packet (0x08) helpers
# ---------------------------------------------------------------------------

@dataclass
class _CatalogInfo:
    """Parsed tag catalog from the first record of a compressed packet."""
    tag_ids: list[int]
    has_ext_tags: bool
    bytes_consumed: int
    valid: bool = True


def _parse_tag_catalog(payload: bytes, offset: int) -> _CatalogInfo:
    """Parse the tag catalog that appears only in the first compressed record.

    Two formats exist:
    - Tag list (< 32 tags): first byte = 0x80 | count, then count tag ID bytes
    - Bitmask (>= 32 tags): first byte = 0xFF, then 32 bytes where each bit = a tag ID
    """
    i = offset

    if i >= len(payload):
        return _CatalogInfo([], False, 0, valid=False)

    first_byte = payload[i]
    i += 1

    if first_byte == 0xFF:
        # Bitmask format: 32 bytes follow
        BITMASK_SIZE = 32
        if i + BITMASK_SIZE > len(payload):
            logger.warning(
                f"Tag catalog bitmask needs {BITMASK_SIZE} bytes but only "
                f"{len(payload) - i} remain"
            )
            return _CatalogInfo([], False, 0, valid=False)

        tag_ids = []
        for byte_idx in range(BITMASK_SIZE):
            byte_val = payload[i + byte_idx]
            for bit_idx in range(8):
                if byte_val & (1 << bit_idx):
                    tag_id = byte_idx * 8 + bit_idx
                    tag_ids.append(tag_id)
        i += BITMASK_SIZE
    else:
        # Tag list format: high bit set, low 7 bits = count
        tag_count = first_byte & 0x7F
        if i + tag_count > len(payload):
            logger.warning(
                f"Tag catalog needs {tag_count} bytes but only "
                f"{len(payload) - i} remain"
            )
            return _CatalogInfo([], False, 0, valid=False)

        tag_ids = list(payload[i:i + tag_count])
        i += tag_count

    has_ext_tags = 0xFE in tag_ids

    if has_ext_tags:
        # Extended tag list follows the standard tag catalog
        if i + 2 > len(payload):
            return _CatalogInfo(tag_ids, True, 0, valid=False)

        ext_header = struct.unpack_from("<H", payload, i)[0]
        i += 2

        # bit 15 indicates format (0=tag list, 1=bitmask), low 15 bits = length
        ext_length = ext_header & 0x7FFF

        if i + ext_length > len(payload):
            logger.warning(
                f"Extended tag list needs {ext_length} bytes but only "
                f"{len(payload) - i} remain"
            )
            return _CatalogInfo(tag_ids, True, 0, valid=False)

        i += ext_length

    logger.info(
        f"Record 1 catalog: {len(tag_ids)} tags="
        f"{[f'0x{t:02X}' for t in tag_ids]}, has_ext={has_ext_tags}"
    )

    return _CatalogInfo(tag_ids, has_ext_tags, i - offset)


def _read_packed_tags(
    payload: bytes, offset: int, tag_catalog: list[int], record_num: int,
    size_overrides: dict[int, int] | None = None,
    tag_meta_overrides: dict[int, dict] | None = None,
) -> tuple[dict, int, bool]:
    """Read packed tag values for one compressed record.

    Returns (parsed_fields, bytes_consumed, success).
    """
    record: dict = {}
    i = offset

    for tag_id in tag_catalog:
        if tag_id == 0xFE:
            continue

        tag_size = (size_overrides or {}).get(tag_id) or get_compressed_tag_size(tag_id)
        if tag_size is None:
            logger.warning(
                f"Record {record_num}: unknown tag 0x{tag_id:02X} in catalog, "
                f"cannot determine size, stopping"
            )
            return record, i - offset, False

        if i + tag_size > len(payload):
            logger.debug(
                f"Record {record_num}: tag 0x{tag_id:02X} needs {tag_size} bytes "
                f"but only {len(payload) - i} remain"
            )
            return record, i - offset, False

        tag_data = payload[i:i + tag_size]
        i += tag_size

        tag_meta = (tag_meta_overrides or {}).get(tag_id) or get_tag(tag_id)
        if tag_meta and tag_meta.get("parser"):
            parsed = dispatch_tag(tag_meta["parser"], tag_data, tag_meta)
            record.update(parsed)

    return record, i - offset, True


def _calibrate_tag_sizes(
    payload: bytes, packed_start: int, tag_ids: list[int]
) -> tuple[dict[int, int], dict[int, dict]]:
    """Auto-calibrate compressed tag sizes by checking ext data header alignment.

    Some devices use different sizes for the same tag ID depending on firmware:
    - 0x5B: 7 bytes default, 6 on some firmware
    - 0xE2: 2 bytes when "milliseconds", 4 bytes when "User data 0"
      (detected by presence of 0xE3 in catalog — user data tags use 0xE2-0xE9)

    We verify alignment by reading the ext data header at the expected position —
    a valid header should be a small value (0-256).

    Returns (size_overrides, tag_meta_overrides).
    """
    size_overrides: dict[int, int] = {}
    meta_overrides: dict[int, dict] = {}

    # When catalog has 0xE3 (User data 1), tag 0xE2 is "User data 0" (4 bytes)
    # instead of "milliseconds" (2 bytes).
    if 0xE3 in tag_ids and 0xE2 in tag_ids:
        size_overrides[0xE2] = 4
        meta_overrides[0xE2] = {
            "length": 4, "parser": "default_le", "key": "userData0",
            "description": "User data 0",
        }
        logger.info("Calibrated tag 0xE2: 2→4 bytes (User data 0, catalog has 0xE3)")

    packed_size = sum(
        size_overrides.get(t) or get_compressed_tag_size(t) or 0
        for t in tag_ids if t != 0xFE
    )
    ext_offset = packed_start + packed_size
    if ext_offset + 2 > len(payload):
        return size_overrides, meta_overrides

    ext_hdr = struct.unpack_from("<H", payload, ext_offset)[0]
    ext_len = ext_hdr & 0x7FFF

    if ext_len <= 256:
        return size_overrides, meta_overrides

    # Try reducing 0x5B by 1 (7→6 on some firmware)
    if 0x5B in tag_ids and ext_offset - 1 >= packed_start:
        alt_hdr = struct.unpack_from("<H", payload, ext_offset - 1)[0]
        alt_len = alt_hdr & 0x7FFF
        if alt_len <= 256:
            logger.info(
                f"Calibrated tag 0x5B: 7→6 bytes "
                f"(ext header 0x{alt_hdr:04X} vs 0x{ext_hdr:04X})"
            )
            size_overrides[0x5B] = 6

    return size_overrides, meta_overrides


def _read_extended_data(
    payload: bytes, offset: int, record_num: int
) -> tuple[str, int]:
    """Read the extended tag data section. Returns (hex_string, bytes_consumed)."""
    if offset + 2 > len(payload):
        return "", 0

    ext_raw = struct.unpack_from("<H", payload, offset)[0]
    # bit 15 is a format flag (like the catalog header); real length is low 15 bits
    ext_data_length = ext_raw & 0x7FFF
    i = offset + 2

    if i + ext_data_length > len(payload):
        logger.debug(
            f"Record {record_num}: extended data needs {ext_data_length} "
            f"bytes but only {len(payload) - i} remain"
        )
        return "", -(len(payload) - offset)  # negative = truncated

    ext_hex = payload[i:i + ext_data_length].hex()
    return ext_hex, 2 + ext_data_length


def _parse_compressed_packet(data: bytes) -> ParsedPacket:
    """Parse a Compressed Packet (header 0x08).

    Uses catalog-based compression: the first record contains a tag catalog
    (list of tag IDs), then each record has a 10-byte Minimum Data Set (MDS)
    followed by packed tag values (no tag IDs) in catalog order.
    """
    length_raw = struct.unpack_from("<H", data, 1)[0]
    has_unsent = (length_raw & 0x8000) != 0
    checksum = int.from_bytes(data[-2:], "little")

    payload = data[3:-2]
    records: list[dict] = []
    catalog = _CatalogInfo([], False, 0)
    i = 0
    min_record_size = 10  # MDS only; updated after catalog is parsed

    logger.info(f"Parsing compressed packet: {len(payload)} bytes payload")

    record_num = 0
    while i < len(payload):
        record_num += 1

        # Check if enough bytes remain for a complete record
        if i + min_record_size > len(payload):
            logger.debug(
                f"Record {record_num}: only {len(payload) - i} bytes remain, "
                f"need {min_record_size} for a complete record, stopping"
            )
            break

        record = _parse_minimum_data_set(payload[i:i + 10])
        i += 10

        # 2. Parse tag catalog (first record only)
        if record_num == 1:
            catalog = _parse_tag_catalog(payload, i)
            if not catalog.valid:
                break
            i += catalog.bytes_consumed
            # Auto-calibrate tag sizes for this device's catalog
            tag_size_overrides: dict[int, int] = {}
            tag_meta_overrides: dict[int, dict] = {}
            if catalog.has_ext_tags:
                tag_size_overrides, tag_meta_overrides = _calibrate_tag_sizes(
                    payload, i, catalog.tag_ids
                )
            # Calculate packed tags size with any overrides
            packed_tags_size = sum(
                tag_size_overrides.get(t) or get_compressed_tag_size(t) or 0
                for t in catalog.tag_ids if t != 0xFE
            )
            min_record_size = 10 + packed_tags_size

        # Skip padding/garbage records using MDS values (before packed tags overwrite them)
        mds_ts = record.get("_mds_timestamp_raw", -1)
        mds_lat = record.get("latitude", 0)
        mds_lon = record.get("longitude", 0)
        if mds_ts == 0 or mds_lat <= -89.99 or mds_lon <= -179.99:
            # Still consume bytes to maintain offset for subsequent records
            _, consumed, _ = _read_packed_tags(
                payload, i, catalog.tag_ids, record_num, tag_size_overrides,
                tag_meta_overrides,
            )
            i += consumed
            if catalog.has_ext_tags:
                _, ext_consumed = _read_extended_data(payload, i, record_num)
                i += abs(ext_consumed)
            logger.debug(
                f"Record {record_num}: skipping padding record "
                f"(ts={mds_ts}, lat={mds_lat:.6f}, lon={mds_lon:.6f})"
            )
            continue

        # 3. Parse packed tag values
        tag_fields, consumed, ok = _read_packed_tags(
            payload, i, catalog.tag_ids, record_num, tag_size_overrides,
            tag_meta_overrides,
        )
        i += consumed
        record.update(tag_fields)

        if not ok:
            logger.debug(
                f"Record {record_num}: incomplete packed tags, discarding"
            )
            break

        # 4. Parse extended tag data
        if catalog.has_ext_tags:
            ext_hex, ext_consumed = _read_extended_data(payload, i, record_num)
            if ext_consumed < 0:
                break
            i += ext_consumed
            if ext_hex:
                record["extended_data_raw"] = ext_hex

        # Skip garbage records: coordinates outside valid range
        lat = record.get("latitude", 0)
        lon = record.get("longitude", 0)
        if abs(lat) > 90 or abs(lon) > 180:
            logger.debug(
                f"Record {record_num}: invalid coordinates "
                f"(lat={lat}, lon={lon}), skipping"
            )
            continue

        record.pop("_mds_timestamp_raw", None)
        records.append(record)

    logger.info(
        f"Compressed packet parse complete: {len(records)} records from "
        f"{len(payload)} bytes"
    )

    return ParsedPacket(
        packet_type=PacketType.COMPRESSED,
        records=records,
        raw_hex=data.hex(),
        checksum=checksum,
        has_unsent_data=has_unsent,
    )


def _parse_minimum_data_set(mds: bytes) -> dict:
    """Parse the 10-byte Minimum Data Set from a compressed record.

    Bits are read MSB-first per byte (matching Traccar's BitBuffer):
      bit      0: reserved (skip)
      bits  1-25: timestamp (25 bits, seconds since Jan 1 of current year)
      bit     26: GPS validity (0 = valid, 1 = invalid)
      bits 27-48: longitude (22 bits, unsigned -> 360*raw/2^22 - 180)
      bits 49-69: latitude (21 bits, unsigned -> 180*raw/2^21 - 90)
      bit     70: alarm flag
      bits 71-79: unused
    """
    bits = "".join(format(b, "08b") for b in mds)

    timestamp_raw = int(bits[1:26], 2)
    gps_valid = int(bits[26]) == 0
    lon_raw = int(bits[27:49], 2)
    lat_raw = int(bits[49:70], 2)
    alarm = int(bits[70]) == 1

    longitude = 360.0 * lon_raw / 4194304.0 - 180.0
    latitude = 180.0 * lat_raw / 2097152.0 - 90.0

    now = datetime.now(tz=timezone.utc)
    year_start = datetime(now.year, 1, 1, tzinfo=timezone.utc)
    dt = year_start + timedelta(seconds=timestamp_raw)

    return {
        "dateTime": dt,
        "gps_valid": gps_valid,
        "latitude": round(latitude, 6),
        "longitude": round(longitude, 6),
        "alarm": alarm,
        "_mds_timestamp_raw": timestamp_raw,
    }


# ---------------------------------------------------------------------------
# Main packet (0x01) TLV payload parser
# ---------------------------------------------------------------------------

def _read_tlv_tag_data(
    payload: bytes, offset: int, tag_id: int, tag_meta: dict
) -> tuple[bytes | None, int]:
    """Read a single TLV tag's data bytes. Returns (data, bytes_consumed) or (None, 0)."""
    i = offset
    tag_length = tag_meta["length"]

    if tag_meta.get("variable"):
        remaining = len(payload) - i
        actual_length = min(tag_length, remaining)
        if actual_length < 4:
            logger.warning(
                f"Tag 0x{tag_id:02X} ({tag_meta['description']}) variable: "
                f"only {remaining} bytes remain, skipping"
            )
            return None, 0
        return payload[i:i + actual_length], actual_length

    if i + tag_length > len(payload):
        logger.warning(
            f"Tag 0x{tag_id:02X} ({tag_meta['description']}) needs {tag_length} bytes "
            f"but only {len(payload) - i} remain at offset {i}"
        )
        return None, 0

    return payload[i:i + tag_length], tag_length


def _parse_extended_tags_section(
    ext_data: bytes, current_record: dict
) -> None:
    """Parse individual extended tags from the 0xFE section data.

    Extended tags have 2-byte tag IDs followed by their data.
    Parsed values are merged into current_record; unparsed data stored as raw hex.
    """
    i = 0
    parsed_count = 0
    while i + 2 <= len(ext_data):
        ext_tag_id = struct.unpack_from("<H", ext_data, i)[0]
        i += 2

        ext_meta = get_extended_tag(ext_tag_id)
        if ext_meta is None:
            # Unknown extended tag — store remaining as raw and stop
            current_record["extended_data_raw"] = ext_data[i - 2:].hex()
            logger.debug(
                f"Unknown extended tag 0x{ext_tag_id:04X} at offset {i - 2}, "
                f"storing remaining {len(ext_data) - i + 2} bytes as raw"
            )
            return

        tag_size = ext_meta["length"]
        if i + tag_size > len(ext_data):
            logger.debug(
                f"Extended tag 0x{ext_tag_id:04X} needs {tag_size} bytes "
                f"but only {len(ext_data) - i} remain"
            )
            break

        tag_data = ext_data[i:i + tag_size]
        i += tag_size

        parser_name = ext_meta.get("parser")
        if parser_name:
            parsed = dispatch_tag(parser_name, tag_data, ext_meta)
            current_record.update(parsed)
            parsed_count += 1

    if parsed_count > 0:
        logger.info(f"  Extended tags: parsed {parsed_count} tags")


def _handle_extended_tlv_tag(
    payload: bytes, offset: int, tag_meta: dict, current_record: dict
) -> int:
    """Handle the 0xFE extended tags indicator in TLV mode. Returns bytes consumed."""
    i = offset
    ext_length_bytes = tag_meta["length"]
    if i + ext_length_bytes > len(payload):
        return -1

    ext_section_length = struct.unpack_from("<H", payload, i)[0]
    i += ext_length_bytes

    ext_data = payload[i:i + ext_section_length]
    i += ext_section_length

    logger.info(f"  Tag 0xFE (extended): section_length={ext_section_length}")

    # Parse individual extended tags from the section
    _parse_extended_tags_section(ext_data, current_record)

    return i - offset


def _process_tlv_tag(
    payload: bytes, offset: int, tag_id: int, tag_meta: dict,
    current_record: dict, records: list[dict],
) -> int:
    """Process one TLV tag: read data, dispatch parser, handle IMEI splits.

    Returns new offset, or -1 to stop parsing.
    """
    tag_data, consumed = _read_tlv_tag_data(payload, offset, tag_id, tag_meta)
    if tag_data is None:
        return -1

    if tag_id == 0x03 and current_record and "imei" in current_record:
        records.append(current_record.copy())
        current_record.clear()

    parser_name = tag_meta.get("parser")
    if parser_name:
        parsed = dispatch_tag(parser_name, tag_data, tag_meta)
        current_record.update(parsed)
        logger.info(
            f"  Tag 0x{tag_id:02X} ({tag_meta['description']}): "
            f"{tag_meta['length']}b, parsed={parsed}"
        )

    return offset + consumed


def _extract_tags_from_payload(payload: bytes) -> list[dict]:
    """Extract TLV tags from payload bytes. Splits multi-record payloads by IMEI tag."""
    records: list[dict] = []
    current_record: dict = {}
    i = 0
    tags_found: list[str] = []

    logger.info(f"Parsing payload: {len(payload)} bytes, hex={payload.hex()}")

    while i < len(payload):
        tag_id = payload[i]
        tag_meta = get_tag(tag_id)

        if tag_meta is None:
            logger.warning(
                f"Unknown tag 0x{tag_id:02X} at offset {i}/{len(payload)}, "
                f"remaining bytes: {payload[i:].hex()}, stopping parse. "
                f"Tags parsed so far: {tags_found}"
            )
            break

        i += 1  # Move past tag ID

        if tag_id == 0xFE:
            consumed = _handle_extended_tlv_tag(payload, i, tag_meta, current_record)
            if consumed < 0:
                break
            i += consumed
            tags_found.append("0xFE(ext)")
            break  # Extended tags are at the end

        new_offset = _process_tlv_tag(
            payload, i, tag_id, tag_meta, current_record, records
        )
        if new_offset < 0:
            break
        i = new_offset
        tags_found.append(f"0x{tag_id:02X}({tag_meta['description']})")

    has_gps = "latitude" in current_record and current_record.get("latitude") is not None
    has_speed = "speed" in current_record
    logger.info(
        f"Payload parse complete: {len(tags_found)} tags={tags_found}, "
        f"has_gps={has_gps}, has_speed={has_speed}, "
        f"records={len(records) + (1 if current_record else 0)}"
    )

    if current_record:
        records.append(current_record)

    return records


def build_ack(packet: bytes) -> bytes:
    """Build ACK response: [0x02][CRC_lo][CRC_hi].

    The ACK contains the CRC of the received packet (without its own CRC).
    """
    crc = calculate_crc(packet[:-2])
    return bytes([0x02]) + crc.to_bytes(2, "little")
