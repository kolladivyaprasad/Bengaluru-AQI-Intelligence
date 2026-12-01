
import { useState } from "react";
import {
  MapPin,
  Navigation,
  Wind,
  Clock,
  Leaf,
  Car,
  Footprints,
  Bus,
  Bike,
  Zap,
  Sparkles,
  Route,
  AlertCircle,
  CheckCircle2,
  BrainCircuit,
  Lightbulb
} from "lucide-react";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const TRAVEL_MODES = [
  { id: "driving", label: "Driving", icon: Car, available: true },
  { id: "walking", label: "Walking", icon: Footprints, available: true },
  { id: "public_transport", label: "Public Transport", icon: Bus, available: false },
  { id: "scooter", label: "Scooter", icon: Zap, available: true },
  { id: "cycling", label: "Cycling", icon: Bike, available: true }
];

export default function CleanRoute() {
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [travelMode, setTravelMode] = useState("driving");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  async function findRoutes(event) {
    event.preventDefault();

    if (!origin.trim() || !destination.trim()) {
      setError("Please enter both starting point and destination.");
      return;
    }

    if (origin.trim().toLowerCase() === destination.trim().toLowerCase()) {
      setError("Starting point and destination cannot be the same.");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const response = await fetch(`${API}/api/clean-routes`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          origin: origin.trim(),
          destination: destination.trim(),
          travel_mode: travelMode,
          health_preference: "none"
        })
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const detail = Array.isArray(data.detail)
          ? data.detail.map(item => item.msg).join(", ")
          : data.detail;

        throw new Error(
          detail || `Route request failed (${response.status}).`
        );
      }

      if (!Array.isArray(data.routes) || data.routes.length === 0) {
        throw new Error("No routes were found for these locations.");
      }

      setResult(data);

    } catch (err) {
      setError(
        err.message ||
        "Unable to connect to the route planner. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  const recommendedRoute = result?.routes?.find(
    route => route.id === result.recommended_route_id
  ) || result?.routes?.[0];

  const alternativeRoutes = result?.routes?.filter(
    route => route.id !== recommendedRoute?.id
  ) || [];

  return (
    <div style={styles.page}>
      <style>{`
        @keyframes modeFadeIn {
          from {
            opacity: 0;
            transform: translateY(5px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .clean-route-mode-motion {
            animation: none !important;
            transition: none !important;
          }
        }
      `}</style>

      {/* HEADER */}
      <div style={styles.header}>
        <div style={styles.headerContent}>
          <div style={styles.headerIcon}>
            <Navigation size={30} />
          </div>

          <div>
            <h2 style={styles.headerTitle}>
              Clean Route AI
            </h2>

            <p style={styles.headerSubtitle}>
              Discover routes with lower estimated pollution exposure.
            </p>
          </div>
        </div>
      </div>

      {/* JOURNEY FORM */}
      <form onSubmit={findRoutes}>
        <section style={styles.formCard}>

          <h3 style={{ marginTop: 0 }}>
            Plan your journey
          </h3>

          <label style={styles.label}>
            Starting location
          </label>

          <div style={styles.inputWrapper}>
            <MapPin size={18} color="#7A9B87" />

            <input
              style={styles.input}
              placeholder="Example: Jayanagar"
              value={origin}
              onChange={event => setOrigin(event.target.value)}
              required
            />
          </div>

          <label style={styles.label}>
            Destination
          </label>

          <div style={styles.inputWrapper}>
            <Navigation size={18} color="#9B8BC3" />

            <input
              style={styles.input}
              placeholder="Example: Whitefield"
              value={destination}
              onChange={event => setDestination(event.target.value)}
              required
            />
          </div>

          {/* TRAVEL MODE SELECTOR */}
          <div style={styles.modeHeadingRow}>
            <h4 style={{ margin: "8px 0 12px" }}>
              Choose your travel mode
            </h4>

            <span style={styles.modeCount}>
              4 AVAILABLE
            </span>
          </div>

          <div style={styles.modeGrid}>
            {TRAVEL_MODES.map(mode => {
              const ModeIcon = mode.icon;
              const selected = travelMode === mode.id;

              return (
                <button
                  key={mode.id}
                  type="button"
                  disabled={!mode.available || loading}
                  aria-pressed={selected}
                  title={
                    mode.available
                      ? `Choose ${mode.label}`
                      : "Public transport routing is coming soon"
                  }
                  onClick={() => {
                    if (!mode.available) return;

                    setTravelMode(mode.id);
                    setResult(null);
                    setError("");
                  }}
                  style={{
                    ...styles.modeOption,
                    ...(selected ? styles.modeOptionSelected : {}),
                    ...(!mode.available ? styles.modeOptionDisabled : {}),
                    cursor:
                      mode.available && !loading
                        ? "pointer"
                        : "not-allowed"
                  }}
                >
                  <span
                    style={{
                      ...styles.modeIconWrap,
                      ...(selected ? styles.modeIconWrapSelected : {})
                    }}
                  >
                    <ModeIcon size={20} />
                  </span>

                  <span style={styles.modeLabel}>
                    {mode.label}
                  </span>

                  {selected && (
                    <CheckCircle2
                      size={16}
                      style={styles.modeCheck}
                    />
                  )}

                  {!mode.available && (
                    <span style={styles.comingSoon}>
                      SOON
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <p style={styles.helperText}>
            {travelMode === "scooter"
              ? "Scooter uses the motor-vehicle route profile; scooter-specific restrictions are not guaranteed."
              : "Choose a mode to find routes and compare estimated air quality along the journey."}
          </p>
        </section>

        {/* FIND ROUTE BUTTON */}
        <button
          type="submit"
          disabled={loading}
          style={{
            ...styles.submitButton,
            opacity: loading ? 0.6 : 1,
            cursor: loading ? "not-allowed" : "pointer"
          }}
        >
          <Sparkles
            size={17}
            style={{ verticalAlign: "middle" }}
          />

          {" "}

          {loading
            ? "Finding cleaner routes..."
            : "Find Cleanest Route"}
        </button>
      </form>

      {/* ERROR MESSAGE */}
      {error && (
        <div style={styles.errorBox}>
          <AlertCircle size={19} />
          <span>{error}</span>
        </div>
      )}

      {/* ROUTE RESULTS */}
      {result && recommendedRoute && (
        <section style={styles.resultsSection}>

          <div style={styles.resultsHeading}>
            <Leaf size={22} color="#648D76" />

            <h3 style={{ margin: 0 }}>
              Route recommendations
            </h3>
          </div>

          <p style={styles.journeyText}>
            {result.origin?.name || origin}
            {" → "}
            {result.destination?.name || destination}
          </p>

          <div style={styles.resultModeTag}>
            {TRAVEL_MODES.find(
              mode => mode.id === result.travel_mode
            )?.label || result.travel_mode_label || travelMode}
          </div>

          {/* RECOMMENDED ROUTE */}
          <RouteCard
            route={recommendedRoute}
            recommended={true}
          />

          {/* ALTERNATIVE ROUTES */}
          {alternativeRoutes.length > 0 && (
            <>
              <h3 style={styles.alternativeHeading}>
                Alternative routes
              </h3>

              {alternativeRoutes.map((route, index) => (
                <RouteCard
                  key={route.id || index}
                  route={route}
                  recommended={false}
                  referenceAQI={recommendedRoute.average_aqi}
                  alternativeNumber={index + 2}
                />
              ))}
            </>
          )}

          {/* AI RECOMMENDATION */}
          {result.recommendation && (
            <div style={styles.aiCard}>

              <div style={styles.aiHeader}>

                <div style={styles.aiIcon}>
                  <BrainCircuit size={25} />
                </div>

                <div style={{ flex: 1 }}>
                  <div style={styles.aiEyebrow}>
                    INTELLIGENT ROUTE ANALYSIS
                  </div>

                  <h3 style={styles.aiTitle}>
                    AI-Powered Insight
                  </h3>

                  <p style={styles.aiSubtitle}>
                    Your journey, analysed for cleaner travel.
                  </p>
                </div>

                <div style={styles.aiSparkle}>
                  <Sparkles size={22} />
                </div>

              </div>

              <div style={styles.aiMessage}>

                <div style={styles.aiMessageIcon}>
                  <Lightbulb size={19} />
                </div>

                <p style={styles.aiText}>
                  {result.recommendation}
                </p>

              </div>

              <div style={styles.aiFooter}>
                <span>
                  <span style={styles.aiDot}>●</span>
                  Based on estimated AQI and travel duration
                </span>

                <span style={styles.aiPowered}>
                  AIRWATCH AI
                </span>
              </div>

            </div>
          )}

          {/* LIMITATIONS */}
          {Array.isArray(result.limitations) &&
            result.limitations.length > 0 && (
              <div style={styles.limitations}>
                <strong>Important notes</strong>

                <ul style={{
                  paddingLeft: 20,
                  lineHeight: 1.7
                }}>
                  {result.limitations.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
        </section>
      )}

      {/* DISCLAIMER */}
      <p style={styles.disclaimer}>
        AQI values are model-based estimates, not direct roadside
        measurements. The exposure index is a relative comparison
        indicator, not a medical measurement or safety guarantee.
      </p>
    </div>
  );
}


/* REUSABLE ROUTE CARD */

function RouteCard({
  route,
  recommended,
  referenceAQI,
  alternativeNumber
}) {
  const routeAQI = Number(route.average_aqi);
  const baseAQI = Number(referenceAQI);

  const validComparison =
    route.average_aqi != null &&
    referenceAQI != null &&
    Number.isFinite(routeAQI) &&
    Number.isFinite(baseAQI);

  const difference = validComparison
    ? routeAQI - baseAQI
    : null;

  const comparisonColor =
    difference === null ? "#77758A" :
    difference < 0 ? "#27834D" :
    difference > 0 ? "#C04444" :
    "#A87518";

  const comparisonBackground =
    difference === null ? "#F2F0F5" :
    difference < 0 ? "#E3F4E8" :
    difference > 0 ? "#FCE8E8" :
    "#FFF3D9";

  return (
    <div style={{
      ...styles.routeCard,
      background: recommended ? "#EAF5ED" : "#F7F4FB",
      borderColor: recommended ? "#B9D8C1" : "#EAE5F0"
    }}>

      <div style={styles.routeTitleRow}>
        <div>
          {recommended && (
            <div style={styles.recommendedLabel}>
              <CheckCircle2 size={16} />
              RECOMMENDED ROUTE
            </div>
          )}

          {!recommended && (
            <div style={styles.alternativeLabel}>
              ALTERNATIVE ROUTE {alternativeNumber}
            </div>
          )}

          <h3 style={styles.routeName}>
            {route.name || "Route"}
          </h3>
        </div>
      </div>

      {/* FOUR METRIC CARDS */}
      <div style={styles.metricGrid}>

        <Metric
          icon={<Clock size={19} />}
          label="Travel time"
          value={
            route.duration_minutes != null
              ? `${Number(route.duration_minutes).toFixed(1)} min`
              : "Unavailable"
          }
        />

        <Metric
          icon={<Route size={19} />}
          label="Distance"
          value={
            route.distance_km != null
              ? `${Number(route.distance_km).toFixed(2)} km`
              : "Unavailable"
          }
        />

        <Metric
          icon={<Wind size={19} />}
          label="Estimated AQI"
          value={route.average_aqi ?? "Unavailable"}
        />

        <Metric
          icon={<Leaf size={19} />}
          label="Exposure index"
          value={
            route.exposure_score != null
              ? Number(route.exposure_score).toFixed(1)
              : "Unavailable"
          }
        />

      </div>

      {/* AQI COMPARISON */}
      {!recommended && (
        <div style={{
          ...styles.comparisonBox,
          background: comparisonBackground,
          color: comparisonColor
        }}>

          <strong style={{ fontSize: 12 }}>
            {difference === null
              ? "AQI comparison unavailable"
              : difference < 0
                ? "Lower AQI than recommended route"
                : difference > 0
                  ? "Higher AQI than recommended route"
                  : "Same AQI as recommended route"}
          </strong>

          <strong style={{ fontSize: 14 }}>
            {difference === null
              ? "—"
              : difference > 0
                ? `+${difference.toFixed(1)} AQI`
                : difference < 0
                  ? `${difference.toFixed(1)} AQI`
                  : "No difference"}
          </strong>
        </div>
      )}

    </div>
  );
}


/* REUSABLE METRIC CARD */

function Metric({ icon, label, value }) {
  return (
    <div style={styles.metricCard}>
      <div style={{
        color: "#648D76",
        marginBottom: 7
      }}>
        {icon}
      </div>

      <div style={styles.metricLabel}>
        {label}
      </div>

      <strong style={styles.metricValue}>
        {value}
      </strong>
    </div>
  );
}


/* ALL STYLES */

const styles = {
  page: {
    background: "#FCFBFE",
    borderRadius: 25,
    padding: 24,
    color: "#344054",
    minHeight: 650
  },

  header: {
    background: "linear-gradient(115deg,#DCEFE4,#E9E2F7,#FCE8DA)",
    padding: 27,
    borderRadius: 22,
    marginBottom: 25
  },

  headerContent: {
    display: "flex",
    gap: 12,
    alignItems: "center"
  },

  headerIcon: {
    background: "white",
    padding: 13,
    borderRadius: 15,
    color: "#648D76"
  },

  headerTitle: {
    margin: 0,
    fontSize: 25
  },

  headerSubtitle: {
    margin: "6px 0 0",
    fontSize: 13
  },

  formCard: {
    background: "white",
    padding: 23,
    borderRadius: 20,
    border: "1px solid #ECE8F2",
    marginBottom: 20
  },

  label: {
    fontSize: 13,
    fontWeight: 600
  },

  inputWrapper: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    background: "#F9F8FC",
    border: "1px solid #EAE5F0",
    borderRadius: 12,
    padding: "5px 12px",
    margin: "8px 0 17px"
  },

  input: {
    flex: 1,
    minWidth: 0,
    border: "none",
    outline: "none",
    background: "transparent",
    padding: 12,
    fontSize: 14,
    color: "#344054"
  },

  modeHeadingRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8
  },

  modeCount: {
    color: "#8065B3",
    background: "#F0EAFE",
    borderRadius: 20,
    padding: "5px 9px",
    fontSize: 9,
    fontWeight: 800,
    letterSpacing: 0.7
  },

  modeGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))",
    gap: 10
  },

  modeOption: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    gap: 9,
    minHeight: 58,
    padding: "10px 11px",
    borderRadius: 14,
    border: "1px solid #E8E2F2",
    background: "#FAF9FD",
    color: "#5D5674",
    fontSize: 12,
    fontWeight: 650,
    textAlign: "left",
    transition: "all 180ms ease",
    animation: "modeFadeIn 260ms ease both"
  },

  modeOptionSelected: {
    background: "linear-gradient(120deg, #EEE8FF, #E7EEFF)",
    border: "1.5px solid #9C88D4",
    color: "#59478A",
    boxShadow: "0 5px 14px rgba(128, 101, 201, 0.13)",
    transform: "translateY(-2px)"
  },

  modeOptionDisabled: {
    background: "#F5F4F7",
    border: "1px dashed #D8D3E0",
    color: "#9691A0"
  },

  modeIconWrap: {
    width: 34,
    height: 34,
    minWidth: 34,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    background: "#F0ECF7",
    color: "#8876B5",
    transition: "all 180ms ease"
  },

  modeIconWrapSelected: {
    background: "#8065C9",
    color: "#FFFFFF"
  },

  modeLabel: {
    lineHeight: 1.25
  },

  modeCheck: {
    marginLeft: "auto",
    color: "#8065C9",
    flexShrink: 0
  },

  comingSoon: {
    position: "absolute",
    top: 5,
    right: 6,
    color: "#8A8297",
    fontSize: 7,
    fontWeight: 800,
    letterSpacing: 0.4
  },

  helperText: {
    fontSize: 11,
    color: "#89899A",
    marginTop: 12,
    lineHeight: 1.6
  },

  submitButton: {
    width: "100%",
    padding: 16,
    border: "none",
    borderRadius: 15,
    background: "linear-gradient(110deg,#DCEFE4,#DFECF8)",
    color: "#344054",
    fontSize: 15,
    fontWeight: 700
  },

  errorBox: {
    display: "flex",
    gap: 10,
    alignItems: "center",
    color: "#A33D48",
    background: "#FCE8E8",
    padding: 14,
    borderRadius: 12,
    marginTop: 18,
    fontSize: 13
  },

  resultsSection: {
    background: "white",
    padding: 22,
    borderRadius: 20,
    marginTop: 24,
    border: "1px solid #EAE5F0"
  },

  resultsHeading: {
    display: "flex",
    alignItems: "center",
    gap: 10
  },

  journeyText: {
    fontSize: 13,
    color: "#77758A",
    marginTop: 10
  },

  resultModeTag: {
    display: "inline-flex",
    marginTop: 2,
    padding: "5px 10px",
    borderRadius: 20,
    background: "#F0EAFE",
    color: "#7059A8",
    fontSize: 10,
    fontWeight: 750
  },

  routeCard: {
    border: "1px solid",
    borderRadius: 17,
    padding: 18,
    marginTop: 17
  },

  routeTitleRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10
  },

  recommendedLabel: {
    display: "flex",
    alignItems: "center",
    gap: 7,
    color: "#477A59",
    fontSize: 11,
    fontWeight: 700
  },

  alternativeLabel: {
    color: "#76649A",
    fontSize: 11,
    fontWeight: 700
  },

  routeName: {
    margin: "10px 0 0",
    fontSize: 19
  },

  metricGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
    gap: 10,
    marginTop: 15
  },

  metricCard: {
    background: "rgba(255,255,255,0.85)",
    borderRadius: 12,
    padding: 12,
    minWidth: 0
  },

  metricLabel: {
    fontSize: 11,
    color: "#77758A"
  },

  metricValue: {
    display: "block",
    marginTop: 5,
    fontSize: 15,
    overflowWrap: "anywhere"
  },

  comparisonBox: {
    marginTop: 15,
    padding: 13,
    borderRadius: 12,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8
  },

  alternativeHeading: {
    marginTop: 28,
    marginBottom: 5
  },

  /* AI RECOMMENDATION DESIGN */

  aiCard: {
    marginTop: 25,
    padding: 21,
    borderRadius: 20,
    background: "linear-gradient(135deg, #F0EAFE 0%, #E9EDFF 52%, #E4F3F6 100%)",
    border: "1px solid #C9BDF0",
    boxShadow: "0 8px 24px rgba(111, 91, 166, 0.14), inset 0 1px 0 rgba(255,255,255,0.9)",
    position: "relative",
    overflow: "hidden"
  },

  aiHeader: {
    display: "flex",
    alignItems: "center",
    gap: 13
  },

  aiIcon: {
    width: 49,
    height: 49,
    minWidth: 49,
    borderRadius: 15,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "white",
    background: "linear-gradient(135deg, #8065C9, #A18BE5)",
    boxShadow: "0 5px 13px rgba(112, 87, 179, 0.25)"
  },

  aiEyebrow: {
    color: "#8065B3",
    fontSize: 10,
    fontWeight: 800,
    letterSpacing: 1.3,
    marginBottom: 4
  },

  aiTitle: {
    margin: 0,
    fontSize: 19,
    color: "#493D70",
    fontWeight: 750
  },

  aiSubtitle: {
    margin: "5px 0 0",
    color: "#77708F",
    fontSize: 12
  },

  aiSparkle: {
    color: "#9277D2",
    alignSelf: "flex-start",
    padding: 5
  },

  aiMessage: {
    display: "flex",
    alignItems: "flex-start",
    gap: 12,
    marginTop: 19,
    padding: 17,
    background: "rgba(255,255,255,0.76)",
    border: "1px solid rgba(255,255,255,0.95)",
    borderRadius: 15,
    boxShadow: "0 3px 12px rgba(104, 86, 151, 0.06)"
  },

  aiMessageIcon: {
    color: "#8065B3",
    marginTop: 2,
    minWidth: 19
  },

  aiText: {
    color: "#514B6D",
    fontSize: 13,
    lineHeight: 1.8,
    margin: 0
  },

  aiFooter: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 9,
    marginTop: 15,
    color: "#77708F",
    fontSize: 10
  },

  aiDot: {
    color: "#55A978",
    marginRight: 6,
    fontSize: 12
  },

  aiPowered: {
    fontWeight: 800,
    letterSpacing: 1,
    color: "#8065B3"
  },

  limitations: {
    marginTop: 18,
    fontSize: 12,
    color: "#77758A"
  },

  disclaimer: {
    color: "#89899A",
    fontSize: 11,
    textAlign: "center",
    lineHeight: 1.7,
    marginTop: 22
  }
};
