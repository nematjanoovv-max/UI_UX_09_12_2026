"""Narx anomaliyalarini aniqlash moduli (IQR + Z-score).

Mustaqil, tashqi bog'liqliksiz (faqat stdlib) — backend `analytics.py` shu modulni
chaqiradi. Nuqta anomaliya hisoblanadi agar |z| >= 2.0 YOKI IQR qo'g'irchoq
(fence) chegarasidan tashqarida bo'lsa.
"""

from __future__ import annotations

import statistics
from dataclasses import dataclass, field
from typing import Sequence

Z_THRESHOLD = 2.0
IQR_MULTIPLIER = 1.5


@dataclass
class AnomalyReport:
    masks: list[bool] = field(default_factory=list)
    zscores: list[float] = field(default_factory=list)
    iqr_masks: list[bool] = field(default_factory=list)
    lower_bound: float | None = None
    upper_bound: float | None = None

    @property
    def indices(self) -> list[int]:
        return [index for index, flag in enumerate(self.masks) if flag]

    @property
    def count(self) -> int:
        return sum(self.masks)


def zscore_anomalies(values: Sequence[float], threshold: float = Z_THRESHOLD) -> list[bool]:
    """|z| >= threshold bo'lgan nuqtalarni belgilaydi."""
    cleaned = [float(value) for value in values]
    if len(cleaned) < 3:
        return [False] * len(cleaned)
    mean = statistics.fmean(cleaned)
    stdev = statistics.pstdev(cleaned)
    if stdev == 0:
        return [False] * len(cleaned)
    return [abs((value - mean) / stdev) >= threshold for value in cleaned]


def iqr_anomalies(values: Sequence[float], k: float = IQR_MULTIPLIER) -> list[bool]:
    """Tukey fence: [Q1 - k*IQR, Q3 + k*IQR] oralig'idan tashqari nuqtalar."""
    cleaned = [float(value) for value in values]
    if len(cleaned) < 4:
        return [False] * len(cleaned)
    q1, _, q3 = statistics.quantiles(cleaned, n=4, method="inclusive")
    iqr = q3 - q1
    if iqr == 0:
        return [False] * len(cleaned)
    lower = q1 - k * iqr
    upper = q3 + k * iqr
    return [value < lower or value > upper for value in cleaned]


def compute_zscores(values: Sequence[float]) -> list[float]:
    cleaned = [float(value) for value in values]
    if len(cleaned) < 2:
        return [0.0] * len(cleaned)
    mean = statistics.fmean(cleaned)
    stdev = statistics.pstdev(cleaned)
    if stdev == 0:
        return [0.0] * len(cleaned)
    return [round((value - mean) / stdev, 3) for value in cleaned]


def detect_anomalies(values: Sequence[float]) -> AnomalyReport:
    """Z-score va IQR natijalarini birlashtirib to'liq hisobot qaytaradi."""
    cleaned = [float(value) for value in values]
    report = AnomalyReport(
        masks=[],
        zscores=compute_zscores(cleaned),
        iqr_masks=iqr_anomalies(cleaned),
    )
    if len(cleaned) >= 4:
        q1, _, q3 = statistics.quantiles(cleaned, n=4, method="inclusive")
        iqr = q3 - q1
        report.lower_bound = round(q1 - IQR_MULTIPLIER * iqr, 2)
        report.upper_bound = round(q3 + IQR_MULTIPLIER * iqr, 2)

    z_masks = zscore_anomalies(cleaned)
    report.masks = [
        bool(z_flag or iqr_flag)
        for z_flag, iqr_flag in zip(z_masks, report.iqr_masks, strict=True)
    ]
    return report
