import pytest
from unittest.mock import AsyncMock, MagicMock, patch

from src.database.writer import DatabaseWriter


@pytest.fixture
def writer():
    return DatabaseWriter(session_factory=AsyncMock())


def test_buffer_telemetry_row(writer):
    """Adding a row should buffer it."""
    writer.buffer_telemetry("867959035419043", {"latitude": -23.55, "speed": 80.0})
    assert len(writer._buffer) == 1


def test_buffer_flushes_at_threshold(writer):
    """Buffer should signal flush needed when threshold reached."""
    writer._batch_size = 3
    for i in range(3):
        writer.buffer_telemetry("867959035419043", {"latitude": float(i)})
    assert writer.should_flush() is True
