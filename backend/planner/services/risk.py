from dataclasses import dataclass

LOW, MODERATE, HIGH, SEVERE, NO_TRAVEL = range(5)
LEVEL_NAMES = ["Low", "Moderate", "High", "Severe", "No Travel"]


def wind_level(mph: float) -> int:
    if mph >= 55: return NO_TRAVEL
    if mph >= 45: return SEVERE
    if mph >= 35: return HIGH
    if mph >= 25: return MODERATE
    return LOW


def rain_level(in_per_hr: float) -> int:
    if in_per_hr > 1.00: return NO_TRAVEL
    if in_per_hr >= 0.50: return SEVERE
    if in_per_hr >= 0.25: return HIGH
    if in_per_hr >= 0.10: return MODERATE
    return LOW


def snow_level(in_per_hr: float) -> int:
    if in_per_hr > 3.0: return NO_TRAVEL
    if in_per_hr >= 2.0: return SEVERE
    if in_per_hr >= 1.0: return HIGH
    if in_per_hr >= 0.5: return MODERATE
    return LOW


@dataclass
class RiskResult:
    level: int
    wind: int
    rain: int
    snow: int
    reasons: list[str]

    @property
    def name(self) -> str:
        return LEVEL_NAMES[self.level]


def assess(wind_mph: float, rain_in_hr: float, snow_in_hr: float, load_lb: float) -> RiskResult:
    wind = wind_level(wind_mph)
    reasons = []

    # Load rules from the brief
    if 45 <= wind_mph < 55 and load_lb > 30_000:
        wind = NO_TRAVEL
        reasons.append("Wind 45-54 mph with load over 30,000 lb")
    elif 35 <= wind_mph < 45 and load_lb > 40_000:
        wind = max(wind, SEVERE)
        reasons.append("Wind 35-44 mph with load over 40,000 lb")

    rain = rain_level(rain_in_hr)
    snow = snow_level(snow_in_hr)
    return RiskResult(level=max(wind, rain, snow), wind=wind, rain=rain, snow=snow, reasons=reasons)