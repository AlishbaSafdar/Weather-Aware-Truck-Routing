from datetime import datetime, timedelta, timezone

import pytest

from planner.services.sampling import build_checkpoints

DEPART = datetime(2026, 12, 15, 8, 0, tzinfo=timezone.utc)


def make_route():
    return {
        "points": [(30.0, -100.0), (30.0, -99.0), (30.0, -98.0)],
        "segment_miles": [50.0, 50.0],
        "segment_seconds": [3600.0, 3600.0],
        "distance_mi": 100.0,
        "duration_min": 120.0,
    }


def test_checkpoint_miles():
    cps = build_checkpoints(make_route(), DEPART, 25)
    assert [round(c["mile"]) for c in cps] == [0, 25, 50, 75, 100]


def test_eta_uses_cumulative_drive_time():
    cps = build_checkpoints(make_route(), DEPART, 25)
    assert cps[0]["eta"] == DEPART
    assert cps[2]["eta"] == DEPART + timedelta(hours=1)
    assert cps[4]["eta"] == DEPART + timedelta(hours=2)


def test_position_is_interpolated():
    cps = build_checkpoints(make_route(), DEPART, 25)
    assert cps[1]["lng"] == pytest.approx(-99.5)


def test_last_checkpoint_is_destination():
    cps = build_checkpoints(make_route(), DEPART, 40)
    assert cps[-1]["mile"] == pytest.approx(100.0)
    assert cps[-1]["lng"] == pytest.approx(-98.0)


def test_span_miles_add_up():
    cps = build_checkpoints(make_route(), DEPART, 40)
    assert sum(c["span_miles"] for c in cps) == pytest.approx(100.0)