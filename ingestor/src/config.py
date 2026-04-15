import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Config:
    db_host: str = os.getenv("DB_HOST", "localhost")
    db_port: int = int(os.getenv("DB_PORT", "5433"))
    db_name: str = os.getenv("DB_NAME", "minefy_tcp")
    db_user: str = os.getenv("DB_USER", "minefy")
    db_password: str = os.getenv("DB_PASSWORD", "minefy_secret")
    tcp_port: int = int(os.getenv("TCP_PORT", "9281"))
    tcp_host: str = os.getenv("TCP_HOST", "0.0.0.0")
    log_level: str = os.getenv("LOG_LEVEL", "INFO")
    connection_ttl: int = int(os.getenv("CONNECTION_TTL", "600"))
    socket_timeout: int = int(os.getenv("SOCKET_TIMEOUT", "120"))
    batch_size: int = int(os.getenv("BATCH_SIZE", "50"))
    batch_flush_interval: float = float(os.getenv("BATCH_FLUSH_INTERVAL", "5.0"))
    # Hard cap on the in-memory retry buffer. When flush() fails repeatedly,
    # we drop the oldest rows beyond this cap instead of growing unboundedly.
    max_buffer_size: int = int(os.getenv("MAX_BUFFER_SIZE", "5000"))
    redis_url: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")

    # Flespi validation (temporary — remove when parser converges)
    flespi_validation_enabled: bool = os.getenv("FLESPI_VALIDATION_ENABLED", "false").lower() == "true"
    flespi_token: str = os.getenv("FLESPI_TOKEN", "")
    flespi_channel_id: int = int(os.getenv("FLESPI_CHANNEL_ID", "0"))
    flespi_channel_host: str = os.getenv("FLESPI_CHANNEL_HOST", "")
    flespi_channel_port: int = int(os.getenv("FLESPI_CHANNEL_PORT", "0"))
    flespi_poll_delay: float = float(os.getenv("FLESPI_POLL_DELAY", "1.0"))
    flespi_poll_max_retries: int = int(os.getenv("FLESPI_POLL_MAX_RETRIES", "3"))

    @property
    def database_url(self) -> str:
        return f"postgresql+asyncpg://{self.db_user}:{self.db_password}@{self.db_host}:{self.db_port}/{self.db_name}"


config = Config()
