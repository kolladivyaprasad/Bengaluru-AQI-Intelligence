
import { useState } from "react";
import {
  HeartPulse, Wind, Activity, ShieldCheck, Sparkles,
  Thermometer, Droplets, Sun, AlertTriangle, CheckCircle2,
  MessageCircle, Send, LoaderCircle, Home, Leaf, Cloud,
  Stethoscope, RefreshCw
} from "lucide-react";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";


const CONDITIONS = [
  "Asthma",
  "Bronchitis",
  "COPD (Chronic Obstructive Pulmonary Disease)",
  "Allergies",
  "Sinusitis",
  "Heart-related conditions",
  "High blood pressure",
  "Respiratory infections",
  "Diabetes",
  "Migraine",
  "Skin sensitivity",
  "No existing health conditions",
  "Other"
];

const SYMPTOMS = [
  "Coughing",
  "Difficulty breathing",
  "Wheezing",
  "Eye irritation",
  "Throat irritation",
  "Headache",
  "Fatigue",
  "No symptoms",
  "Other"
];

const TARGETS = [
  "Myself",
  "Child (below 12 years)",
  "Elderly person (above 60 years)",
  "Pregnant woman",
  "Someone else"
];

const SENSITIVITIES = [
  "Highly sensitive",
  "Moderately sensitive",
  "Not very sensitive",
  "Not sure"
];

function getRiskColor(level = "") {
  const value = level.toLowerCase();

  if (value.includes("urgent") || value.includes("severe")) {
    return { color: "#B83E48", background: "#FCE8EA" };
  }

  if (value.includes("high") || value.includes("increased") || value.includes("very high")) {
    return { color: "#A65D32", background: "#FCEBDD" };
  }

  if (value.includes("unavailable")) {
    return { color: "#77758A", background: "#F0EFF4" };
  }

  return { color: "#477B5A", background: "#E5F3E9" };
}

function getWeatherDescription(code) {
  if (code == null) return "Unavailable";

  if (code === 0) return "Clear sky";
  if ([1, 2, 3].includes(code)) return "Partly cloudy";
  if ([45, 48].includes(code)) return "Foggy";
  if ([51, 53, 55, 56, 57].includes(code)) return "Drizzle";
  if ([61, 63, 65, 66, 67].includes(code)) return "Rain";
  if ([71, 73, 75, 77].includes(code)) return "Snow";
  if ([80, 81, 82].includes(code)) return "Rain showers";
  if ([95, 96, 99].includes(code)) return "Thunderstorm";

  return "Weather conditions unavailable";
}

function SectionTitle({ icon: Icon, title, subtitle }) {
  return (
    <div style={styles.sectionTitle}>
      <div style={styles.sectionIcon}>
        <Icon size={20} />
      </div>
      <div>
        <h3 style={styles.sectionHeading}>{title}</h3>
        {subtitle && <p style={styles.sectionSubtitle}>{subtitle}</p>}
      </div>
    </div>
  );
}

function InfoCard({ icon: Icon, label, value, note }) {
  return (
    <div style={styles.infoCard}>
      <div style={styles.infoIcon}>
        <Icon size={19} />
      </div>
      <span style={styles.infoLabel}>{label}</span>
      <strong style={styles.infoValue}>{value ?? "Unavailable"}</strong>
      {note && <span style={styles.infoNote}>{note}</span>}
    </div>
  );
}

export default function BreatheSafe() {
  const [conditions, setConditions] = useState([]);
  const [otherCondition, setOtherCondition] = useState("");
  const [adviceFor, setAdviceFor] = useState("Myself");
  const [sensitivity, setSensitivity] = useState("Not sure");
  const [symptoms, setSymptoms] = useState([]);
  const [otherSymptom, setOtherSymptom] = useState("");

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Hello! 🌿 I'm BreatheSafe AI. Ask me about today's air quality, outdoor activities, masks or ways to improve your indoor air."
    }
  ]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");

  function toggleSelection(value, selected, setter, exclusiveValue) {
    if (value === exclusiveValue) {
      setter(selected.includes(value) ? [] : [value]);
      return;
    }

    setter(previous => {
      const withoutExclusive = previous.filter(item => item !== exclusiveValue);

      return withoutExclusive.includes(value)
        ? withoutExclusive.filter(item => item !== value)
        : [...withoutExclusive, value];
    });
  }

  const profile = {
    conditions,
    other_condition: otherCondition,
    advice_for: adviceFor,
    sensitivity,
    symptoms,
    other_symptom: otherSymptom
  };

  async function generateAdvisory(event) {
    event.preventDefault();

    if (conditions.length === 0) {
      setError("Please select at least one health condition or choose 'No existing health conditions'.");
      return;
    }

    if (conditions.includes("Other") && !otherCondition.trim()) {
      setError("Please describe the other health condition.");
      return;
    }

    if (symptoms.includes("Other") && !otherSymptom.trim()) {
      setError("Please describe the other symptom.");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const response = await fetch(`${API}/api/breathe-safe/advisory`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not generate your advisory.");
      }

      setResult(data);

    } catch (err) {
      setError(err.message || "Unable to connect to BreatheSafe AI.");
    } finally {
      setLoading(false);
    }
  }

  async function askBreatheSafe(event) {
    event.preventDefault();

    const text = question.trim();

    if (!text || chatLoading) return;

    if (!result) {
      setChatError("Please generate your health advisory first so BreatheSafe AI can use your health profile.");
      return;
    }

    setMessages(previous => [
      ...previous,
      { role: "user", text }
    ]);

    setQuestion("");
    setChatError("");
    setChatLoading(true);

    try {
      const response = await fetch(`${API}/api/breathe-safe/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: text,
          profile,
          environment: result.environment
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "The assistant could not respond.");
      }

      setMessages(previous => [
        ...previous,
        { role: "assistant", text: data.reply }
      ]);

    } catch (err) {
      setChatError(err.message);
    } finally {
      setChatLoading(false);
    }
  }

  const environment = result?.environment;
  const advisory = result?.advisory;
  const riskStyle = getRiskColor(advisory?.risk_level);

  return (
    <div style={styles.page}>
      <style>{`
        @keyframes breatheIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .breathe-card {
          animation: breatheIn 350ms ease both;
        }
        .breathe-option {
          transition: all 180ms ease;
        }
        .breathe-option:hover {
          transform: translateY(-2px);
          border-color: #9DBEAD !important;
        }
        .breathe-button:hover {
          filter: brightness(0.97);
        }
        @media (prefers-reduced-motion: reduce) {
          .breathe-card, .breathe-option {
            animation: none !important;
            transition: none !important;
          }
        }
      `}</style>

      {/* WELCOME HEADER */}
      <div style={styles.hero}>
        <div style={styles.heroIcon}>
          <HeartPulse size={34} />
        </div>

        <div style={{ flex: 1 }}>
          <span style={styles.eyebrow}>PERSONALIZED ENVIRONMENTAL WELLNESS</span>
          <h2 style={styles.heroTitle}>BreatheSafe AI</h2>
          <p style={styles.heroText}>
            Your health matters. Let's understand your health needs
            and help you breathe safer.
          </p>
        </div>

        <div style={styles.heroBadge}>
          <ShieldCheck size={15} />
          Health awareness
        </div>
      </div>

      {/* HEALTH PROFILE FORM */}
      <form onSubmit={generateAdvisory}>
        <section style={styles.formSection}>
          <SectionTitle
            icon={HeartPulse}
            title="Your interactive health profile"
            subtitle="Your selections are used to prepare your advisory and are not saved to a database."
          />

          {/* Q1 */}
          <div style={styles.question}>
            <h4 style={styles.questionTitle}>
              Q1. Are you currently dealing with any of these health conditions?
            </h4>
            <p style={styles.questionHint}>Select all that apply.</p>

            <div style={styles.optionGrid}>
              {CONDITIONS.map(item => {
                const selected = conditions.includes(item);

                return (
                  <label
                    key={item}
                    className="breathe-option"
                    style={{
                      ...styles.option,
                      ...(selected ? styles.optionSelected : {})
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() =>
                        toggleSelection(
                          item,
                          conditions,
                          setConditions,
                          "No existing health conditions"
                        )
                      }
                    />
                    <span>{item}</span>
                  </label>
                );
              })}
            </div>

            {conditions.includes("Other") && (
              <input
                style={styles.textInput}
                placeholder="Please describe the health condition"
                value={otherCondition}
                onChange={e => setOtherCondition(e.target.value)}
              />
            )}
          </div>

          {/* Q2 */}
          <div style={styles.question}>
            <h4 style={styles.questionTitle}>
              Q2. Who are you seeking advice for?
            </h4>

            <div style={styles.optionGrid}>
              {TARGETS.map(item => (
                <label
                  key={item}
                  className="breathe-option"
                  style={{
                    ...styles.option,
                    ...(adviceFor === item ? styles.optionSelected : {})
                  }}
                >
                  <input
                    type="radio"
                    name="adviceFor"
                    checked={adviceFor === item}
                    onChange={() => setAdviceFor(item)}
                  />
                  <span>{item}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Q3 */}
          <div style={styles.question}>
            <h4 style={styles.questionTitle}>
              Q3. How sensitive are you to air pollution?
            </h4>

            <div style={styles.optionGrid}>
              {SENSITIVITIES.map(item => (
                <label
                  key={item}
                  className="breathe-option"
                  style={{
                    ...styles.option,
                    ...(sensitivity === item ? styles.optionSelected : {})
                  }}
                >
                  <input
                    type="radio"
                    name="sensitivity"
                    checked={sensitivity === item}
                    onChange={() => setSensitivity(item)}
                  />
                  <span>{item}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Q4 */}
          <div style={styles.question}>
            <h4 style={styles.questionTitle}>
              Q4. Are you currently experiencing any symptoms?
            </h4>
            <p style={styles.questionHint}>Select all that apply.</p>

            <div style={styles.optionGrid}>
              {SYMPTOMS.map(item => {
                const selected = symptoms.includes(item);

                return (
                  <label
                    key={item}
                    className="breathe-option"
                    style={{
                      ...styles.option,
                      ...(selected ? styles.optionSelected : {})
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() =>
                        toggleSelection(
                          item,
                          symptoms,
                          setSymptoms,
                          "No symptoms"
                        )
                      }
                    />
                    <span>{item}</span>
                  </label>
                );
              })}
            </div>

            {symptoms.includes("Other") && (
              <input
                style={styles.textInput}
                placeholder="Please describe your symptom"
                value={otherSymptom}
                onChange={e => setOtherSymptom(e.target.value)}
              />
            )}
          </div>

          {error && (
            <div style={styles.error}>
              <AlertTriangle size={18} />
              {error}
            </div>
          )}

          <button
            className="breathe-button"
            type="submit"
            disabled={loading}
            style={{
              ...styles.generateButton,
              opacity: loading ? 0.65 : 1
            }}
          >
            {loading
              ? <><LoaderCircle size={18} /> Generating your advisory...</>
              : <><Sparkles size={18} /> Generate My Health Advisory</>}
          </button>
        </section>
      </form>

      {/* RESULTS */}
      {result && (
        <div className="breathe-card" style={styles.results}>

          {/* ENVIRONMENT */}
          <SectionTitle
            icon={Wind}
            title="Your current environment"
            subtitle="Latest available Bengaluru environmental readings."
          />

          <div style={styles.infoGrid}>
            <InfoCard
              icon={Activity}
              label="US AQI"
              value={environment.aqi ?? "Unavailable"}
              note={environment.aqi_category}
            />
            <InfoCard
              icon={Wind}
              label="PM2.5"
              value={environment.pm2_5 != null ? `${environment.pm2_5} µg/m³` : "Unavailable"}
            />
            <InfoCard
              icon={Wind}
              label="PM10"
              value={environment.pm10 != null ? `${environment.pm10} µg/m³` : "Unavailable"}
            />
            <InfoCard
              icon={Thermometer}
              label="Temperature"
              value={environment.temperature != null ? `${environment.temperature} °C` : "Unavailable"}
              note={getWeatherDescription(environment.weather_code)}
            />
            <InfoCard
              icon={Droplets}
              label="Humidity"
              value={environment.humidity != null ? `${environment.humidity}%` : "Unavailable"}
            />
            <InfoCard
              icon={Cloud}
              label="Feels like"
              value={environment.feels_like != null ? `${environment.feels_like} °C` : "Unavailable"}
            />
          </div>

          <p style={styles.dataNote}>
            Source: {Object.values(environment.sources || {}).filter(Boolean).join(" · ") || "Unavailable"}.
            {" "}Weather and air-quality readings may have different observation times.
          </p>

          {environment.data_warnings?.length > 0 && (
            <div style={styles.warning}>
              Some environmental services were unavailable. Missing values
              are not replaced with simulated readings.
            </div>
          )}

          {/* RISK */}
          <div style={styles.dashboardCard}>
            <SectionTitle
              icon={HeartPulse}
              title="Your current health risk"
            />

            <div style={{
              ...styles.riskBox,
              background: riskStyle.background,
              color: riskStyle.color
            }}>
              <span style={styles.riskLabel}>PERSONALIZED ENVIRONMENTAL RISK</span>
              <strong style={styles.riskValue}>{advisory.risk_level}</strong>
              <span style={{ fontSize: 12 }}>
                AQI is one environmental indicator and cannot determine
                your individual medical risk.
              </span>
            </div>

            {advisory.emergency && (
              <div style={styles.emergency}>
                <AlertTriangle size={23} />
                <div>
                  <strong>Seek immediate emergency medical care</strong>
                  <p style={{ margin: "6px 0 0", lineHeight: 1.6 }}>
                    Severe breathlessness, chest pain, fainting or blue lips
                    can be medical emergencies. Do not wait for an AI response.
                  </p>
                </div>
              </div>
            )}

            <h4 style={styles.subheading}>Why this matters</h4>
            {advisory.reasons.map((item, index) => (
              <p key={index} style={styles.bulletText}>
                • {item}
              </p>
            ))}
          </div>

          {/* TODAY */}
          <div style={styles.dashboardCard}>
            <SectionTitle
              icon={Sun}
              title="What you should do today"
              subtitle="Practical environmental protection suggestions."
            />

            {advisory.today_actions.map((item, index) => (
              <div key={index} style={styles.adviceRow}>
                <CheckCircle2 size={18} color="#5A9871" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          {/* CONDITION ADVICE */}
          <div style={styles.dashboardCard}>
            <SectionTitle
              icon={Stethoscope}
              title="Condition-specific precautions"
              subtitle="Guidance based on your selected profile."
            />

            {advisory.condition_advice.map((item, index) => (
              <div key={index} style={styles.conditionCard}>
                <div style={styles.conditionIcon}>
                  <HeartPulse size={19} />
                </div>
                <div>
                  <strong style={styles.conditionName}>
                    {item.condition}
                  </strong>
                  <p style={styles.conditionText}>{item.advice}</p>
                </div>
              </div>
            ))}
          </div>

          {/* INDOOR PROTECTION */}
          <div style={styles.dashboardCard}>
            <SectionTitle
              icon={Home}
              title="Indoor protection tips"
              subtitle="Simple ways to improve your indoor environment."
            />

            {[
              "Use an appropriately sized HEPA air purifier if available.",
              "Avoid indoor smoking, incense and unnecessary burning.",
              "Clean dust regularly using methods that minimize airborne dust.",
              "Keep windows closed during high outdoor pollution periods.",
              "Improve ventilation when outdoor air quality is better.",
              "Maintain comfortable indoor humidity."
            ].map((item, index) => (
              <div key={index} style={styles.adviceRow}>
                <Leaf size={17} color="#619278" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          {/* FORECAST */}
          <div style={styles.dashboardCard}>
            <SectionTitle
              icon={Activity}
              title="Environmental outlook"
              subtitle="Available air-quality forecast, not a medical prediction."
            />

            {environment.forecast?.some(day => day.average_aqi != null) ? (
              <div style={styles.forecastGrid}>
                {environment.forecast.map((day, index) => (
                  <div key={day.date} style={styles.forecastCard}>
                    <strong style={styles.forecastDay}>
                      {new Date(`${day.date}T12:00:00`).toLocaleDateString("en-IN", {
                        weekday: "short"
                      })}
                    </strong>
                    <strong style={styles.forecastAQI}>
                      {day.average_aqi ?? "—"}
                    </strong>
                    <span style={styles.forecastCategory}>
                      {day.average_aqi != null
                        ? getAQICategory(day.average_aqi)
                        : "No AQI data"}
                    </span>
                    <span style={styles.forecastTemperature}>
                      {day.temperature_min != null && day.temperature_max != null
                        ? `${day.temperature_min}°–${day.temperature_max}°C`
                        : "Temperature unavailable"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div style={styles.emptyForecast}>
                <Cloud size={25} />
                <p>
                  AQI forecast data is currently unavailable.
                  We will not display invented predictions.
                </p>
              </div>
            )}
          </div>

          {/* CHATBOT */}
          <div style={styles.chatCard}>
            <div style={styles.chatHeader}>
              <div style={styles.chatIcon}>
                <Sparkles size={23} />
              </div>
              <div>
                <h3 style={{ margin: 0 }}>Ask BreatheSafe AI</h3>
                <p style={styles.chatSubtitle}>
                  Ask questions about your environment and selected profile.
                </p>
              </div>
            </div>

            <div style={styles.chatSuggestions}>
              {[
                "Can I go for a morning walk today?",
                "Should I wear a mask today?",
                "How can I improve indoor air quality?",
                "What precautions should I take outside?"
              ].map(item => (
                <button
                  key={item}
                  type="button"
                  style={styles.suggestion}
                  onClick={() => setQuestion(item)}
                >
                  {item}
                </button>
              ))}
            </div>

            <div style={styles.chatMessages}>
              {messages.map((item, index) => (
                <div
                  key={index}
                  style={{
                    ...styles.chatMessage,
                    alignSelf: item.role === "user" ? "flex-end" : "flex-start",
                    background: item.role === "user" ? "#E5F0FA" : "#F0EBFA"
                  }}
                >
                  {item.text}
                </div>
              ))}

              {chatLoading && (
                <div style={styles.typing}>
                  <LoaderCircle size={16} />
                  BreatheSafe AI is thinking...
                </div>
              )}
            </div>

            {chatError && (
              <div style={styles.error}>{chatError}</div>
            )}

            <form onSubmit={askBreatheSafe} style={styles.chatForm}>
              <input
                value={question}
                onChange={e => setQuestion(e.target.value)}
                placeholder="Ask BreatheSafe AI..."
                style={styles.chatInput}
                maxLength={1000}
              />
              <button
                type="submit"
                disabled={chatLoading || !question.trim()}
                style={styles.sendButton}
              >
                <Send size={19} />
              </button>
            </form>
          </div>

          <div style={styles.disclaimer}>
            <ShieldCheck size={18} />
            <p>
              BreatheSafe AI provides general environmental health awareness,
              not medical diagnosis or treatment. It does not prescribe
              medication or replace professional medical advice. Consult a
              qualified healthcare professional about persistent or worsening
              symptoms. Seek emergency care for severe symptoms.
            </p>
          </div>

        </div>
      )}
    </div>
  );
}

function getAQICategory(aqi) {
  if (aqi <= 50) return "Good";
  if (aqi <= 100) return "Moderate";
  if (aqi <= 150) return "USG";
  if (aqi <= 200) return "Unhealthy";
  if (aqi <= 300) return "Very unhealthy";
  return "Hazardous";
}

const styles = {
  page: {
    display: "flex",
    flexDirection: "column",
    gap: 22,
    color: "#344054"
  },

  hero: {
    display: "flex",
    alignItems: "center",
    gap: 17,
    flexWrap: "wrap",
    padding: 25,
    borderRadius: 21,
    background: "linear-gradient(115deg,#DCEFE4,#E7E2F7,#E3EFF9)",
    border: "1px solid #E7E6F0"
  },

  heroIcon: {
    display: "grid",
    placeItems: "center",
    width: 60,
    height: 60,
    borderRadius: 18,
    background: "white",
    color: "#598A70"
  },

  eyebrow: {
    fontSize: 9,
    fontWeight: 800,
    letterSpacing: 1.4,
    color: "#738C80"
  },

  heroTitle: {
    margin: "5px 0",
    fontSize: 27,
    color: "#354D43"
  },

  heroText: {
    margin: 0,
    fontSize: 13,
    color: "#687E73",
    lineHeight: 1.6
  },

  heroBadge: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    background: "rgba(255,255,255,.8)",
    color: "#648D76",
    padding: "9px 13px",
    borderRadius: 20,
    fontSize: 11,
    fontWeight: 650
  },

  formSection: {
    background: "white",
    padding: 24,
    borderRadius: 19,
    border: "1px solid #E9EEEB"
  },

  sectionTitle: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    marginBottom: 20
  },

  sectionIcon: {
    width: 42,
    height: 42,
    minWidth: 42,
    display: "grid",
    placeItems: "center",
    background: "#E8F2EB",
    color: "#5B8D70",
    borderRadius: 13
  },

  sectionHeading: {
    margin: 0,
    fontSize: 17,
    color: "#344D40"
  },

  sectionSubtitle: {
    margin: "5px 0 0",
    color: "#929D97",
    fontSize: 11,
    lineHeight: 1.5
  },

  question: {
    marginTop: 25,
    paddingTop: 19,
    borderTop: "1px solid #F0F2F0"
  },

  questionTitle: {
    margin: "0 0 7px",
    fontSize: 14,
    lineHeight: 1.5,
    color: "#40554A"
  },

  questionHint: {
    margin: "0 0 13px",
    fontSize: 11,
    color: "#9AA49E"
  },

  optionGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))",
    gap: 9
  },

  option: {
    display: "flex",
    alignItems: "center",
    gap: 9,
    padding: "12px 13px",
    background: "#FAFBFA",
    border: "1px solid #E8EEEA",
    borderRadius: 11,
    color: "#66776D",
    fontSize: 12,
    cursor: "pointer",
    lineHeight: 1.45
  },

  optionSelected: {
    background: "#EAF3ED",
    border: "1px solid #9ABBA4",
    color: "#477B5A",
    fontWeight: 650
  },

  textInput: {
    width: "100%",
    marginTop: 12,
    padding: 13,
    border: "1px solid #DCE7DF",
    borderRadius: 11,
    outlineColor: "#82A992",
    fontSize: 13
  },

  generateButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    width: "100%",
    marginTop: 25,
    padding: 16,
    background: "linear-gradient(110deg,#DCEFE4,#E2E8F8)",
    color: "#476B58",
    border: "1px solid #D5E6DA",
    borderRadius: 14,
    fontSize: 14,
    fontWeight: 750,
    cursor: "pointer"
  },

  error: {
    display: "flex",
    alignItems: "center",
    gap: 9,
    marginTop: 15,
    padding: 13,
    borderRadius: 11,
    background: "#FCE8E8",
    color: "#A33D48",
    fontSize: 12
  },

  results: {
    display: "flex",
    flexDirection: "column",
    gap: 17
  },

  infoGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(145px,1fr))",
    gap: 12
  },

  infoCard: {
    display: "flex",
    flexDirection: "column",
    gap: 7,
    padding: 16,
    borderRadius: 15,
    border: "1px solid #E8EEEA",
    background: "#FFFFFF",
    minWidth: 0
  },

  infoIcon: {
    color: "#659177",
    marginBottom: 3
  },

  infoLabel: {
    fontSize: 11,
    color: "#8B9991"
  },

  infoValue: {
    fontSize: 20,
    color: "#3F5B4A",
    overflowWrap: "anywhere"
  },

  infoNote: {
    fontSize: 10,
    color: "#8C9B92"
  },

  dataNote: {
    fontSize: 10,
    color: "#8D9A93",
    lineHeight: 1.6,
    margin: 0
  },

  warning: {
    padding: 12,
    borderRadius: 11,
    background: "#FFF4E5",
    color: "#926B35",
    fontSize: 11
  },

  dashboardCard: {
    background: "white",
    padding: 22,
    border: "1px solid #E9EEEB",
    borderRadius: 17
  },

  riskBox: {
    display: "flex",
    flexDirection: "column",
    gap: 9,
    padding: 19,
    borderRadius: 15
  },

  riskLabel: {
    fontSize: 9,
    fontWeight: 800,
    letterSpacing: 1.1
  },

  riskValue: {
    fontSize: 21,
    lineHeight: 1.35
  },

  emergency: {
    display: "flex",
    gap: 12,
    marginTop: 14,
    padding: 17,
    borderRadius: 13,
    background: "#FCE8EA",
    color: "#A83443",
    fontSize: 13
  },

  subheading: {
    margin: "20px 0 10px",
    color: "#52695B",
    fontSize: 13
  },

  bulletText: {
    color: "#718078",
    fontSize: 12,
    lineHeight: 1.7,
    margin: "7px 0"
  },

  adviceRow: {
    display: "flex",
    alignItems: "flex-start",
    gap: 11,
    padding: "12px 0",
    borderBottom: "1px solid #F0F3F0",
    color: "#68796F",
    fontSize: 12,
    lineHeight: 1.65
  },

  conditionCard: {
    display: "flex",
    alignItems: "flex-start",
    gap: 13,
    padding: 14,
    marginTop: 10,
    borderRadius: 13,
    background: "#F7FAF8"
  },

  conditionIcon: {
    display: "grid",
    placeItems: "center",
    width: 37,
    height: 37,
    minWidth: 37,
    borderRadius: 11,
    background: "#E5F0E9",
    color: "#5B8C70"
  },

  conditionName: {
    fontSize: 13,
    color: "#4B6655",
    textTransform: "capitalize"
  },

  conditionText: {
    margin: "6px 0 0",
    fontSize: 12,
    color: "#7A8880",
    lineHeight: 1.7
  },

  forecastGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(110px,1fr))",
    gap: 10
  },

  forecastCard: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 8,
    padding: 13,
    borderRadius: 13,
    background: "#F4F8F5",
    textAlign: "center"
  },

  forecastDay: {
    fontSize: 12,
    color: "#667A6D"
  },

  forecastAQI: {
    fontSize: 23,
    color: "#4C8060"
  },

  forecastCategory: {
    fontSize: 10,
    color: "#7D8E83"
  },

  forecastTemperature: {
    fontSize: 10,
    color: "#89968E"
  },

  emptyForecast: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    padding: 24,
    color: "#87978D",
    fontSize: 12,
    textAlign: "center",
    background: "#F7FAF8",
    borderRadius: 13
  },

  chatCard: {
    padding: 22,
    background: "linear-gradient(135deg,#EFF6FA,#F1EDFA,#EFF7F1)",
    border: "1px solid #E1E9ED",
    borderRadius: 19
  },

  chatHeader: {
    display: "flex",
    alignItems: "center",
    gap: 12
  },

  chatIcon: {
    display: "grid",
    placeItems: "center",
    width: 44,
    height: 44,
    borderRadius: 13,
    background: "white",
    color: "#7A78AE"
  },

  chatSubtitle: {
    fontSize: 11,
    color: "#89949B",
    margin: "5px 0 0"
  },

  chatSuggestions: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
    margin: "18px 0"
  },

  suggestion: {
    border: "1px solid #DFE4EC",
    background: "rgba(255,255,255,.8)",
    color: "#6F718B",
    padding: "9px 12px",
    borderRadius: 20,
    fontSize: 10,
    cursor: "pointer"
  },

  chatMessages: {
    display: "flex",
    flexDirection: "column",
    gap: 11,
    maxHeight: 350,
    overflowY: "auto",
    padding: 4
  },

  chatMessage: {
    maxWidth: "85%",
    padding: "13px 15px",
    borderRadius: 14,
    color: "#535D68",
    fontSize: 12,
    lineHeight: 1.7,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere"
  },

  typing: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    color: "#7D789F",
    fontSize: 12
  },

  chatForm: {
    display: "flex",
    gap: 9,
    padding: 7,
    marginTop: 17,
    background: "white",
    borderRadius: 13,
    border: "1px solid #E4E5EC"
  },

  chatInput: {
    flex: 1,
    minWidth: 0,
    padding: 11,
    border: "none",
    outline: "none",
    background: "transparent",
    fontSize: 13,
    color: "#344054"
  },

  sendButton: {
    display: "grid",
    placeItems: "center",
    width: 43,
    border: "none",
    borderRadius: 10,
    background: "#DDE8F4",
    color: "#657F9D",
    cursor: "pointer"
  },

  disclaimer: {
    display: "flex",
    alignItems: "flex-start",
    gap: 12,
    padding: 16,
    borderRadius: 13,
    background: "#F0F5F1",
    color: "#728278",
    fontSize: 11,
    lineHeight: 1.7
  }
};
