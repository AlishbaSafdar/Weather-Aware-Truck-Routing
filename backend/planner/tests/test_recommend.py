import pytest

from planner.services.recommend import pick_best, summarize_route
from planner.services.risk import LOW, HIGH, SEVERE


def make(no_travel=0, severe=0, high=0, avg=0.5, duration=100):
    return {
        "duration_min": duration,
        "summary": {
            "avg_risk": avg,
            "miles_by_level": {
                "Low": 0, "Moderate": 0, "High": high,
                "Severe": severe, "No Travel": no_travel,
            },
        },
    }


def cp(level, span):
    return {"risk": {"level": level}, "span_miles": span}


def test_summarize_counts_miles_by_level():
    s = summarize_route([cp(LOW, 50), cp(SEVERE, 25), cp(HIGH, 25), cp(LOW, 0)])
    assert s["miles_by_level"]["Low"] == 50
    assert s["miles_by_level"]["Severe"] == 25
    assert s["miles_by_level"]["High"] == 25
    assert s["avg_risk"] == pytest.approx(1.25)
    assert s["worst_level"] == "Severe"


def test_fewer_severe_miles_beats_faster_route():
    assert pick_best([make(severe=100, duration=600), make(severe=0, duration=700)]) == 1


def test_high_miles_break_a_severe_tie():
    assert pick_best([make(severe=10, high=80), make(severe=10, high=20)]) == 1


def test_average_risk_breaks_next_tie():
    assert pick_best([make(avg=1.2), make(avg=0.4)]) == 1


def test_shortest_time_is_last_tiebreaker():
    assert pick_best([make(duration=700), make(duration=650)]) == 1


def test_no_travel_beats_everything():
    assert pick_best([make(no_travel=5, duration=500), make(severe=200, duration=900)]) == 1