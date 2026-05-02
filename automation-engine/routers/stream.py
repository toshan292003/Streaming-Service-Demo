import asyncio
import base64
import logging
from io import BytesIO

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from PIL import Image
from selenium.common.exceptions import WebDriverException

from config import settings
from session import session_pool

logger = logging.getLogger(__name__)
router = APIRouter(tags=["stream"])


def _capture_frame(driver) -> str:
    """Screenshot -> JPEG -> base64 data URL."""
    png = driver.get_screenshot_as_png()
    img = Image.open(BytesIO(png)).convert("RGB")
    buf = BytesIO()
    img.save(buf, format="JPEG", quality=settings.JPEG_QUALITY)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


@router.websocket("/stream/{browser_id}")
async def stream(websocket: WebSocket, browser_id: str):
    await websocket.accept()
    client = websocket.client
    logger.info("Stream client connected: %s -> browser '%s'", client, browser_id)

    try:
        # Require the browser to already be open via POST /browser/open
        driver = session_pool.get_driver(browser_id)

        # Optionally navigate to a URL sent as the first message
        try:
            raw = await asyncio.wait_for(websocket.receive_text(), timeout=5.0)
            url = raw.strip()
            if url.startswith("http"):
                logger.info("Navigating browser '%s' to: %s", browser_id, url)
                await asyncio.to_thread(driver.get, url)
        except asyncio.TimeoutError:
            logger.info("No initial URL from %s — streaming current page.", client)

        frame_interval = 1 / settings.TARGET_FPS

        while True:
            # Re-fetch driver each frame — it may have been replaced by a /browser/open call
            driver = session_pool.get_driver(browser_id)
            frame = await asyncio.to_thread(_capture_frame, driver)
            await websocket.send_text(frame)
            await asyncio.sleep(frame_interval)

    except WebSocketDisconnect:
        logger.info("Stream client disconnected: %s (browser '%s')", client, browser_id)

    except WebDriverException as e:
        logger.error("WebDriver error on browser '%s': %s", browser_id, e)
        await websocket.close(code=1011, reason="WebDriver error")

    except Exception as e:
        logger.exception("Unexpected stream error for browser '%s': %s", browser_id, e)