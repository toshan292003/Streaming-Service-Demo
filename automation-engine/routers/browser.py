import asyncio
import base64
import logging
from io import BytesIO
from typing import Any

from fastapi import APIRouter, HTTPException, Query
from PIL import Image
from pydantic import BaseModel, HttpUrl
from selenium import webdriver
from selenium.common.exceptions import WebDriverException

from config import settings
from session import BrowserConfig, SessionInfo, session_pool

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/browser", tags=["browser"])


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------

class OpenRequest(BaseModel):
    browser_id: str | None = None
    headless: bool = True
    mobile: bool = False
    incognito: bool = False

class NavigateRequest(BaseModel):
    url: HttpUrl

class JSRequest(BaseModel):
    script: str
    args: list[Any] = []


# ---------------------------------------------------------------------------
# Fan-out helper
# ---------------------------------------------------------------------------

async def _fanout(sessions: list[SessionInfo], coro_fn) -> list[dict]:
    """
    Run coro_fn(session) concurrently across all sessions.
    Each result is tagged with browser_id. Errors are caught per-session
    so one failing browser doesn't abort the others.
    """
    async def _run(session: SessionInfo) -> dict:
        try:
            result = await coro_fn(session)
            return {"browser_id": session.browser_id, **result}
        except HTTPException as e:
            return {"browser_id": session.browser_id, "error": e.detail}
        except Exception as e:
            return {"browser_id": session.browser_id, "error": str(e)}

    return await asyncio.gather(*[_run(s) for s in sessions])


# ---------------------------------------------------------------------------
# Driver lifecycle
# ---------------------------------------------------------------------------

@router.post("/open", summary="Start a Chrome driver instance")
async def open_browser(body: OpenRequest):
    config = BrowserConfig(
        headless=body.headless,
        mobile=body.mobile,
        incognito=body.incognito,
    )
    browser_id, created = await session_pool.open(body.browser_id, config)
    return {
        "browser_id": browser_id,
        "started": created,
        "message": f"Browser '{browser_id}' started." if created else f"Browser '{browser_id}' was already running.",
        "config": {
            "headless": config.headless,
            "mobile": config.mobile,
            "incognito": config.incognito,
        },
    }


@router.post("/close", summary="Stop a Chrome driver instance")
async def close_browser(
    browser_id: str = Query("1", description="Browser instance ID ('1' or '2')")
):
    closed = await session_pool.close(browser_id)
    return {
        "browser_id": browser_id,
        "stopped": closed,
        "message": f"Browser '{browser_id}' stopped." if closed else f"No browser '{browser_id}' was running.",
    }


@router.get("/status", summary="Status of all browser instances")
async def browser_status():
    return session_pool.status()


# ---------------------------------------------------------------------------
# Navigation — fans out to ALL active sessions
# ---------------------------------------------------------------------------

@router.post("/navigate", summary="Navigate all active browsers to a URL")
async def navigate(body: NavigateRequest):
    url = str(body.url)
    sessions = session_pool.get_all_sessions()

    async def _nav(session: SessionInfo):
        try:
            await asyncio.to_thread(session.driver.get, url)
            return {"url": session.driver.current_url, "title": session.driver.title}
        except WebDriverException as e:
            raise HTTPException(status_code=502, detail=str(e))

    return {"results": await _fanout(sessions, _nav)}


@router.post("/back", summary="Go back in all active browsers")
async def go_back():
    sessions = session_pool.get_all_sessions()

    async def _back(session: SessionInfo):
        try:
            await asyncio.to_thread(session.driver.back)
            return {"url": session.driver.current_url, "title": session.driver.title}
        except WebDriverException as e:
            raise HTTPException(status_code=502, detail=str(e))

    return {"results": await _fanout(sessions, _back)}


@router.post("/forward", summary="Go forward in all active browsers")
async def go_forward():
    sessions = session_pool.get_all_sessions()

    async def _forward(session: SessionInfo):
        try:
            await asyncio.to_thread(session.driver.forward)
            return {"url": session.driver.current_url, "title": session.driver.title}
        except WebDriverException as e:
            raise HTTPException(status_code=502, detail=str(e))

    return {"results": await _fanout(sessions, _forward)}


@router.post("/refresh", summary="Refresh all active browsers")
async def refresh():
    sessions = session_pool.get_all_sessions()

    async def _refresh(session: SessionInfo):
        try:
            await asyncio.to_thread(session.driver.refresh)
            return {"url": session.driver.current_url, "title": session.driver.title}
        except WebDriverException as e:
            raise HTTPException(status_code=502, detail=str(e))

    return {"results": await _fanout(sessions, _refresh)}


# ---------------------------------------------------------------------------
# Screenshot — fans out to ALL active sessions
# ---------------------------------------------------------------------------

@router.get("/screenshot", summary="Screenshot all active browsers (base64 JPEG)")
async def screenshot():
    sessions = session_pool.get_all_sessions()

    async def _shot(session: SessionInfo):
        try:
            png = await asyncio.to_thread(session.driver.get_screenshot_as_png)
            img = Image.open(BytesIO(png)).convert("RGB")
            buf = BytesIO()
            img.save(buf, format="JPEG", quality=settings.JPEG_QUALITY)
            data = base64.b64encode(buf.getvalue()).decode()
            return {
                "data": f"data:image/jpeg;base64,{data}",
                "url": session.driver.current_url,
            }
        except WebDriverException as e:
            raise HTTPException(status_code=502, detail=str(e))

    return {"results": await _fanout(sessions, _shot)}


# ---------------------------------------------------------------------------
# JavaScript — fans out to ALL active sessions
# ---------------------------------------------------------------------------

@router.post("/js", summary="Execute JavaScript in all active browsers")
async def run_js(body: JSRequest):
    sessions = session_pool.get_all_sessions()

    async def _js(session: SessionInfo):
        try:
            result = await asyncio.to_thread(
                session.driver.execute_script, body.script, *body.args
            )
            return {"result": result}
        except WebDriverException as e:
            raise HTTPException(status_code=502, detail=str(e))

    return {"results": await _fanout(sessions, _js)}