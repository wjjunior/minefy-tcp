import asyncio
import logging
import signal

from src.utils.logging import setup_logging
from src.server.tcp_server import TcpServer

logger = logging.getLogger(__name__)


async def main() -> None:
    setup_logging()
    logger.info("Starting Minefy TCP Server...")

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


if __name__ == "__main__":
    asyncio.run(main())
