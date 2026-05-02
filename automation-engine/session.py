import asyncio
import logging
from dataclasses import dataclass

from fastapi import HTTPException, Query
from selenium import webdriver
from selenium.webdriver.chrome.options import Options

from config import settings

logger = logging.getLogger(__name__)

MAX_SESSIONS = 2
VALID_IDS = {"1", "2"}


# ---------------------------------------------------------------------------
# Browser config
# ---------------------------------------------------------------------------

@dataclass
class BrowserConfig:
    headless: bool = True
    mobile: bool = False
    incognito: bool = False


# ---------------------------------------------------------------------------
# Driver factory
# ---------------------------------------------------------------------------

def _build_driver(config: BrowserConfig) -> webdriver.Chrome:
    options = Options()

    if config.headless:
        options.add_argument("--headless=new")

    if config.incognito:
        options.add_argument("--incognito")

    if config.mobile:
        mobile_emulation = {"deviceName": "iPhone 12 Pro"}
        options.add_experimental_option("mobileEmulation", mobile_emulation)

    options.add_argument("--no-sandbox")
    options.add_argument("--disable-dev-shm-usage")
    options.add_argument("--disable-gpu")

    # Only set window size when not using mobile emulation
    # (mobile emulation sets its own viewport)
    if not config.mobile:
        options.add_argument(
            f"--window-size={settings.WINDOW_WIDTH},{settings.WINDOW_HEIGHT}"
        )

    return webdriver.Chrome(options=options)


# ---------------------------------------------------------------------------
# Session info
# ---------------------------------------------------------------------------

@dataclass
class SessionInfo:
    browser_id: str
    driver: webdriver.Chrome
    config: BrowserConfig

    def status(self) -> dict:
        try:
            return {
                "browser_id": self.browser_id,
                "active": True,
                "url": self.driver.current_url,
                "title": self.driver.title,
                "headless": self.config.headless,
                "mobile": self.config.mobile,
                "incognito": self.config.incognito,
            }
        except Exception:
            return {
                "browser_id": self.browser_id,
                "active": True,
                "url": "unknown",
                "title": "unknown",
                "headless": self.config.headless,
                "mobile": self.config.mobile,
                "incognito": self.config.incognito,
            }


# ---------------------------------------------------------------------------
# Session pool
# ---------------------------------------------------------------------------

class SessionPool:
    """Manages up to MAX_SESSIONS (2) independent Chrome driver instances."""

    def __init__(self) -> None:
        self._sessions: dict[str, SessionInfo] = {}
        self._lock = asyncio.Lock()

    def _next_available_id(self) -> str | None:
        """Return the lowest unused browser ID, or None if pool is full."""
        for bid in sorted(VALID_IDS):
            if bid not in self._sessions:
                return bid
        return None

    def get_driver(self, browser_id: str) -> webdriver.Chrome:
        """Return driver for browser_id or raise 503."""
        session = self._sessions.get(browser_id)
        if session is None:
            raise HTTPException(
                status_code=503,
                detail=f"No active session for browser_id '{browser_id}'.",
            )
        return session.driver

    def get_all_sessions(self) -> list[SessionInfo]:
        """Return all active sessions. Raises 503 if none are running."""
        sessions = list(self._sessions.values())
        if not sessions:
            raise HTTPException(
                status_code=503,
                detail="No active browser sessions.",
            )
        return sessions

    async def open(
        self,
        browser_id: str | None,
        config: BrowserConfig,
    ) -> tuple[str, bool]:
        """
        Open a browser session.

        - If browser_id given and already running  -> return (id, False)
        - If browser_id given and slot is free     -> start it
        - If browser_id is None                    -> auto-assign next free slot
        - If pool is full                          -> raise 409

        Returns (browser_id, was_created).
        """
        async with self._lock:
            if browser_id is not None and browser_id not in VALID_IDS:
                raise HTTPException(
                    status_code=422,
                    detail=f"Invalid browser_id '{browser_id}'. Must be one of {sorted(VALID_IDS)}.",
                )

            target_id = browser_id or self._next_available_id()

            if target_id is None:
                raise HTTPException(
                    status_code=409,
                    detail=f"Session pool is full ({MAX_SESSIONS} browsers already running).",
                )

            if target_id in self._sessions:
                logger.info("Browser '%s' already running — skipping open.", target_id)
                return target_id, False

            logger.info(
                "Starting browser '%s' (headless=%s, mobile=%s, incognito=%s)...",
                target_id, config.headless, config.mobile, config.incognito,
            )
            driver = await asyncio.to_thread(_build_driver, config)
            self._sessions[target_id] = SessionInfo(
                browser_id=target_id, driver=driver, config=config
            )
            logger.info("Browser '%s' ready.", target_id)
            return target_id, True

    async def close(self, browser_id: str) -> bool:
        """Close a specific session. Returns True if it was running."""
        async with self._lock:
            session = self._sessions.pop(browser_id, None)
            if session is None:
                return False
            logger.info("Closing browser '%s'...", browser_id)
            await asyncio.to_thread(session.driver.quit)
            logger.info("Browser '%s' closed.", browser_id)
            return True

    async def close_all(self) -> None:
        """Close every open session. Called on server shutdown."""
        for browser_id in list(self._sessions.keys()):
            await self.close(browser_id)

    def status(self) -> dict:
        return {
            "active_count": len(self._sessions),
            "max_sessions": MAX_SESSIONS,
            "slots_available": MAX_SESSIONS - len(self._sessions),
            "sessions": [s.status() for s in self._sessions.values()],
        }


# ---------------------------------------------------------------------------
# Singleton
# ---------------------------------------------------------------------------

session_pool = SessionPool()


# ---------------------------------------------------------------------------
# FastAPI dependency
# ---------------------------------------------------------------------------

def require_session(
    browser_id: str = Query("1", description="Browser instance ID ('1' or '2')")
) -> webdriver.Chrome:
    """Inject the active driver for the requested browser_id, or raise 503."""
    return session_pool.get_driver(browser_id)