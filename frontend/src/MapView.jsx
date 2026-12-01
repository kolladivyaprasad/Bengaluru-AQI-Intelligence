
import { useState } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup
} from "react-leaflet";

import "leaflet/dist/leaflet.css";
import "./MapView.css";

function getAQIColor(aqi) {
  if (aqi == null) return "#9ca3af";
  if (aqi <= 50) return "#22c55e";
  if (aqi <= 100) return "#eab308";
  if (aqi <= 150) return "#f97316";
  if (aqi <= 200) return "#ef4444";
  if (aqi <= 300) return "#a855f7";
  return "#7f1d1d";
}

function MapView({ locations = [] }) {
  const [selected, setSelected] = useState(null);

  const validLocations = locations.filter(
    (location) =>
      Number.isFinite(Number(location.latitude)) &&
      Number.isFinite(Number(location.longitude))
  );

  return (
    <div className="map-section">

      <div className="map-heading">
        <div>
          <h2>Bengaluru Air Quality Map</h2>
          <p>Click any marker to explore local air quality</p>
        </div>
        <span>{validLocations.length} locations</span>
      </div>

      <div className="map-layout">

        <div className="map-container">
          <MapContainer
            center={[12.9716, 77.5946]}
            zoom={10}
            scrollWheelZoom={true}
            className="bengaluru-map"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {validLocations.map((location) => (
              <CircleMarker
                key={location.location_id}
                center={[
                  Number(location.latitude),
                  Number(location.longitude)
                ]}
                radius={9}
                pathOptions={{
                  color: getAQIColor(location.aqi),
                  fillColor: getAQIColor(location.aqi),
                  fillOpacity: 0.85,
                  weight: 2
                }}
                eventHandlers={{
                  click: () => setSelected(location)
                }}
              >
                <Popup>
                  <strong>{location.location_name}</strong>
                  <br />
                  AQI: {location.aqi ?? "Unavailable"}
                  <br />
                  {location.category}
                </Popup>
              </CircleMarker>
            ))}
          </MapContainer>
        </div>

        <div className="map-details">

          {selected ? (
            <>
              <h3>{selected.location_name}</h3>

              <div
                className="selected-aqi"
                style={{
                  borderColor: getAQIColor(selected.aqi)
                }}
              >
                <span>US AQI</span>
                <strong
                  style={{ color: getAQIColor(selected.aqi) }}
                >
                  {selected.aqi ?? "N/A"}
                </strong>
                <span>{selected.category}</span>
              </div>

              <h4>Pollutant readings</h4>

              <div className="pollutant-list">
                <p>PM2.5 <strong>{selected.pm2_5 ?? "N/A"}</strong></p>
                <p>PM10 <strong>{selected.pm10 ?? "N/A"}</strong></p>
                <p>NO₂ <strong>{selected.nitrogen_dioxide ?? "N/A"}</strong></p>
                <p>O₃ <strong>{selected.ozone ?? "N/A"}</strong></p>
                <p>CO <strong>{selected.carbon_monoxide ?? "N/A"}</strong></p>
                <p>SO₂ <strong>{selected.sulphur_dioxide ?? "N/A"}</strong></p>
              </div>

              <p className="map-timestamp">
                Observation: {selected.observation_time || "Unavailable"}
              </p>

              <p className="map-timestamp">
                Source: {selected.data_source || "Unavailable"}
              </p>
            </>
          ) : (
            <div className="map-empty">
              <h3>Select a location</h3>
              <p>Click any coloured marker on the map to see its AQI and pollutant details.</p>
            </div>
          )}

        </div>
      </div>

      <div className="map-legend">
        <span><i style={{ background: "#22c55e" }} /> Good</span>
        <span><i style={{ background: "#eab308" }} /> Moderate</span>
        <span><i style={{ background: "#f97316" }} /> Sensitive groups</span>
        <span><i style={{ background: "#ef4444" }} /> Unhealthy</span>
        <span><i style={{ background: "#a855f7" }} /> Very unhealthy</span>
        <span><i style={{ background: "#7f1d1d" }} /> Hazardous</span>
      </div>

      <p className="map-disclaimer">
        AQI readings are model-based estimates from Open-Meteo,
        not direct measurements from physical monitoring stations.
      </p>

    </div>
  );
}

export default MapView;
