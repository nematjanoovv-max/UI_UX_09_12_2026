from fastapi import APIRouter

from app.api.v1.endpoints import alerts, cron, health, products, system

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(products.router)
api_router.include_router(alerts.router)
api_router.include_router(cron.router)
api_router.include_router(system.router)
