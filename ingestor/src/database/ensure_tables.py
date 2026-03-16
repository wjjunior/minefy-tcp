"""Ensure ingestor-specific tables exist in the database."""
import logging

from src.database.engine import engine
from src.database.models import IngestorLog, ParserDivergence

logger = logging.getLogger(__name__)


async def ensure_ingestor_tables() -> None:
    """Create the ingestor-specific tables if they don't exist."""
    async with engine.begin() as conn:
        await conn.run_sync(
            IngestorLog.__table__.create,
            checkfirst=True,
        )
        await conn.run_sync(
            ParserDivergence.__table__.create,
            checkfirst=True,
        )
    logger.info("Ensured ingestor_logs and parser_divergences tables exist")
