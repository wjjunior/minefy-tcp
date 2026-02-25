"""Tests for structured JSON logging."""
import json
import logging
import sys

from src.utils.logging import JsonFormatter


def test_json_formatter_basic():
    """JsonFormatter should produce valid JSON with standard fields."""
    formatter = JsonFormatter()
    record = logging.LogRecord(
        name="test.logger",
        level=logging.INFO,
        pathname="/path/to/file.py",
        lineno=42,
        msg="Test message",
        args=(),
        exc_info=None,
    )
    
    output = formatter.format(record)
    parsed = json.loads(output)
    
    assert parsed["message"] == "Test message"
    assert parsed["level"] == "INFO"
    assert parsed["logger"] == "test.logger"
    assert "timestamp" in parsed
    # ISO 8601 format with timezone (e.g., 2024-01-01T12:00:00+00:00)
    assert "+00:00" in parsed["timestamp"] or parsed["timestamp"].endswith("Z")


def test_json_formatter_with_extra_fields():
    """JsonFormatter should capture extra fields from LogRecord."""
    formatter = JsonFormatter()
    record = logging.LogRecord(
        name="test.logger",
        level=logging.INFO,
        pathname="/path/to/file.py",
        lineno=42,
        msg="Device registered",
        args=(),
        exc_info=None,
    )
    
    # Add custom fields (like logger.info("msg", extra={...}))
    record.event = "device_auto_registered"
    record.imei = "867959035419043"
    record.device_id = 123
    
    output = formatter.format(record)
    parsed = json.loads(output)
    
    assert parsed["message"] == "Device registered"
    assert parsed["event"] == "device_auto_registered"
    assert parsed["imei"] == "867959035419043"
    assert parsed["device_id"] == 123


def test_json_formatter_with_exception():
    """JsonFormatter should capture and format exceptions."""
    formatter = JsonFormatter()
    
    try:
        raise ValueError("Test error")
    except ValueError:
        record = logging.LogRecord(
            name="test.logger",
            level=logging.ERROR,
            pathname="/path/to/file.py",
            lineno=42,
            msg="Error occurred",
            args=(),
            exc_info=sys.exc_info(),
        )
    
    output = formatter.format(record)
    parsed = json.loads(output)
    
    assert parsed["message"] == "Error occurred"
    assert parsed["level"] == "ERROR"
    assert "exception" in parsed
    assert "ValueError" in parsed["exception"]
    assert "Test error" in parsed["exception"]


def test_json_formatter_formatted_message():
    """JsonFormatter should format messages with arguments."""
    formatter = JsonFormatter()
    record = logging.LogRecord(
        name="test.logger",
        level=logging.WARNING,
        pathname="/path/to/file.py",
        lineno=42,
        msg="User %s logged in from %s",
        args=("alice", "192.168.1.1"),
        exc_info=None,
    )
    
    output = formatter.format(record)
    parsed = json.loads(output)
    
    assert parsed["message"] == "User alice logged in from 192.168.1.1"
    assert parsed["level"] == "WARNING"


def test_json_formatter_no_standard_attrs_leak():
    """JsonFormatter should not include standard LogRecord attributes in output."""
    formatter = JsonFormatter()
    record = logging.LogRecord(
        name="test.logger",
        level=logging.DEBUG,
        pathname="/path/to/file.py",
        lineno=42,
        msg="Debug message",
        args=(),
        exc_info=None,
    )
    
    output = formatter.format(record)
    parsed = json.loads(output)
    
    # Standard attrs should not appear as extra fields
    assert "pathname" not in parsed
    assert "lineno" not in parsed
    assert "funcName" not in parsed
    assert "process" not in parsed
    assert "thread" not in parsed
    
    # Only these should be present
    assert set(parsed.keys()) == {"timestamp", "level", "logger", "message"}
