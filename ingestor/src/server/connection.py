"""Per-socket connection handler with buffer management."""
import struct
import logging
import time

from src.protocol.crc import validate_packet_crc

logger = logging.getLogger(__name__)

# Minimum packet size: header(1) + length(2) + min_payload(1) + crc(2) = 6
MIN_PACKET_SIZE = 6
MAX_PACKET_SIZE = 15360


class ConnectionHandler:
    def __init__(self, client_address: str):
        self.client_address = client_address
        self._buffer = bytearray()
        self.last_activity = time.monotonic()
        self.packets_received = 0
        self.bytes_received = 0
        self.crc_failures = 0

    def feed_data(self, data: bytes) -> None:
        """Append received data to the internal buffer."""
        self._buffer.extend(data)
        self.bytes_received += len(data)
        self.last_activity = time.monotonic()
        logger.debug(
            f"[{self.client_address}] Received {len(data)} bytes, "
            f"buffer now {len(self._buffer)} bytes, hex={data.hex()}"
        )

    def extract_packets(self) -> list[bytes]:
        """Extract all complete packets from the buffer.

        Returns a list of complete packet bytes. Incomplete data stays in the buffer.
        
        Edge cases handled:
        - Unknown headers (0x01, 0x08): Dropped byte-by-byte until known header found
        - Oversized packets: Logged and dropped if exceeding MAX_PACKET_SIZE
        - CRC failures: Logged, counter incremented, packet dropped
        - Fragmented packets: Buffered until complete before extraction
        - Incomplete packets: Remain in buffer until more data arrives
        
        Returns:
            List of complete, valid packets with correct CRC
        """
        packets = []

        while len(self._buffer) >= MIN_PACKET_SIZE:
            header = self._buffer[0]

            # Only process known headers
            if header not in (0x01, 0x08):
                logger.warning(
                    f"[{self.client_address}] Unknown header 0x{header:02X}, dropping byte"
                )
                self._buffer.pop(0)
                continue

            # Need at least 3 bytes to read length
            if len(self._buffer) < 3:
                break

            # Read length field (2 bytes LE, mask off unsent bit)
            length_raw = struct.unpack_from("<H", self._buffer, 1)[0]
            payload_length = length_raw & 0x7FFF

            # Total packet size: header(1) + length_field(2) + payload + crc(2)
            total_size = 1 + 2 + payload_length + 2

            if total_size > MAX_PACKET_SIZE:
                logger.error(
                    f"[{self.client_address}] Packet claims {total_size} bytes, exceeds max. Dropping."
                )
                self._buffer.pop(0)
                continue

            # Wait for complete packet
            if len(self._buffer) < total_size:
                break

            packet = bytes(self._buffer[:total_size])

            if validate_packet_crc(packet):
                packets.append(packet)
                self.packets_received += 1
                logger.info(
                    f"[{self.client_address}] Valid packet extracted: "
                    f"{total_size} bytes (payload={payload_length}), "
                    f"header=0x{header:02X}, hex={packet.hex()}"
                )
            else:
                self.crc_failures += 1
                logger.warning(
                    f"[{self.client_address}] CRC failed, dropping packet ({total_size} bytes), "
                    f"hex={packet.hex()} "
                    f"[total_crc_failures={self.crc_failures}]"
                )

            del self._buffer[:total_size]

        return packets
