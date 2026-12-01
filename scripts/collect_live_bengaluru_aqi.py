
import csv
import requests
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo

PROJECT_DIR = Path(__file__).resolve().parent.parent

CSV_FILE = PROJECT_DIR / "data" / "live" / "live_aqi_readings.csv"
BACKUP_FILE = PROJECT_DIR / "data" / "live" / "live_aqi_readings_backup.csv"

API_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"

LOCATIONS = [
    ("BTM Layout", 12.9166, 77.6101),
    ("Whitefield", 12.9698, 77.7500),
    ("Electronic City", 12.8452, 77.6602),
    ("Indiranagar", 12.9784, 77.6408),
    ("Koramangala", 12.9352, 77.6245),
    ("Jayanagar", 12.9250, 77.5838),
    ("Hebbal", 13.0358, 77.5970),
    ("Yelahanka", 13.1007, 77.5963),
    ("Marathahalli", 12.9591, 77.6974),
    ("Rajajinagar", 12.9910, 77.5520),
    ("Malleshwaram", 13.0031, 77.5643),
    ("Banashankari", 12.9255, 77.5468),
    ("HSR Layout", 12.9116, 77.6389),
    ("Bellandur", 12.9250, 77.6760),
    ("Sarjapur Road", 12.9081, 77.6800),
    ("JP Nagar", 12.9063, 77.5857),
    ("Basavanagudi", 12.9435, 77.5680),
    ("Vijayanagar", 12.9700, 77.5350),
    ("Peenya", 13.0329, 77.5270),
    ("Yeshwanthpur", 13.0280, 77.5400),
    ("RT Nagar", 13.0227, 77.5950),
    ("Cunningham Road", 12.9900, 77.5900),
    ("MG Road", 12.9756, 77.6068),
    ("Brigade Road", 12.9719, 77.6011),
    ("Cubbon Park", 12.9763, 77.5929),
    ("Lalbagh", 12.9507, 77.5848),
    ("Varthur", 12.9400, 77.7460),
    ("Kadubeesanahalli", 12.9352, 77.6950),
    ("Panathur", 12.9350, 77.7100),
    ("Kengeri", 12.9177, 77.4838),
    ("Nagarbhavi", 12.9591, 77.5110),
    ("Uttarahalli", 12.9050, 77.5520),
    ("Rajarajeshwari Nagar", 12.9274, 77.5150),
    ("Kalyan Nagar", 13.0221, 77.6403),
    ("Kammanahalli", 13.0150, 77.6370),
    ("Frazer Town", 12.9987, 77.6130),
    ("Domlur", 12.9609, 77.6387),
    ("CV Raman Nagar", 12.9850, 77.6630),
    ("Hoodi", 12.9910, 77.7150),
    ("Bommanahalli", 12.9080, 77.6240),
]

FIELDS = [
    "location_id", "location_name",
    "latitude", "longitude",
    "model_grid_latitude", "model_grid_longitude",
    "observation_time",
    "us_aqi", "european_aqi",
    "pm2_5", "pm10",
    "nitrogen_dioxide", "ozone",
    "carbon_monoxide", "sulphur_dioxide",
    "data_source", "fetched_at_ist"
]


def fetch_location(location_id, name, latitude, longitude):
    params = {
        "latitude": latitude,
        "longitude": longitude,
        "current": (
            "us_aqi,european_aqi,pm2_5,pm10,"
            "nitrogen_dioxide,ozone,carbon_monoxide,"
            "sulphur_dioxide"
        ),
        "timezone": "Asia/Kolkata"
    }

    response = requests.get(API_URL, params=params, timeout=30)
    response.raise_for_status()
    data = response.json()

    current = data.get("current")
    if not current:
        print(f"No current data for {name}")
        return None

    return {
        "location_id": location_id,
        "location_name": name,
        "latitude": latitude,
        "longitude": longitude,
        "model_grid_latitude": data.get("latitude"),
        "model_grid_longitude": data.get("longitude"),
        "observation_time": current.get("time"),
        "us_aqi": current.get("us_aqi"),
        "european_aqi": current.get("european_aqi"),
        "pm2_5": current.get("pm2_5"),
        "pm10": current.get("pm10"),
        "nitrogen_dioxide": current.get("nitrogen_dioxide"),
        "ozone": current.get("ozone"),
        "carbon_monoxide": current.get("carbon_monoxide"),
        "sulphur_dioxide": current.get("sulphur_dioxide"),
        "data_source": "Open-Meteo Air Quality API",
        "fetched_at_ist": datetime.now(
            ZoneInfo("Asia/Kolkata")
        ).isoformat(timespec="seconds")
    }



def clean_existing_csv():
    if not CSV_FILE.exists() or CSV_FILE.stat().st_size == 0:
        return set()

    with CSV_FILE.open("r", newline="", encoding="utf-8-sig") as file:
        reader = csv.DictReader(file)
        original_fields = reader.fieldnames
        rows = list(reader)

    unique_rows = {}
    for row in rows:
        key = (row["location_id"], row["observation_time"])
        if key not in unique_rows:
            unique_rows[key] = row

    if len(unique_rows) < len(rows):
        # Create a backup using the original CSV columns
        if not BACKUP_FILE.exists():
            with BACKUP_FILE.open(
                "w", newline="", encoding="utf-8-sig"
            ) as backup:
                writer = csv.DictWriter(
                    backup, fieldnames=original_fields
                )
                writer.writeheader()
                writer.writerows(rows)

        # Rewrite the CSV using its original column structure
        with CSV_FILE.open("w", newline="", encoding="utf-8-sig") as file:
            writer = csv.DictWriter(
                file, fieldnames=original_fields
            )
            writer.writeheader()
            writer.writerows(unique_rows.values())

        print(f"Removed {len(rows) - len(unique_rows)} duplicate rows.")
        print(f"Backup saved at: {BACKUP_FILE}")

    return set(unique_rows.keys())



def main():
    CSV_FILE.parent.mkdir(parents=True, exist_ok=True)

    print("Starting Bengaluru AQI collection...")

    existing_keys = clean_existing_csv()
    new_rows = []

    for location_id, (name, latitude, longitude) in enumerate(
        LOCATIONS, start=1
    ):
        try:
            row = fetch_location(
                location_id, name, latitude, longitude
            )

            if row is None or not row["observation_time"]:
                continue

            key = (row["location_id"], row["observation_time"])

            if key not in existing_keys:
                new_rows.append(row)
                existing_keys.add(key)

            print(f"Checked: {name}")

        except requests.RequestException as error:
            print(f"API error for {name}: {error}")
        except Exception as error:
            print(f"Error for {name}: {error}")

    if new_rows:
        write_header = (
            not CSV_FILE.exists() or CSV_FILE.stat().st_size == 0
        )

        with CSV_FILE.open(
            "a", newline="", encoding="utf-8-sig"
        ) as file:
            writer = csv.DictWriter(file, fieldnames=FIELDS)
            if write_header:
                writer.writeheader()
            writer.writerows(new_rows)

        print(f"Added {len(new_rows)} new rows.")
    else:
        print("No new observation time. Duplicate collection skipped.")

    print(f"Total unique records: {len(existing_keys)}")
    print(f"CSV location: {CSV_FILE}")


if __name__ == "__main__":
    main()
