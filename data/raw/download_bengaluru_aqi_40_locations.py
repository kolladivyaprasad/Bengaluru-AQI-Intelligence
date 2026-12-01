import csv
import requests
from datetime import datetime
from zoneinfo import ZoneInfo

# 40 Bengaluru neighbourhood points. These are coordinate sample points,
# not 40 physical monitoring stations.
LOCATIONS = [
    ("MG Road", 12.9756, 77.6066),
    ("Brigade Road", 12.9719, 77.6067),
    ("Shivajinagar", 12.9857, 77.6050),
    ("Vasanth Nagar", 12.9910, 77.5940),
    ("Cubbon Park", 12.9763, 77.5929),
    ("Jayanagar", 12.9250, 77.5838),
    ("JP Nagar", 12.9077, 77.5850),
    ("BTM Layout", 12.9166, 77.6101),
    ("Banashankari", 12.9255, 77.5468),
    ("Basavanagudi", 12.9435, 77.5680),
    ("Whitefield", 12.9698, 77.7500),
    ("Marathahalli", 12.9591, 77.6974),
    ("Bellandur", 12.9257, 77.6760),
    ("Brookefield", 12.9663, 77.7150),
    ("Varthur", 12.9406, 77.7460),
    ("Hebbal", 13.0358, 77.5970),
    ("Yelahanka", 13.1005, 77.5963),
    ("Jakkur", 13.0785, 77.6068),
    ("Sahakara Nagar", 13.0620, 77.5800),
    ("Thanisandra", 13.0540, 77.6320),
    ("Vijayanagar", 12.9719, 77.5350),
    ("Rajajinagar", 13.0100, 77.5550),
    ("Malleshwaram", 13.0031, 77.5643),
    ("Basaveshwaranagar", 12.9910, 77.5380),
    ("Nagarbhavi", 12.9590, 77.5120),
    ("HSR Layout", 12.9116, 77.6389),
    ("Sarjapur Road", 12.9080, 77.6800),
    ("Electronic City", 12.8399, 77.6770),
    ("Bommanahalli", 12.8996, 77.6240),
    ("Kudlu Gate", 12.8880, 77.6450),
    ("KR Puram", 13.0070, 77.6950),
    ("Ramamurthy Nagar", 13.0120, 77.6780),
    ("Horamavu", 13.0270, 77.6600),
    ("Kalyan Nagar", 13.0220, 77.6400),
    ("Hennur", 13.0520, 77.6300),
    ("Peenya", 13.0285, 77.5197),
    ("Dasarahalli", 13.0460, 77.5120),
    ("Kengeri", 12.9177, 77.4838),
    ("RR Nagar", 12.9274, 77.5150),
    ("Mysore Road", 12.9520, 77.5430),
]

VARIABLES = [
    "us_aqi", "european_aqi", "pm2_5", "pm10",
    "nitrogen_dioxide", "ozone", "carbon_monoxide", "sulphur_dioxide"
]

def main():
    url = "https://air-quality-api.open-meteo.com/v1/air-quality"
    params = {
        "latitude": ",".join(str(x[1]) for x in LOCATIONS),
        "longitude": ",".join(str(x[2]) for x in LOCATIONS),
        "hourly": ",".join(VARIABLES),
        "current": "us_aqi,pm2_5,pm10",
        "past_days": 7,
        "forecast_days": 2,
        "timezone": "Asia/Kolkata",
        "format": "json",
    }

    print("Downloading hourly air-quality data for 40 Bengaluru locations...")
    response = requests.get(url, params=params, timeout=90)
    response.raise_for_status()
    payload = response.json()

    # Open-Meteo returns a list of objects when multiple coordinates are requested.
    if isinstance(payload, dict):
        payload = [payload]
    if len(payload) != len(LOCATIONS):
        raise RuntimeError(
            f"Expected {len(LOCATIONS)} location responses, received {len(payload)}."
        )

    fetched_at = datetime.now(ZoneInfo("Asia/Kolkata")).isoformat(timespec="seconds")
    output_file = "bengaluru_aqi_40_locations_hourly.csv"
    columns = [
        "location_id", "location_name", "requested_latitude",
        "requested_longitude", "model_grid_latitude", "model_grid_longitude",
        "timestamp_ist", *VARIABLES, "data_source", "fetched_at_ist"
    ]

    rows_written = 0
    with open(output_file, "w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=columns)
        writer.writeheader()

        for idx, (name, lat, lon) in enumerate(LOCATIONS):
            result = payload[idx]
            hourly = result.get("hourly", {})
            times = hourly.get("time", [])

            for j, timestamp in enumerate(times):
                row = {
                    "location_id": idx + 1,
                    "location_name": name,
                    "requested_latitude": lat,
                    "requested_longitude": lon,
                    "model_grid_latitude": result.get("latitude"),
                    "model_grid_longitude": result.get("longitude"),
                    "timestamp_ist": timestamp,
                    "data_source": "Open-Meteo CAMS model estimate (not a ground sensor)",
                    "fetched_at_ist": fetched_at,
                }
                for variable in VARIABLES:
                    values = hourly.get(variable, [])
                    row[variable] = values[j] if j < len(values) else ""
                writer.writerow(row)
                rows_written += 1

    print(f"Done! Saved {rows_written} hourly rows to: {output_file}")
    print("Open the CSV in Excel. Re-run this script whenever you want a fresh download.")
    print("Note: these are model-based estimates at 40 coordinate points, not 40 sensor readings.")

if __name__ == "__main__":
    main()
