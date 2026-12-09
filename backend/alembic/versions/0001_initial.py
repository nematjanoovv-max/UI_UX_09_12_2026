"""Boshlang'ich sxema: products, price_history, alerts.

Revision ID: 0001_initial
Revises:
Create Date: 2026-12-09
"""
from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0001_initial"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "products",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("url", sa.String(length=1024), nullable=False, unique=True),
        sa.Column("store_name", sa.String(length=100), nullable=False),
        sa.Column("currency", sa.String(length=10), nullable=False, server_default="UZS"),
        sa.Column("current_price", sa.Numeric(14, 2), nullable=False),
        sa.Column("price_uzs", sa.Numeric(14, 2), nullable=False),
        sa.Column("original_price", sa.Numeric(14, 2), nullable=True),
        sa.Column("target_price", sa.Numeric(14, 2), nullable=True),
        sa.Column(
            "discount_status",
            sa.String(length=30),
            nullable=False,
            server_default="INSUFFICIENT_DATA",
        ),
        sa.Column("is_all_time_low", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now()),
    )
    op.create_index("ix_products_url", "products", ["url"], unique=True)

    op.create_table(
        "price_history",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column(
            "product_id",
            sa.Integer(),
            sa.ForeignKey("products.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("price", sa.Numeric(14, 2), nullable=False),
        sa.Column("price_uzs", sa.Numeric(14, 2), nullable=False),
        sa.Column("original_price", sa.Numeric(14, 2), nullable=True),
        sa.Column("is_anomaly", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("recorded_at", sa.DateTime(), server_default=sa.func.now()),
    )
    op.create_index(
        "idx_price_history_product_date",
        "price_history",
        ["product_id", "recorded_at"],
    )

    op.create_table(
        "alerts",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column(
            "product_id",
            sa.Integer(),
            sa.ForeignKey("products.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("alert_type", sa.String(length=30), nullable=False),
        sa.Column("old_price", sa.Numeric(14, 2), nullable=False),
        sa.Column("new_price", sa.Numeric(14, 2), nullable=False),
        sa.Column("change_percent", sa.Numeric(6, 2), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("is_read", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
    )


def downgrade() -> None:
    op.drop_table("alerts")
    op.drop_index("idx_price_history_product_date", table_name="price_history")
    op.drop_table("price_history")
    op.drop_index("ix_products_url", table_name="products")
    op.drop_table("products")
