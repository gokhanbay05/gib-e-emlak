from typing import Any

from fastapi import APIRouter, Request, Response

from app.core.config import settings
from app.services.analytics_service import queue_session_summary

router = APIRouter(
    prefix="/api/analytics",
    tags=["Analytics"],
    include_in_schema=False,
)


@router.get("/config")
def get_analytics_config() -> dict[str, str]:
    return {"clarityProjectId": settings.clarity_project_id or ""}


@router.post("/session", status_code=204)
async def ingest_session_summary(request: Request) -> Response:
    try:
        payload: dict[str, Any] = await request.json()
        if isinstance(payload, dict):
            queue_session_summary(payload, request)
    except Exception:
        pass
    return Response(status_code=204)
