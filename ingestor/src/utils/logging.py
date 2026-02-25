import json
import logging
import sys
from datetime import datetime, timezone

from src.config import config


class JsonFormatter(logging.Formatter):
    """Structured JSON log formatter with extra fields support.
    
    Captures custom fields passed via logger.info("msg", extra={"key": "value"}).
    Useful for structured events like device_auto_registered, device_metadata_updated, etc.
    """

    # Standard LogRecord attributes to exclude from extra fields
    _STANDARD_ATTRS = frozenset({
        'name', 'msg', 'args', 'created', 'filename', 'funcName',
        'levelname', 'levelno', 'lineno', 'module', 'msecs',
        'pathname', 'process', 'processName', 'relativeCreated',
        'stack_info', 'thread', 'threadName', 'exc_info', 'exc_text', 
        'getMessage', 'taskName'  # Python 3.12+ adds taskName
    })

    def format(self, record: logging.LogRecord) -> str:
        log_entry = {
            "timestamp": datetime.fromtimestamp(record.created, tz=timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        
        # Capture extra fields from logger.info("msg", extra={...})
        for key, value in record.__dict__.items():
            if key not in self._STANDARD_ATTRS:
                log_entry[key] = value
        
        if record.exc_info and record.exc_info[1]:
            log_entry["exception"] = self.formatException(record.exc_info)
        
        return json.dumps(log_entry)


def setup_logging() -> None:
    """Configure structured JSON logging (idempotent).
    
    Safe to call multiple times. Clears existing handlers and sets up JSON formatting.
    """
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(JsonFormatter())

    root = logging.getLogger()
    root.setLevel(getattr(logging, config.log_level.upper(), logging.INFO))
    
    # Only clear if handlers exist (thread-safe idempotency)
    if root.handlers:
        root.handlers.clear()
    
    root.addHandler(handler)
