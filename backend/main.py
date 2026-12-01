
from backend.chatbot import router as chatbot_router

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from urllib.error import URLError, HTTPError

import csv
import statistics
import json
import time


# ==================================================
# 1. CREATE FASTAPI APPLICATION
# ==================================================

app = FastAPI(
    title="Bengaluru Air Quality Intelligence API",
    version="2.0.0"
)

app.include_router(chatbot_router)


# ==================================================
# 2. FRONTEND COMMUNICATION
# ==================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://bengaluru-aqi-dashboard.vercel.app"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==================================================
# 3. DATASET LOCATION
# ==================================================

BASE_DIR = Path(__file__).resolve().parent.parent

CSV_FILE = (
    BASE_DIR / "data" / "live" / "live_aqi_readings.csv"
)


# ==================================================
# 4. LOAD DATASET
# ==================================================

def load_data():

    if not CSV_FILE.exists():
        raise HTTPException(
            status_code=503,
            detail="AQI dataset not found."
        )

    with CSV_FILE.open(
        "r",
        encoding="utf-8-sig",
        newline=""
    ) as file:

        rows = list(csv.DictReader(file))

    if not rows:
        raise HTTPException(
            status_code=503,
            detail="AQI dataset is empty."
        )

    return rows


# ==================================================
# 5. CONVERT VALUES INTO NUMBERS
# ==================================================

def to_number(value):

    try:
        return float(value) if value not in ("", None) else None

    except (ValueError, TypeError):
        return None


# ==================================================
# 6. AQI CATEGORY
# ==================================================

def category(aqi):

    if aqi is None:
        return "Unavailable"

    if aqi <= 50:
        return "Good"

    if aqi <= 100:
        return "Moderate"

    if aqi <= 150:
        return "Unhealthy for Sensitive Groups"

    if aqi <= 200:
        return "Unhealthy"

    if aqi <= 300:
        return "Very Unhealthy"

    return "Hazardous"


# ==================================================
# 7. PREPARE LOCATION DATA
# ==================================================

def prepare_location(row):

    aqi = to_number(row.get("us_aqi"))

    return {
        "location_id": row.get("location_id"),
        "location_name": row.get("location_name"),

        "latitude": to_number(
            row.get("requested_latitude")
        ),

        "longitude": to_number(
            row.get("requested_longitude")
        ),

        "aqi": aqi,
        "category": category(aqi),

        "pm2_5": to_number(row.get("pm2_5")),
        "pm10": to_number(row.get("pm10")),
        "nitrogen_dioxide": to_number(
            row.get("nitrogen_dioxide")
        ),
        "ozone": to_number(row.get("ozone")),
        "carbon_monoxide": to_number(
            row.get("carbon_monoxide")
        ),
        "sulphur_dioxide": to_number(
            row.get("sulphur_dioxide")
        ),

        "observation_time": row.get("observation_time"),
        "fetched_at_ist": row.get("fetched_at_ist"),
        "data_source": row.get("data_source")
    }


# ==================================================
# 8. EXTERNAL API HELPER
# ==================================================

def get_json(url, timeout=25):

    request = Request(
        url,
        headers={
            "User-Agent": (
                "BengaluruAirWatch/2.0 "
                "(hackathon air quality project)"
            )
        }
    )

    try:

        with urlopen(request, timeout=timeout) as response:

            return json.loads(
                response.read().decode("utf-8")
            )

    except HTTPError as exc:

        raise HTTPException(
            status_code=502,
            detail=f"External service returned HTTP {exc.code}."
        )

    except (URLError, TimeoutError, ValueError) as exc:

        raise HTTPException(
            status_code=502,
            detail=f"External service error: {str(exc)}"
        )


# ==================================================
# 9. GEOCODING USING OPENSTREETMAP
# ==================================================

def geocode_location(place):

    params = urlencode({
        "q": f"{place}, Bengaluru, Karnataka, India",
        "format": "jsonv2",
        "limit": 1,
        "countrycodes": "in",
        "viewbox": "77.35,13.20,77.90,12.70",
        "bounded": 1
    })

    url = (
        "https://nominatim.openstreetmap.org/search?"
        + params
    )

    results = get_json(url)

    if not results:

        raise HTTPException(
            status_code=404,
            detail=(
                f"Could not find '{place}' "
                "in the Bengaluru search area."
            )
        )

    return {
        "name": results[0].get("display_name", place),
        "latitude": float(results[0]["lat"]),
        "longitude": float(results[0]["lon"])
    }


# ==================================================
# 10. SAMPLE ROUTE COORDINATES
# ==================================================

def sample_route_coordinates(coordinates, maximum=5):

    if not coordinates:
        return []

    count = len(coordinates)

    if count <= maximum:
        return coordinates

    indices = [
        round(i * (count - 1) / (maximum - 1))
        for i in range(maximum)
    ]

    return [
        coordinates[index]
        for index in indices
    ]


# ==================================================
# 11. GET AIR QUALITY ALONG ROUTES
# ==================================================

def get_route_air_quality(all_points):

    if not all_points:

        raise HTTPException(
            status_code=502,
            detail="No route coordinates were available."
        )

    latitudes = ",".join(
        str(point[1])
        for point in all_points
    )

    longitudes = ",".join(
        str(point[0])
        for point in all_points
    )

    params = urlencode({
        "latitude": latitudes,
        "longitude": longitudes,
        "current": "us_aqi",
        "timezone": "Asia/Kolkata"
    })

    url = (
        "https://air-quality-api.open-meteo.com/v1/air-quality?"
        + params
    )

    response = get_json(url, timeout=30)

    if isinstance(response, dict):
        response = [response]

    values = []

    for item in response:

        current = item.get("current", {})

        aqi = to_number(
            current.get("us_aqi")
        )

        values.append({
            "aqi": aqi,
            "time": current.get("time")
        })

    return values


# ==================================================
# 12. TRAVEL MODE CONFIGURATION
# ==================================================

ROUTING_PROFILES = {

    "driving": {
        "server": "routed-car",
        "label": "Driving"
    },

    "walking": {
        "server": "routed-foot",
        "label": "Walking"
    },

    "cycling": {
        "server": "routed-bike",
        "label": "Cycling"
    },

    "scooter": {
        "server": "routed-car",
        "label": "Scooter / motor-vehicle route"
    }

}


# ==================================================
# 13. ROUTE REQUEST MODEL
# ==================================================

class CleanRouteRequest(BaseModel):

    origin: str

    destination: str

    travel_mode: str = "driving"

    health_preference: str = "none"


# ==================================================
# 14. GET ACTUAL ROAD NETWORK ROUTES
# ==================================================

def get_osm_route(origin, destination, travel_mode):

    profile = ROUTING_PROFILES[travel_mode]

    coordinates = (
        f"{origin['longitude']},{origin['latitude']};"
        f"{destination['longitude']},{destination['latitude']}"
    )

    params = urlencode({
        "alternatives": 3,
        "steps": "false",
        "geometries": "geojson",
        "overview": "full"
    })

    route_url = (
        "https://routing.openstreetmap.de/"
        f"{profile['server']}/route/v1/driving/"
        f"{coordinates}?{params}"
    )

    route_response = get_json(
        route_url,
        timeout=30
    )

    if route_response.get("code") != "Ok":

        raise HTTPException(
            status_code=404,
            detail=(
                f"No {profile['label'].lower()} "
                "route could be found."
            )
        )

    routes = route_response.get("routes", [])

    if not routes:

        raise HTTPException(
            status_code=404,
            detail="The routing service returned no routes."
        )

    return routes


# ==================================================
# 15. EVALUATE ROUTES USING AQI
# ==================================================

def evaluate_routes(raw_routes):

    route_samples = []

    all_points = []

    for index, route in enumerate(raw_routes):

        geometry = route.get("geometry", {})

        route_coordinates = geometry.get(
            "coordinates", []
        )

        samples = sample_route_coordinates(
            route_coordinates,
            maximum=5
        )

        if not samples:
            continue

        route_samples.append({
            "route_index": index,
            "samples": samples
        })

        all_points.extend(samples)

    if not route_samples:

        raise HTTPException(
            status_code=502,
            detail="Could not sample the returned route geometry."
        )

    # One air-quality request for all route points.
    aqi_values = get_route_air_quality(all_points)

    if len(aqi_values) != len(all_points):

        raise HTTPException(
            status_code=502,
            detail=(
                "Air-quality data was incomplete "
                "for the route points."
            )
        )

    cursor = 0

    evaluated_routes = []

    for route_info in route_samples:

        route_index = route_info["route_index"]

        route = raw_routes[route_index]

        sample_count = len(route_info["samples"])

        route_aqi_values = aqi_values[
            cursor:cursor + sample_count
        ]

        cursor += sample_count

        valid_aqi = [
            item["aqi"]
            for item in route_aqi_values
            if item["aqi"] is not None
        ]

        average_aqi = (
            round(statistics.mean(valid_aqi), 2)
            if valid_aqi else None
        )

        duration_minutes = round(
            route["duration"] / 60,
            1
        )

        distance_km = round(
            route["distance"] / 1000,
            2
        )

        # Relative comparison index, not a medical dose.
        exposure_score = (
            round(
                average_aqi * duration_minutes,
                2
            )
            if average_aqi is not None else None
        )

        evaluated_routes.append({

            "id": f"route-{route_index + 1}",

            "name": f"Route {route_index + 1}",

            "duration_minutes": duration_minutes,

            "distance_km": distance_km,

            "average_aqi": average_aqi,

            "exposure_score": exposure_score,

            "aqi_category": category(average_aqi),

            "geometry": route.get("geometry"),

            "sampled_aqi": route_aqi_values

        })

    if not evaluated_routes:

        raise HTTPException(
            status_code=502,
            detail="No routes could be evaluated."
        )

    # Lowest AQI-time index first.
    evaluated_routes.sort(
        key=lambda item: (
            item["exposure_score"] is None,
            item["exposure_score"]
            if item["exposure_score"] is not None
            else float("inf")
        )
    )

    return evaluated_routes


# ==================================================
# 16. CLEAN ROUTE AI ENDPOINT
# ==================================================

@app.post("/api/clean-routes")
def clean_routes(request: CleanRouteRequest):

    origin_text = request.origin.strip()

    destination_text = request.destination.strip()

    travel_mode = request.travel_mode.strip().lower()

    if not origin_text or not destination_text:

        raise HTTPException(
            status_code=400,
            detail="Both origin and destination are required."
        )

    # Public transport requires transit timetable data.
    # Do not substitute a road route for a bus or metro journey.
    if travel_mode == "public_transport":

        raise HTTPException(
            status_code=501,
            detail=(
                "Public transport routing is not yet configured. "
                "A verified Bengaluru bus and metro timetable "
                "feed is required."
            )
        )

    if travel_mode not in ROUTING_PROFILES:

        raise HTTPException(
            status_code=400,
            detail=(
                "Unsupported travel mode. "
                "Choose driving, walking, cycling, "
                "scooter or public_transport."
            )
        )

    # Geocode origin.
    origin = geocode_location(origin_text)

    # Nominatim public service usage limit.
    time.sleep(1.1)

    # Geocode destination.
    destination = geocode_location(destination_text)

    # Get actual route geometry for selected mode.
    raw_routes = get_osm_route(
        origin,
        destination,
        travel_mode
    )

    # Evaluate routes using estimated AQI.
    evaluated_routes = evaluate_routes(raw_routes)

    recommended = next(
        (
            route for route in evaluated_routes
            if route["exposure_score"] is not None
        ),
        None
    )

    if recommended:

        recommendation = (
            f"{recommended['name']} has the lowest estimated "
            f"AQI-time index among the returned routes. "
            f"Its estimated average US AQI is "
            f"{recommended['average_aqi']} and its travel time "
            f"is {recommended['duration_minutes']} minutes."
        )

    else:

        recommendation = (
            "Routes were found, but sufficient air-quality "
            "data was unavailable to rank them."
        )

    limitations = [

        "Air-quality values are model estimates at sampled route points.",

        "They are not direct roadside measurements.",

        "The exposure index is a relative comparison, not a medical dose.",

        "Route durations do not include live traffic.",

        "Scooter mode uses a motor-vehicle routing profile and "
        "does not guarantee scooter-specific road restrictions.",

        "Alternative routes depend on the routing service's availability."

    ]

    if travel_mode in ("walking", "cycling"):

        limitations.append(
            "Pedestrian and bicycle route availability depends "
            "on OpenStreetMap mapping coverage."
        )

    return {

        "origin": origin,

        "destination": destination,

        "travel_mode": travel_mode,

        "travel_mode_label": ROUTING_PROFILES[
            travel_mode
        ]["label"],

        "routes": evaluated_routes,

        "recommended_route_id": (
            recommended["id"] if recommended else None
        ),

        "recommendation": recommendation,

        "comparison_method": (
            "Estimated average US AQI multiplied by travel time "
            "(AQI-minutes; relative comparison only)."
        ),

        "data_source": [

            "OpenStreetMap Nominatim",

            "FOSSGIS OpenStreetMap routing service",

            "Open-Meteo Air Quality API"

        ],

        "limitations": limitations

    }


# ==================================================
# 17. HOME ENDPOINT
# ==================================================

@app.get("/")
def home():

    return {
        "message": "Bengaluru AQI API is running",
        "documentation": "/docs"
    }


# ==================================================
# 18. HEALTH CHECK ENDPOINT
# ==================================================

@app.get("/api/health")
def health():

    rows = load_data()

    return {
        "status": "healthy",
        "dataset_rows": len(rows),
        "data_file_found": True
    }


# ==================================================
# 19. ALL BENGALURU LOCATIONS
# ==================================================

@app.get("/api/locations")
def locations():

    rows = load_data()

    result = [
        prepare_location(row)
        for row in rows
    ]

    return sorted(
        result,
        key=lambda item: (
            item["aqi"] is None,
            -(item["aqi"] or 0)
        )
    )


# ==================================================
# 20. CITY-WIDE AQI SUMMARY
# ==================================================

@app.get("/api/summary")
def summary():

    rows = load_data()

    locations_data = [
        prepare_location(row)
        for row in rows
    ]

    valid = [
        item["aqi"]
        for item in locations_data
        if item["aqi"] is not None
    ]

    if not valid:

        raise HTTPException(
            status_code=503,
            detail="No valid AQI values found."
        )

    highest = max(
        locations_data,
        key=lambda item:
        item["aqi"] if item["aqi"] is not None else -1
    )

    lowest = min(
        locations_data,
        key=lambda item:
        item["aqi"]
        if item["aqi"] is not None
        else float("inf")
    )

    return {

        "city": "Bengaluru",

        "location_count": len(locations_data),

        "average_aqi": round(
            statistics.mean(valid),
            2
        ),

        "highest_aqi": highest,

        "lowest_aqi": lowest,

        "observation_time": rows[0].get(
            "observation_time"
        ),

        "data_source": rows[0].get(
            "data_source"
        ),

        "aqi_standard": "US AQI"

    }


# ==================================================
# 21. POLLUTANT ANALYSIS
# ==================================================

@app.get("/api/pollutants")
def pollutants():

    rows = load_data()

    fields = {

        "PM2.5": "pm2_5",

        "PM10": "pm10",

        "NO2": "nitrogen_dioxide",

        "O3": "ozone",

        "CO": "carbon_monoxide",

        "SO2": "sulphur_dioxide"

    }

    result = {}

    for label, field in fields.items():

        values = [
            to_number(row.get(field))
            for row in rows
        ]

        values = [
            value
            for value in values
            if value is not None
        ]

        result[label] = (
            round(statistics.mean(values), 2)
            if values else None
        )

    return result

# ============================================================
# 22. BREATHESAFE AI - PERSONALIZED HEALTH ADVISORY
# ============================================================

from pydantic import Field
from typing import List, Optional


BREATHESAFE_LOCATION = {
    "latitude": 12.9716,
    "longitude": 77.5946,
    "name": "Bengaluru"
}


class HealthProfile(BaseModel):
    conditions: List[str] = Field(default_factory=list)
    other_condition: Optional[str] = ""
    advice_for: str = "Myself"
    sensitivity: str = "Not sure"
    symptoms: List[str] = Field(default_factory=list)
    other_symptom: Optional[str] = ""


class HealthChatRequest(BaseModel):
    question: str
    profile: HealthProfile
    environment: Optional[dict] = None


# ------------------------------------------------------------
# GET LIVE ENVIRONMENTAL CONDITIONS
# ------------------------------------------------------------

@app.get("/api/breathe-safe/environment")
def breathe_safe_environment():

    rows = load_data()

    locations_data = [
        prepare_location(row)
        for row in rows
    ]

    valid_aqi = [
        item["aqi"] for item in locations_data
        if item["aqi"] is not None
    ]

    valid_pm25 = [
        item["pm2_5"] for item in locations_data
        if item["pm2_5"] is not None
    ]

    valid_pm10 = [
        item["pm10"] for item in locations_data
        if item["pm10"] is not None
    ]

    dataset_aqi = (
        round(statistics.mean(valid_aqi), 1)
        if valid_aqi else None
    )

    dataset_pm25 = (
        round(statistics.mean(valid_pm25), 1)
        if valid_pm25 else None
    )

    dataset_pm10 = (
        round(statistics.mean(valid_pm10), 1)
        if valid_pm10 else None
    )

    # Fetch current weather and forecast independently.
    latitude = BREATHESAFE_LOCATION["latitude"]
    longitude = BREATHESAFE_LOCATION["longitude"]

    weather = None
    air_quality = None
    weather_error = None
    air_quality_error = None

    weather_url = (
        "https://api.open-meteo.com/v1/forecast?"
        f"latitude={latitude}&longitude={longitude}"
        "&current=temperature_2m,relative_humidity_2m,"
        "apparent_temperature,weather_code"
        "&daily=temperature_2m_max,temperature_2m_min,"
        "precipitation_probability_max"
        "&forecast_days=7"
        "&timezone=Asia%2FKolkata"
    )

    air_url = (
        "https://air-quality-api.open-meteo.com/v1/air-quality?"
        f"latitude={latitude}&longitude={longitude}"
        "&current=us_aqi,pm2_5,pm10"
        "&hourly=us_aqi,pm2_5,pm10"
        "&forecast_days=5"
        "&timezone=Asia%2FKolkata"
    )

    try:
        weather = get_json(weather_url, timeout=20)
    except HTTPException as exc:
        weather_error = str(exc.detail)

    try:
        air_quality = get_json(air_url, timeout=20)
    except HTTPException as exc:
        air_quality_error = str(exc.detail)

    current_weather = (
        weather.get("current", {})
        if weather else {}
    )

    current_air = (
        air_quality.get("current", {})
        if air_quality else {}
    )

    # Prefer current API values where available.
    # Fall back to the existing dataset where possible.
    current_aqi = to_number(
        current_air.get("us_aqi")
    )

    current_pm25 = to_number(
        current_air.get("pm2_5")
    )

    current_pm10 = to_number(
        current_air.get("pm10")
    )

    if current_aqi is None:
        current_aqi = dataset_aqi

    if current_pm25 is None:
        current_pm25 = dataset_pm25

    if current_pm10 is None:
        current_pm10 = dataset_pm10

    daily_weather = (
        weather.get("daily", {})
        if weather else {}
    )

    hourly_air = (
        air_quality.get("hourly", {})
        if air_quality else {}
    )

    forecast = []

    forecast_times = daily_weather.get("time", [])

    # Aggregate available hourly AQI values by calendar date.
    hourly_times = hourly_air.get("time", [])
    hourly_aqi = hourly_air.get("us_aqi", [])

    aqi_by_date = {}

    for index, timestamp in enumerate(hourly_times):

        if index >= len(hourly_aqi):
            continue

        value = to_number(hourly_aqi[index])

        if value is None:
            continue

        date = timestamp[:10]

        aqi_by_date.setdefault(date, []).append(value)

    for index, date in enumerate(forecast_times):

        values = aqi_by_date.get(date, [])

        average_forecast_aqi = (
            round(statistics.mean(values), 1)
            if values else None
        )

        max_forecast_aqi = (
            round(max(values), 1)
            if values else None
        )

        forecast.append({

            "date": date,

            "average_aqi": average_forecast_aqi,

            "maximum_aqi": max_forecast_aqi,

            "temperature_max": (
                daily_weather.get(
                    "temperature_2m_max", []
                )[index]
                if index < len(
                    daily_weather.get("temperature_2m_max", [])
                ) else None
            ),

            "temperature_min": (
                daily_weather.get(
                    "temperature_2m_min", []
                )[index]
                if index < len(
                    daily_weather.get("temperature_2m_min", [])
                ) else None
            ),

            "precipitation_probability": (
                daily_weather.get(
                    "precipitation_probability_max", []
                )[index]
                if index < len(
                    daily_weather.get(
                        "precipitation_probability_max", []
                    )
                ) else None
            )

        })

    return {

        "location": "Bengaluru",

        "aqi": current_aqi,

        "aqi_category": category(current_aqi),

        "pm2_5": current_pm25,

        "pm10": current_pm10,

        "temperature": to_number(
            current_weather.get("temperature_2m")
        ),

        "feels_like": to_number(
            current_weather.get("apparent_temperature")
        ),

        "humidity": to_number(
            current_weather.get("relative_humidity_2m")
        ),

        "weather_code": current_weather.get(
            "weather_code"
        ),

        "observation_time": current_weather.get(
            "time"
        ) or current_air.get("time"),

        "forecast": forecast,

        "forecast_aqi_days": sum(
            1 for item in forecast
            if item["average_aqi"] is not None
        ),

        "sources": {

            "weather": (
                "Open-Meteo"
                if weather else None
            ),

            "air_quality": (
                "Open-Meteo Air Quality API"
                if air_quality else None
            ),

            "dataset": (
                "Existing Bengaluru AQI dataset"
                if dataset_aqi is not None else None
            )

        },

        "data_warnings": [
            warning for warning in [
                weather_error,
                air_quality_error
            ] if warning
        ]

    }


# ------------------------------------------------------------
# PERSONALIZED RISK AND RECOMMENDATIONS
# ------------------------------------------------------------

def build_health_advisory(profile, environment):

    aqi = to_number(environment.get("aqi"))

    conditions = [
        item.strip().lower()
        for item in profile.conditions
        if item.strip()
    ]

    symptoms = [
        item.strip().lower()
        for item in profile.symptoms
        if item.strip()
    ]

    sensitivity = profile.sensitivity.lower()

    # Emergency symptom warning.
    emergency_terms = [
        "difficulty breathing",
        "severe breathlessness",
        "chest pain",
        "fainting",
        "blue lips"
    ]

    emergency = any(
        any(term in symptom for term in emergency_terms)
        for symptom in symptoms
    )

    if emergency:

        risk_level = "Urgent medical attention"

    elif aqi is None:

        risk_level = "Environmental data unavailable"

    elif aqi <= 50:

        risk_level = "Lower environmental concern"

    elif aqi <= 100:

        risk_level = (
            "Extra awareness recommended"
            if (
                conditions
                or sensitivity == "highly sensitive"
                or profile.advice_for != "Myself"
            )
            else "Moderate environmental concern"
        )

    elif aqi <= 150:

        risk_level = "Increased precautions recommended"

    elif aqi <= 200:

        risk_level = "High environmental concern"

    elif aqi <= 300:

        risk_level = "Very high environmental concern"

    else:

        risk_level = "Severe environmental concern"

    # General AQI-based recommendations.
    actions = []

    if aqi is None:

        actions.append(
            "Current air-quality readings are unavailable. "
            "Check a reliable local AQI source before planning "
            "prolonged outdoor activity."
        )

    elif aqi <= 50:

        actions.append(
            "Outdoor activities are generally reasonable "
            "for many people, while continuing to monitor "
            "how you feel."
        )

    elif aqi <= 100:

        actions.append(
            "Most people may continue normal activities. "
            "People who are unusually sensitive should "
            "watch for symptoms during prolonged outdoor activity."
        )

    elif aqi <= 150:

        actions.append(
            "People who are unusually sensitive to pollution "
            "should consider reducing prolonged or strenuous "
            "outdoor activity."
        )

    elif aqi <= 200:

        actions.append(
            "Consider limiting prolonged or strenuous outdoor "
            "activity, particularly if you have a respiratory "
            "or cardiovascular condition."
        )

    else:

        actions.append(
            "Avoid strenuous outdoor activity and reduce "
            "outdoor exposure as much as practical."
        )

    if aqi is not None and aqi > 100:

        actions.append(
            "Consider indoor activity instead of outdoor exercise "
            "during periods of elevated pollution."
        )

        actions.append(
            "Keep windows closed during periods when outdoor "
            "air is polluted, while maintaining safe indoor "
            "ventilation when outdoor air improves."
        )

        actions.append(
            "An appropriately fitted N95 respirator may reduce "
            "particle exposure when outdoor exposure cannot "
            "be avoided. It does not protect against all gases."
        )

    actions.append(
        "Avoid indoor smoking, incense, and other avoidable "
        "sources of indoor air pollution."
    )

    actions.append(
        "Drink water regularly and follow your usual "
        "healthcare guidance."
    )

    # Condition-specific advice.
    condition_advice = []

    condition_rules = {

        "asthma": (
            "Follow your prescribed asthma action plan, keep "
            "your prescribed rescue medication accessible, "
            "and reduce exposure to pollution triggers."
        ),

        "bronchitis": (
            "Reduce exposure to smoke, dust and polluted air. "
            "Seek medical advice if coughing or breathing "
            "symptoms worsen or persist."
        ),

        "copd (chronic obstructive pulmonary disease)": (
            "Follow your clinician's COPD management plan, "
            "avoid strenuous outdoor exposure during poor "
            "air quality, and keep prescribed medication "
            "available."
        ),

        "copd": (
            "Follow your clinician's COPD management plan, "
            "avoid strenuous outdoor exposure during poor "
            "air quality, and keep prescribed medication "
            "available."
        ),

        "allergies": (
            "Reduce exposure to known airborne allergens, "
            "monitor local conditions, and follow your "
            "prescribed allergy-management plan."
        ),

        "sinusitis": (
            "Avoid known irritants such as smoke and dust. "
            "Follow your healthcare professional's advice "
            "if sinus symptoms persist."
        ),

        "heart-related conditions": (
            "Avoid strenuous outdoor activity during poor "
            "air quality and follow your clinician's "
            "cardiovascular care advice."
        ),

        "high blood pressure": (
            "Continue your prescribed care plan. Consider "
            "avoiding strenuous outdoor exercise during "
            "periods of elevated pollution."
        ),

        "respiratory infections": (
            "Rest as appropriate, reduce exposure to smoke "
            "and pollution, and seek medical advice if "
            "breathing symptoms worsen."
        ),

        "diabetes": (
            "Continue your usual diabetes care plan. Plan "
            "indoor physical activity when outdoor conditions "
            "are unsuitable."
        ),

        "migraine": (
            "Track possible pollution and weather-related "
            "triggers and maintain a consistent sleep, "
            "hydration and activity routine."
        ),

        "skin sensitivity": (
            "Avoid known irritants and follow your usual "
            "skin-care guidance. Pollution data alone cannot "
            "predict an individual skin reaction."
        )

    }

    for condition in conditions:

        advice = condition_rules.get(condition)

        if advice:

            condition_advice.append({
                "condition": condition,
                "advice": advice
            })

        elif condition == "other":

            condition_advice.append({
                "condition": (
                    profile.other_condition.strip()
                    or "Other condition"
                ),
                "advice": (
                    "Follow guidance from your healthcare "
                    "professional. This platform cannot "
                    "generate condition-specific medical "
                    "instructions for an unspecified condition."
                )
            })

        else:

            condition_advice.append({
                "condition": condition,
                "advice": (
                    "Reduce exposure to known triggers and "
                    "follow your healthcare professional's "
                    "personalized care instructions."
                )
            })

    if not conditions:

        condition_advice.append({
            "condition": "General wellbeing",
            "advice": (
                "Continue monitoring air quality and pay "
                "attention to any symptoms that develop."
            )
        })

    if profile.other_condition.strip():

        if "other" not in conditions:

            condition_advice.append({
                "condition": profile.other_condition.strip(),
                "advice": (
                    "Follow your healthcare professional's "
                    "advice and reduce exposure to known "
                    "environmental triggers."
                )
            })

    if emergency:

        actions.insert(
            0,
            "URGENT: Severe breathing difficulty, chest pain, "
            "fainting or blue lips can indicate a medical "
            "emergency. Seek immediate emergency medical care."
        )

    elif symptoms:

        actions.append(
            "If symptoms are worsening, persistent or concerning, "
            "contact a qualified healthcare professional."
        )

    # Explain environmental context without diagnosing.
    reasons = []

    if aqi is not None and aqi > 100:

        reasons.append(
            f"The current US AQI is {aqi} "
            f"({category(aqi)})."
        )

        if any(
            word in condition
            for condition in conditions
            for word in [
                "asthma",
                "bronchitis",
                "copd",
                "respiratory"
            ]
        ):

            reasons.append(
                "People with respiratory conditions may be "
                "more sensitive to polluted air."
            )

        if any(
            word in condition
            for condition in conditions
            for word in [
                "heart",
                "blood pressure"
            ]
        ):

            reasons.append(
                "People with cardiovascular conditions should "
                "follow their clinician's advice during "
                "periods of elevated air pollution."
            )

    elif aqi is not None:

        reasons.append(
            f"The current US AQI is {aqi} "
            f"({category(aqi)}). AQI alone cannot determine "
            "your individual medical risk."
        )

    else:

        reasons.append(
            "Current AQI is unavailable, so a personalized "
            "environmental risk estimate cannot be calculated."
        )

    return {

        "risk_level": risk_level,

        "aqi": aqi,

        "aqi_category": category(aqi),

        "reasons": reasons,

        "today_actions": actions,

        "condition_advice": condition_advice,

        "emergency": emergency,

        "disclaimer": (
            "BreatheSafe AI provides general environmental "
            "health awareness, not diagnosis or medical advice. "
            "Individual risk depends on many factors beyond AQI."
        )

    }


# ------------------------------------------------------------
# GENERATE PERSONALIZED HEALTH ADVISORY
# ------------------------------------------------------------

@app.post("/api/breathe-safe/advisory")
def generate_breathe_safe_advisory(profile: HealthProfile):

    environment = breathe_safe_environment()

    advisory = build_health_advisory(
        profile,
        environment
    )

    return {

        "environment": environment,

        "advisory": advisory,

        "profile": profile.model_dump()

    }


# ------------------------------------------------------------
# BREATHE SAFE AI CHAT ASSISTANT
# ------------------------------------------------------------

@app.post("/api/breathe-safe/chat")
def breathe_safe_chat(request: HealthChatRequest):

    question = request.question.strip()

    if not question:

        raise HTTPException(
            status_code=400,
            detail="Please enter a question."
        )

    if len(question) > 1000:

        raise HTTPException(
            status_code=400,
            detail="Please keep your question under 1000 characters."
        )

    environment = (
        request.environment
        if request.environment
        else breathe_safe_environment()
    )

    advisory = build_health_advisory(
        request.profile,
        environment
    )

    lower_question = question.lower()

    emergency_words = [
        "chest pain",
        "can't breathe",
        "cannot breathe",
        "severe breathlessness",
        "blue lips",
        "fainting",
        "unconscious"
    ]

    if any(
        word in lower_question
        for word in emergency_words
    ):

        reply = (
            "Your symptoms may indicate a medical emergency. "
            "Please seek immediate emergency medical care. "
            "Do not wait for an AI response or rely on AQI "
            "information to assess an emergency."
        )

    elif any(
        word in lower_question
        for word in [
            "morning walk",
            "go outside",
            "outdoor",
            "exercise",
            "walk today"
        ]
    ):

        reply = (
            f"The latest available Bengaluru US AQI is "
            f"{environment.get('aqi', 'unavailable')} "
            f"({environment.get('aqi_category', 'Unavailable')}). "
            f"{' '.join(advisory['today_actions'][:3])} "
            "Check conditions again near the time you plan "
            "to go outside."
        )

    elif any(
        word in lower_question
        for word in [
            "mask",
            "n95",
            "wear a mask"
        ]
    ):

        reply = (
            "An appropriately fitted N95 respirator can reduce "
            "exposure to airborne particles when outdoor "
            "exposure cannot be avoided. It does not protect "
            "against all gases and is not a substitute for "
            "reducing exposure. Follow your healthcare "
            "professional's advice if you have difficulty "
            "breathing or a medical condition."
        )

    elif any(
        word in lower_question
        for word in [
            "indoor",
            "home",
            "windows",
            "air purifier"
        ]
    ):

        reply = (
            "To improve indoor air quality, avoid smoking "
            "and incense, reduce dust, and consider a properly "
            "sized air purifier with a HEPA filter if available. "
            "Close windows during high outdoor pollution periods "
            "and ventilate when outdoor air quality improves. "
            "Maintain comfortable indoor humidity."
        )

    elif any(
        word in lower_question
        for word in [
            "asthma",
            "copd",
            "bronchitis",
            "respiratory"
        ]
    ):

        reply = (
            "People with respiratory conditions can be more "
            "sensitive to air pollution. Follow your prescribed "
            "action or treatment plan, keep prescribed medication "
            "accessible, and reduce exposure to pollution "
            "triggers. Contact your healthcare professional "
            "if symptoms worsen or persist."
        )

    else:

        reply = (
            f"Here is your current environmental context: "
            f"US AQI {environment.get('aqi', 'unavailable')} "
            f"({environment.get('aqi_category', 'Unavailable')}), "
            f"PM2.5 {environment.get('pm2_5', 'unavailable')}, "
            f"PM10 {environment.get('pm10', 'unavailable')}, "
            f"temperature {environment.get('temperature', 'unavailable')}°C "
            f"and humidity {environment.get('humidity', 'unavailable')}%. "
            f"Your selected health conditions are: "
            f"{', '.join(request.profile.conditions) or 'none selected'}. "
            f"{' '.join(advisory['today_actions'][:3])} "
            "For personal medical decisions, consult a qualified "
            "healthcare professional."
        )

    return {

        "reply": reply,

        "risk_level": advisory["risk_level"],

        "emergency": advisory["emergency"],

        "disclaimer": advisory["disclaimer"]

    }
