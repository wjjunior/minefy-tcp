import asyncio
import logging
import signal

from src.utils.logging import setup_logging, setup_db_logging, start_db_log_flusher, shutdown_db_logging
from src.server.tcp_server import TcpServer
from src.database.ensure_tables import ensure_ingestor_tables

logger = logging.getLogger(__name__)


async def main() -> None:
    setup_logging()
    logger.info("Starting Minefy TCP Server...")

    # Ensure ingestor_logs table exists, then enable DB logging
    await ensure_ingestor_tables()
    setup_db_logging()
    await start_db_log_flusher()
    logger.info("Database logging enabled — logs will be persisted to ingestor_logs table")

    server = TcpServer()

    loop = asyncio.get_event_loop()
    for sig in (signal.SIGINT, signal.SIGTERM):
        loop.add_signal_handler(sig, lambda: asyncio.create_task(server.stop()))

    try:
        await server.start()
    except asyncio.CancelledError:
        logger.info("Server shutdown requested")
    finally:
        await server.stop()
        await shutdown_db_logging()


if __name__ == "__main__":
    asyncio.run(main())
