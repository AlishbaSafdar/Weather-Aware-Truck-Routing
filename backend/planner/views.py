from datetime import timezone

from rest_framework.decorators import api_view
from rest_framework.response import Response

from .serializers import PlanRequestSerializer
from .services.geocoding import GeocodingError
from .services.routing import RoutingError
from .services.trip import plan_trip
from .services.weather import WeatherError


@api_view(["GET"])
def ping(request):
    return Response({"message": "Backend is alive"})


@api_view(["POST"])
def plan(request):
    serializer = PlanRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    d = serializer.validated_data

    try:
        result = plan_trip(
            d["origin"],
            d["destination"],
            d["departure_time"].astimezone(timezone.utc),
            d["load_weight_lb"],
            d["interval_miles"],
        )
    except GeocodingError as e:
        return Response({"error": str(e)}, status=400)
    except (RoutingError, WeatherError) as e:
        return Response({"error": str(e)}, status=502)

    return Response(result)

@api_view(["GET"])
def root(request):
    return Response({
        "service": "Weather-Aware Truck Routing API",
        "endpoints": ["GET /api/ping/", "POST /api/plan/"],
    })