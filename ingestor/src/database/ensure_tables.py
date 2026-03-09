"""Ensure ingestor-specific tables exist in the database."""
import logging

from src.database.engine import engine
from src.database.models import IngestorLog

logger = logging.getLogger(__name__)


async def ensure_ingestor_tables() -> None:
    """Create the ingestor_logs table if it doesn't exist."""
    async with engine.begin() as conn:
        await conn.run_sync(
            IngestorLog.__table__.create,
            checkfirst=True,
        )
    logger.info("Ensured ingestor_logs table exists")
