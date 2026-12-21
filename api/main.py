"""Top-level ASGI entrypoint re-exporting StickerPrice FastAPI app."""

from api.app.main import app

__all__ = ["app"]
