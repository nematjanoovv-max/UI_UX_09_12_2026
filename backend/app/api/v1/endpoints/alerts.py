from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.exceptions import AppError
from app.models.alert import Alert
from app.models.product import Product
from app.schemas.alert import AlertCursor, AlertRead
from app.schemas.common import MessageResponse

router = APIRouter(prefix="/alerts", tags=["alerts"])


@router.get("", response_model=AlertCursor)
async def list_alerts(
    unread_only: bool = Query(default=False),
    limit: int = Query(default=50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
) -> AlertCursor:
    stmt = select(Alert, Product.name).join(Product, Alert.product_id == Product.id)
    if unread_only:
        stmt = stmt.where(Alert.is_read.is_(False))
    stmt = stmt.order_by(Alert.created_at.desc(), Alert.id.desc()).limit(limit)
    rows = (await db.execute(stmt)).all()
    unread_count = await db.scalar(
        select(func.count(Alert.id)).where(Alert.is_read.is_(False))
    )
    items = [
        AlertRead(
            id=alert.id,
            product_id=alert.product_id,
            product_name=product_name,
            alert_type=alert.alert_type,
            old_price=float(alert.old_price),
            new_price=float(alert.new_price),
            change_percent=float(alert.change_percent),
            message=alert.message,
            is_read=alert.is_read,
            created_at=alert.created_at,
        )
        for alert, product_name in rows
    ]
    return AlertCursor(items=items, unread_count=int(unread_count or 0))


@router.patch("/read-all", response_model=MessageResponse)
async def read_all_alerts(db: AsyncSession = Depends(get_db)) -> MessageResponse:
    result = await db.execute(
        update(Alert).where(Alert.is_read.is_(False)).values(is_read=True)
    )
    await db.commit()
    count = result.rowcount or 0
    return MessageResponse(message=f"{count} ta bildirishnoma o'qilgan deb belgilandi.")


@router.patch("/{alert_id}/read", response_model=MessageResponse)
async def read_alert(alert_id: int, db: AsyncSession = Depends(get_db)) -> MessageResponse:
    alert = await db.get(Alert, alert_id)
    if alert is None:
        raise AppError("ALERT_NOT_FOUND", "Bildirishnoma topilmadi.", 404)
    alert.is_read = True
    await db.commit()
    return MessageResponse(message="Bildirishnoma o'qilgan deb belgilandi.")
