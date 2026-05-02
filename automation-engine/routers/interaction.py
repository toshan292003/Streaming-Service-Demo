import asyncio
import logging

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from selenium import webdriver
from selenium.common.exceptions import WebDriverException, NoSuchElementException
from selenium.webdriver.common.by import By
from selenium.webdriver.common.action_chains import ActionChains

from session import SessionInfo, session_pool

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/interact", tags=["interaction"])


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------

class ClickRequest(BaseModel):
    x: int | None = None
    y: int | None = None
    selector: str | None = None

class TypeRequest(BaseModel):
    text: str
    selector: str | None = None

class ScrollRequest(BaseModel):
    delta_x: int = 0
    delta_y: int = 0
    selector: str | None = None


# ---------------------------------------------------------------------------
# Fan-out helper
# ---------------------------------------------------------------------------

async def _fanout(sessions: list[SessionInfo], coro_fn) -> list[dict]:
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
# Helpers
# ---------------------------------------------------------------------------

def _find(driver: webdriver.Chrome, selector: str):
    try:
        return driver.find_element(By.CSS_SELECTOR, selector)
    except NoSuchElementException:
        raise HTTPException(status_code=404, detail=f"Element not found: '{selector}'")


# ---------------------------------------------------------------------------
# Click — fans out to ALL active sessions
# ---------------------------------------------------------------------------

@router.post("/click", summary="Click in all active browsers")
async def click(body: ClickRequest):
    if body.selector is None and (body.x is None or body.y is None):
        raise HTTPException(
            status_code=422,
            detail="Provide either 'selector' or both 'x' and 'y'.",
        )

    sessions = session_pool.get_all_sessions()

    async def _click(session: SessionInfo):
        driver = session.driver
        try:
            if body.selector:
                el = await asyncio.to_thread(_find, driver, body.selector)
                await asyncio.to_thread(el.click)
                return {"clicked": "selector", "selector": body.selector}
            else:
                def _click_coords():
                    ActionChains(driver).move_by_offset(0, 0).perform()
                    ActionChains(driver) \
                        .move_to_element_with_offset(
                            driver.find_element(By.TAG_NAME, "body"), body.x, body.y
                        ) \
                        .click() \
                        .perform()
                await asyncio.to_thread(_click_coords)
                return {"clicked": "coordinates", "x": body.x, "y": body.y}
        except HTTPException:
            raise
        except WebDriverException as e:
            raise HTTPException(status_code=502, detail=str(e))

    return {"results": await _fanout(sessions, _click)}


# ---------------------------------------------------------------------------
# Type — fans out to ALL active sessions
# ---------------------------------------------------------------------------

@router.post("/type", summary="Type text in all active browsers")
async def type_text(body: TypeRequest):
    sessions = session_pool.get_all_sessions()

    async def _type(session: SessionInfo):
        driver = session.driver
        try:
            if body.selector:
                el = await asyncio.to_thread(_find, driver, body.selector)
                await asyncio.to_thread(el.clear)
                await asyncio.to_thread(el.send_keys, body.text)
                return {"typed": body.text, "into": body.selector}
            else:
                await asyncio.to_thread(
                    ActionChains(driver).send_keys(body.text).perform
                )
                return {"typed": body.text, "into": "active element"}
        except HTTPException:
            raise
        except WebDriverException as e:
            raise HTTPException(status_code=502, detail=str(e))

    return {"results": await _fanout(sessions, _type)}


# ---------------------------------------------------------------------------
# Scroll — fans out to ALL active sessions
# ---------------------------------------------------------------------------

@router.post("/scroll", summary="Scroll in all active browsers")
async def scroll(body: ScrollRequest):
    sessions = session_pool.get_all_sessions()

    async def _scroll(session: SessionInfo):
        driver = session.driver
        try:
            if body.selector:
                el = await asyncio.to_thread(_find, driver, body.selector)
                await asyncio.to_thread(
                    driver.execute_script,
                    "arguments[0].scrollIntoView({behavior: 'smooth', block: 'center'});",
                    el,
                )
                return {"scrolled": "element into view", "selector": body.selector}
            else:
                await asyncio.to_thread(
                    driver.execute_script,
                    f"window.scrollBy({{left: {body.delta_x}, top: {body.delta_y}, behavior: 'smooth'}});",
                )
                return {"scrolled": "page", "delta_x": body.delta_x, "delta_y": body.delta_y}
        except HTTPException:
            raise
        except WebDriverException as e:
            raise HTTPException(status_code=502, detail=str(e))

    return {"results": await _fanout(sessions, _scroll)}