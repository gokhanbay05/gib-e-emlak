from fastapi import APIRouter

from app.routers.chat import router as chat_router
from app.routers.reviews import router as reviews_router

router = APIRouter(tags=["Değerlendirmeler & Uygulama İçi Mesajlaşma"])
router.include_router(reviews_router)
router.include_router(chat_router)
