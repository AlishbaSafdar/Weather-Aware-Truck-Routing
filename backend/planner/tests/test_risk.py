import pytest
from planner.services.risk import *


@pytest.mark.parametrize("mph,expected", [
    (10, LOW), (25, MODERATE), (34.9, MODERATE), (35, HIGH),
    (45, SEVERE), (54.9, SEVERE), (55, NO_TRAVEL),
])
def test_wind_bands(mph, expected):
    assert wind_level(mph) == expected


def test_rain_edges():
    assert rain_level(0.25) == HIGH
    assert rain_level(1.00) == SEVERE
    assert rain_level(1.01) == NO_TRAVEL


def test_snow_edges():
    assert snow_level(3.0) == SEVERE
    assert snow_level(3.1) == NO_TRAVEL


def test_heavy_load_wind_rules():
    assert assess(50, 0, 0, 31_000).level == NO_TRAVEL
    assert assess(50, 0, 0, 20_000).level == SEVERE
    assert assess(40, 0, 0, 41_000).level == SEVERE
    assert assess(40, 0, 0, 30_000).level == HIGH
    assert assess(56, 0, 0, 1_000).level == NO_TRAVEL