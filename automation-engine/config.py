from dotenv import load_dotenv
import os

load_dotenv()


class Settings:
    # CORS
    CORS_ORIGINS: list[str] = os.getenv(
        "CORS_ORIGINS", "http://localhost:3000"
    ).split(",")

    # Chrome window size
    WINDOW_WIDTH: int = int(os.getenv("WINDOW_WIDTH", 1280))
    WINDOW_HEIGHT: int = int(os.getenv("WINDOW_HEIGHT", 720))

    # Stream quality
    TARGET_FPS: int = int(os.getenv("TARGET_FPS", 15))
    JPEG_QUALITY: int = int(os.getenv("JPEG_QUALITY", 70))


settings = Settings()