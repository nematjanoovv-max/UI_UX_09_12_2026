from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel


class DealScoreFactor(BaseModel):
    key: str
    label: str
    points: int
    tone: str
    detail: str


class DealScoreRead(BaseModel):
    score: int | None = None
    grade: str
    tone: str
    factors: list[DealScoreFactor]


class XrayEventRead(BaseModel):
    event_type: str
    label: str
    description: str
    occurred_at: datetime
    price: float | None = None
    previous_price: float | None = None
    change_percent: float | None = None
    severity: str


class TargetHorizonRead(BaseModel):
    days: int
    probability: float | None = None
    expected_days: int | None = None
    sample_windows: int = 0
    label: str


class TargetOutlookRead(BaseModel):
    target: float
    target_source: str
    recommendation: str
    recommendation_label: str
    reason: str
    confidence: str
    expected_days: int | None = None
    horizons: list[TargetHorizonRead]
    note: str


class InsightEvidenceRead(BaseModel):
    label: str
    detail: str
    tone: str


class InvestigationRead(BaseModel):
    headline: str
    summary: str
    evidence: list[InsightEvidenceRead]
    confidence: str


class ProductInsightsRead(BaseModel):
    product_id: int
    deal_score: DealScoreRead
    events: list[XrayEventRead]
    target_outlook: TargetOutlookRead
    investigation: InvestigationRead
    median_price: float | None = None
    generated_at: datetime
