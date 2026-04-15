"""Async TCP server for GalileoSky devices."""
import asyncio
import logging
import time

from src.config import config
from src.database.engine import async_session
from src.database.sample_collector import SampleCollector
from src.database.writer import DatabaseWriter
from src.protocol.packet_parser import parse_packet, build_ack
from src.pubsub.publisher import RedisPublisher
from src.server.connection import ConnectionHandler
from src.validation.flespi_validator import FlespiValidator

logger = logging.getLogger(__name__)


class TcpServer:
    def __init__(self):
        self._server: asyncio.Server | None = None
        self._connections: dict[str, ConnectionHandler] = {}
        self._publisher = RedisPublisher()
        self._writer = DatabaseWriter(session_factory=async_session, publisher=self._publisher)
        self._sample_collector = SampleCollector(session_factory=async_session)
        self._flush_task: asyncio.Task | None = None

        # Flespi validation (temporary — remove when parser converges)
        self._flespi_validator: FlespiValidator | None = None
        if config.flespi_validation_enabled:
            self._flespi_validator = FlespiValidator(config, async_session)

    async def start(self) -> None:
        """Start the TCP server."""
        await self._sample_collector.load_existing_hashes()
        await self._publisher.connect()
        self._server = await asyncio.start_server(
            self._handle_connection,
            host=config.tcp_host,
            port=config.tcp_port,
        )
        self._flush_task = asyncio.create_task(self._periodic_flush())

        addr = self._server.sockets[0].getsockname()
        logger.info(f"TCP server listening on {addr[0]}:{addr[1]}")

        async with self._server:
            await self._server.serve_forever()

    async def stop(self) -> None:
        """Stop the TCP server."""
        if self._flush_task:
            self._flush_task.cancel()
        if self._server:
            self._server.close()
            await self._server.wait_closed()
        # Final flush
        await self._writer.flush()
        if self._flespi_validator:
            await self._flespi_validator.close()
        await self._publisher.close()
        logger.info("TCP server stopped")

    async def _handle_connection(
        self, reader: asyncio.StreamReader, writer: asyncio.StreamWriter
    ) -> None:
        """Handle a single device connection."""
        peer = writer.get_extra_info("peername")
        client_address = f"{peer[0]}:{peer[1]}" if peer else "unknown"
        handler = ConnectionHandler(client_address)
        self._connections[client_address] = handler

        connection_imei: str | None = None
        # Wall-clock start used to enforce the TTL. We keep this local
        # (rather than on ConnectionHandler) so the TTL check stays in the
        # server layer and cannot be accidentally reset by packet activity.
        connection_start = time.monotonic()
        connection_ttl = float(config.connection_ttl)

        try:
            while True:
                # Enforce TTL before every read: even if the device sends a
                # packet every (socket_timeout - 1)s, it cannot hold the
                # connection open forever.
                elapsed = time.monotonic() - connection_start
                remaining_ttl = connection_ttl - elapsed
                if remaining_ttl <= 0:
                    logger.warning(
                        "Connection TTL exceeded — closing",
                        extra={
                            "event": "connection_ttl_exceeded",
                            "client_address": client_address,
                            "elapsed_secs": round(elapsed, 2),
                            "ttl_secs": connection_ttl,
                            "imei": connection_imei,
                        },
                    )
                    break

                # Bound the read by min(socket_timeout, remaining_ttl) so a
                # stalled connection wakes up no later than the TTL boundary.
                read_timeout = min(float(config.socket_timeout), remaining_ttl)
                try:
                    data = await asyncio.wait_for(
                        reader.read(8192),
                        timeout=read_timeout,
                    )
                except asyncio.TimeoutError:
                    # Either the socket is idle (socket_timeout path) or the
                    # TTL clock just wrapped around. Re-check TTL at the top
                    # of the loop to decide which one.
                    if time.monotonic() - connection_start >= connection_ttl:
                        continue
                    logger.warning(f"[{client_address}] Socket timeout")
                    break

                if not data:
                    break

                handler.feed_data(data)
                packets = handler.extract_packets()

                for packet in packets:
                    parsed_records = None
                    parse_error = None
                    try:
                        result = parse_packet(packet)
                        parsed_records = result.records
                        logger.info(
                            f"[{client_address}] Parsed packet: "
                            f"{len(packet)} bytes, type={result.packet_type.name}, "
                            f"records={len(result.records)}"
                        )
                        for idx, record in enumerate(result.records):
                            imei = record.get("imei") or connection_imei
                            has_gps = record.get("latitude") is not None
                            has_speed = record.get("speed") is not None
                            record_keys = list(record.keys())
                            logger.info(
                                f"[{client_address}] Record {idx}: "
                                f"imei={imei}, has_gps={has_gps}, has_speed={has_speed}, "
                                f"keys={record_keys}"
                            )
                            if not imei:
                                logger.warning(f"[{client_address}] Record {idx}: no IMEI, skipping")
                                continue

                            if connection_imei is None:
                                connection_imei = imei
                                try:
                                    await self._publisher.publish_device_connected(
                                        imei=imei,
                                        client_address=client_address,
                                    )
                                except Exception:
                                    pass

                            self._writer.buffer_telemetry(imei, {
                                **record,
                                "raw_packet": packet,
                            })

                        # Send ACK
                        ack = build_ack(packet)
                        writer.write(ack)
                        await writer.drain()

                        if self._writer.should_flush():
                            await self._writer.flush()

                    except ValueError as e:
                        parse_error = str(e)
                        logger.error(f"[{client_address}] Parse error: {e}")
                    except Exception as e:
                        parse_error = str(e)
                        logger.error(f"[{client_address}] Processing error: {e}")

                    # Collect unique raw packets as test fixtures (fire-and-forget)
                    try:
                        header_byte = packet[0] if packet else 0
                        ptype = "COMPRESSED" if header_byte == 0x08 else "MAIN"
                        preview = parsed_records[0] if parsed_records else None
                        first_imei = None
                        if parsed_records:
                            for rec in parsed_records:
                                if rec.get("imei"):
                                    first_imei = rec["imei"]
                                    break
                        await self._sample_collector.collect(
                            raw_packet=packet,
                            packet_type=ptype,
                            record_count=len(parsed_records) if parsed_records else 0,
                            device_imei=first_imei or connection_imei,
                            parse_error=parse_error,
                            parsed_preview=preview,
                            source_ip=peer[0] if peer else None,
                        )
                    except Exception:
                        pass

                    # Flespi validation (temporary — remove when parser converges)
                    if self._flespi_validator:
                        try:
                            await self._flespi_validator.validate(
                                raw_packet=packet,
                                parsed_records=parsed_records,
                                parse_error=parse_error,
                            )
                        except Exception as e:
                            logger.warning(f"Flespi validation error (non-blocking): {e}")

        except ConnectionResetError:
            logger.warning(f"[{client_address}] Connection reset")
        except Exception as e:
            logger.error(f"[{client_address}] Unexpected error: {e}")
        finally:
            # Publish device:disconnected
            if connection_imei:
                try:
                    await self._publisher.publish_device_disconnected(
                        imei=connection_imei,
                        client_address=client_address,
                        packets_received=handler.packets_received,
                        bytes_received=handler.bytes_received,
                    )
                except Exception:
                    pass

            # Flush remaining data for this connection
            try:
                await self._writer.flush()
            except Exception as e:
                logger.error(f"[{client_address}] Final flush failed: {e}")
            writer.close()
            self._connections.pop(client_address, None)
            logger.info(
                f"[{client_address}] Disconnected "
                f"(packets={handler.packets_received}, bytes={handler.bytes_received}, "
                f"crc_failures={handler.crc_failures})"
            )

    async def _periodic_flush(self) -> None:
        """Periodically flush buffered telemetry to database."""
        while True:
            await asyncio.sleep(config.batch_flush_interval)
            try:
                await self._writer.flush()
            except Exception as e:
                logger.error(f"Periodic flush failed: {e}")
