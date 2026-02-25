"""GalileoSky packet parser.

Handles Main (0x01) packets. Compressed (0x08) support is a future task.
"""
import struct
import logging
from dataclasses import dataclass, field
from enum import Enum
from typing import Optional

from src.protocol.crc import calculate_crc, validate_packet_crc
from src.protocol.tags import STANDARD_TAGS, get_tag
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
        # COMPRESSED (0x08) - TODO: Task for compressed parser
        logger.warning("Compressed packet received but parser not yet implemented")
        return ParsedPacket(
            packet_type=PacketType.COMPRESSED,
            raw_hex=data.hex(),
            checksum=int.from_bytes(data[-2:], "little"),
        )


def _parse_main_packet(data: bytes) -> ParsedPacket:
    """Parse a Main Packet (header 0x01)."""
    length_raw = struct.unpack_from("<H", data, 1)[0]
    has_unsent = (length_raw & 0x8000) != 0
    payload_length = length_raw & 0x7FFF
    checksum = int.from_bytes(data[-2:], "little")

    # Payload starts after header(1) + length(2), ends before CRC(2)
    payload = data[3:-2]

    records = _extract_tags_from_payload(payload)

    return ParsedPacket(
        packet_type=PacketType.MAIN,
        records=records,
        raw_hex=data.hex(),
        checksum=checksum,
        has_unsent_data=has_unsent,
    )


def _extract_tags_from_payload(payload: bytes) -> list[dict]:
    """Extract TLV tags from payload bytes. Splits multi-record payloads by IMEI tag."""
    records = []
    current_record: dict = {}
    i = 0

    while i < len(payload):
        tag_id = payload[i]
        tag_meta = get_tag(tag_id)

        if tag_meta is None:
            logger.warning(f"Unknown tag 0x{tag_id:02X} at offset {i}, stopping parse")
            break

        i += 1  # Move past tag ID

        # Handle extended tags indicator
        if tag_id == 0xFE:
            ext_length_bytes = tag_meta["length"]
            if i + ext_length_bytes > len(payload):
                break
            ext_section_length = struct.unpack_from("<H", payload, i)[0]
            i += ext_length_bytes
            # Skip extended tags section for now (future task)
            # Store raw hex of extended section
            ext_data = payload[i:i + ext_section_length]
            current_record["extended_data_raw"] = ext_data.hex()
            i += ext_section_length
            break  # Extended tags are at the end

        tag_length = tag_meta["length"]

        if i + tag_length > len(payload):
            logger.warning(
                f"Tag 0x{tag_id:02X} needs {tag_length} bytes but only {len(payload) - i} remain"
            )
            break

        tag_data = payload[i:i + tag_length]
        i += tag_length

        # If we encounter a new IMEI tag and already have data, start a new record
        if tag_id == 0x03 and current_record and "imei" in current_record:
            records.append(current_record)
            current_record = {}

        parser_name = tag_meta.get("parser")
        if parser_name:
            parsed = dispatch_tag(parser_name, tag_data, tag_meta)
            current_record.update(parsed)

    if current_record:
        records.append(current_record)

    return records


def build_ack(packet: bytes) -> bytes:
    """Build ACK response: [0x02][CRC_lo][CRC_hi].

    The ACK contains the CRC of the received packet (without its own CRC).
    """
    crc = calculate_crc(packet[:-2])
    return bytes([0x02]) + crc.to_bytes(2, "little")
