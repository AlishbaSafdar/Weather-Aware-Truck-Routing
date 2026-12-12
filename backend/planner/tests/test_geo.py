import pytest

from planner.services.geo import haversine_miles, is_same_route


def line(lat, n=200):
    return {"points": [(lat, -100.0 + i * 0.05) for i in range(n)]}


def test_haversine_known_distance():
    # one degree of latitude is about 69 miles
    assert haversine_miles((30.0, -100.0), (31.0, -100.0)) == pytest.approx(69.0, abs=0.5)


def test_identical_routes_are_the_same():
    assert is_same_route(line(30.0), line(30.0))


def test_routes_far_apart_are_different():
    assert not is_same_route(line(30.0), line(31.0))