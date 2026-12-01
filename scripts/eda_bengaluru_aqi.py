import pandas as pd
import matplotlib.pyplot as plt
from pathlib import Path

FILE = Path("bengaluru_aqi_40_locations_hourly.csv")
OUT = Path("aqi_eda_outputs")
OUT.mkdir(exist_ok=True)

if not FILE.exists():
    raise FileNotFoundError(
        f"Could not find {FILE}. Keep this script in the same folder as the CSV."
    )

df = pd.read_csv(FILE)
df["timestamp_ist"] = pd.to_datetime(df["timestamp_ist"], errors="coerce")

print("\n=== BENGALURU AQI DATASET CHECK ===")
print("Rows:", len(df))
print("Named locations:", df["location_name"].nunique())
print("Distinct model grid coordinates:",
      df[["model_grid_latitude", "model_grid_longitude"]].drop_duplicates().shape[0])
print("Time range:", df["timestamp_ist"].min(), "to", df["timestamp_ist"].max())
print("\nMissing values:\n", df.isna().sum())
print("\nDuplicate location-time rows:",
      df.duplicated(["location_id", "timestamp_ist"]).sum())
print("\nAQI summary:\n", df["us_aqi"].describe())
print("\nRows per location:\n", df.groupby("location_name").size().to_string())

# 1. Average AQI by named area (note: nearby areas may share model grid data)
area_avg = (
    df.groupby("location_name", as_index=False)["us_aqi"]
      .mean()
      .sort_values("us_aqi", ascending=False)
)
plt.figure(figsize=(13, 8))
plt.barh(area_avg["location_name"], area_avg["us_aqi"])
plt.xlabel("Average US AQI")
plt.ylabel("Bengaluru area")
plt.title("Average model-estimated AQI by area")
plt.gca().invert_yaxis()
plt.tight_layout()
plt.savefig(OUT / "01_average_aqi_by_area.png", dpi=160)
plt.close()

# 2. Hourly AQI trend across the dataset (one line per model grid)
grid = (
    df.groupby(["model_grid_latitude", "model_grid_longitude", "timestamp_ist"], as_index=False)["us_aqi"]
      .mean()
)
plt.figure(figsize=(13, 6))
for (lat, lon), part in grid.groupby(["model_grid_latitude", "model_grid_longitude"]):
    plt.plot(part["timestamp_ist"], part["us_aqi"], label=f"{lat}, {lon}")
plt.xlabel("Time")
plt.ylabel("US AQI")
plt.title("Hourly AQI trend by distinct model grid")
plt.legend(title="Model grid", fontsize=7)
plt.xticks(rotation=30)
plt.tight_layout()
plt.savefig(OUT / "02_hourly_aqi_by_model_grid.png", dpi=160)
plt.close()

# 3. AQI distribution
plt.figure(figsize=(9, 5))
plt.hist(df["us_aqi"].dropna(), bins=20)
plt.xlabel("US AQI")
plt.ylabel("Number of hourly records")
plt.title("Distribution of hourly US AQI values")
plt.tight_layout()
plt.savefig(OUT / "03_aqi_distribution.png", dpi=160)
plt.close()

# 4. Pollutant correlation matrix
pollutants = [
    "us_aqi", "pm2_5", "pm10", "nitrogen_dioxide",
    "ozone", "carbon_monoxide", "sulphur_dioxide"
]
corr = df[pollutants].corr(numeric_only=True)
plt.figure(figsize=(9, 7))
plt.imshow(corr, aspect="auto", vmin=-1, vmax=1)
plt.colorbar(label="Correlation")
plt.xticks(range(len(pollutants)), pollutants, rotation=45, ha="right")
plt.yticks(range(len(pollutants)), pollutants)
plt.title("Correlation between AQI and pollutants")
for i in range(len(pollutants)):
    for j in range(len(pollutants)):
        plt.text(j, i, f"{corr.iloc[i, j]:.2f}", ha="center", va="center", fontsize=8)
plt.tight_layout()
plt.savefig(OUT / "04_pollutant_correlation.png", dpi=160)
plt.close()

# Save a compact text report
with open(OUT / "dataset_summary.txt", "w", encoding="utf-8") as f:
    f.write("BENGALURU AQI DATASET SUMMARY\n")
    f.write(f"Rows: {len(df)}\n")
    f.write(f"Named locations: {df['location_name'].nunique()}\n")
    f.write(f"Distinct model grids: {df[['model_grid_latitude','model_grid_longitude']].drop_duplicates().shape[0]}\n")
    f.write(f"Time range: {df['timestamp_ist'].min()} to {df['timestamp_ist'].max()}\n")
    f.write(f"Duplicate location-time rows: {df.duplicated(['location_id','timestamp_ist']).sum()}\n\n")
    f.write("Missing values:\n")
    f.write(df.isna().sum().to_string())
    f.write("\n\nAverage AQI by area:\n")
    f.write(area_avg.to_string(index=False))

print(f"\nDone! Open the '{OUT}' folder.")
print("It contains 4 graph PNG files and dataset_summary.txt.")
print("Important: the API response contains model estimates, not 40 independent sensor readings.")
