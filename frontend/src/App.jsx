
import { useEffect, useRef, useState } from "react";
import {
  Activity, MapPin, Wind, RefreshCw, AlertCircle,
  TrendingUp, BarChart3, Clock, Leaf, Search, ArrowLeft,
  Bot, Send, Sparkles, Trash2, MessageCircle, HeartPulse
} from "lucide-react";

import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  Tooltip, CartesianGrid, PieChart, Pie, Cell
} from "recharts";

import MapView from "./MapView";
import CleanRoute from "./CleanRoute";
import BreatheSafe from "./BreatheSafe";
import "./App.css";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const COLORS = [
  "#A8CDB8", "#B9B3E6", "#F1C9A9",
  "#A9CBE5", "#E8B6C7", "#D8C59C"
];

const SUGGESTIONS = [
  "Which location has the highest AQI?",
  "Explain PM2.5 in simple words",
  "Compare Bengaluru locations",
  "What precautions should I take?"
];

function getCategory(aqi) {
  if (aqi == null) return "Unavailable";
  if (aqi <= 50) return "Good";
  if (aqi <= 100) return "Moderate";
  if (aqi <= 150) return "Unhealthy for Sensitive Groups";
  if (aqi <= 200) return "Unhealthy";
  if (aqi <= 300) return "Very Unhealthy";
  return "Hazardous";
}

function App() {
  const [summary, setSummary] = useState(null);
  const [locations, setLocations] = useState([]);
  const [pollutants, setPollutants] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("Overview");
  const [search, setSearch] = useState("");

  // AirWatch AI state
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState([
    {
      role: "assistant",
      text: "Hey there! 🌿 I'm AirWatch AI, your Bengaluru air-quality companion. Ask me about AQI, pollutants, location comparisons or ways to protect yourself."
    }
  ]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  const messagesEndRef = useRef(null);

  async function loadDashboard() {
    setLoading(true);
    setError("");

    try {
      const [s, l, p] = await Promise.all([
        fetch(`${API}/api/summary`),
        fetch(`${API}/api/locations`),
        fetch(`${API}/api/pollutants`)
      ]);

      if (!s.ok || !l.ok || !p.ok) {
        throw new Error("API request failed.");
      }

      const [summaryData, locationData, pollutantData] =
        await Promise.all([s.json(), l.json(), p.json()]);

      setSummary(summaryData);
      setLocations(locationData);
      setPollutants(pollutantData);
    } catch (err) {
      setError(err.message + " Check that your backend is running.");
    } finally {
      setLoading(false);
    }
  }

  // Send a question to Gemini through the FastAPI backend
  async function sendChatMessage(message = chatInput) {
    const question = message.trim();

    if (!question || chatLoading) return;

    setChatMessages((previous) => [
      ...previous,
      { role: "user", text: question }
    ]);

    setChatInput("");
    setChatError("");
    setChatLoading(true);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 90000);

      let response;

      try {
        response = await fetch(`${API}/api/chat`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ message: question }),
          signal: controller.signal
        });
      } finally {
        clearTimeout(timeoutId);
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "AirWatch AI could not respond."
        );
      }

      setChatMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          text: data.reply || "Please try asking your question again."
        }
      ]);

    } catch (err) {
      setChatError(
        err.name === "AbortError"
          ? "The response took too long. Please try again."
          : err.message
      );
    } finally {
      setChatLoading(false);
    }
  }

  function clearChat() {
    setChatMessages([
      {
        role: "assistant",
        text: "Fresh start! 🌸 What would you like to know about Bengaluru's air quality?"
      }
    ]);
    setChatError("");
    setChatInput("");
  }

  useEffect(() => {
    loadDashboard();

    const timer = setInterval(loadDashboard, 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end"
    });
  }, [chatMessages, chatLoading]);

  const average = summary?.average_aqi;
  const category = getCategory(average);

  const pollutantData = pollutants
    ? Object.entries(pollutants).map(([name, value]) => ({
        name,
        value: Number(value) || 0
      }))
    : [];

  const categoryData = Object.entries(
    locations.reduce((acc, item) => {
      acc[item.category] = (acc[item.category] || 0) + 1;
      return acc;
    }, {})
  ).map(([name, value]) => ({ name, value }));

  const filteredLocations = locations.filter((item) =>
    item.location_name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="app">

      {/* SIDEBAR */}
      <aside className="sidebar">

        <div className="brand">
          <div className="brand-icon">
            <Wind size={25} />
          </div>
          <div>
            <h2>AirWatch</h2>
            <span>BENGALURU</span>
          </div>
        </div>

        <p className="nav-label">WORKSPACE</p>

        {[
          { name: "Overview", icon: <Activity size={18} /> },
          { name: "Locations", icon: <MapPin size={18} /> },
          { name: "Pollutants", icon: <BarChart3 size={18} /> },
          { name: "Analytics", icon: <TrendingUp size={18} /> },
          { name: "AirWatch AI", icon: <Bot size={18} /> },
          { name: "BreatheSafe AI", icon: <HeartPulse size={18} /> },
          { name: "Clean Route AI", icon: <Leaf size={18} /> }
        ].map((item) => (
          <button
            key={item.name}
            className={`nav-item ${activeTab === item.name ? "active" : ""}`}
            onClick={() => setActiveTab(item.name)}
          >
            {item.icon}
            {item.name}
          </button>
        ))}

        <div className="sidebar-note">
          <Leaf size={22} />
          <strong>Cleaner air starts with awareness.</strong>
          <span>Understand your city's air quality.</span>
        </div>

      </aside>

      {/* MAIN CONTENT */}
      <main className="main">

        <header className="topbar">
          <div>
            <p className="eyebrow">
              AIR QUALITY INTELLIGENCE PLATFORM
            </p>

            <h1>
              {activeTab === "AirWatch AI"
                ? "Meet your air-quality assistant"
                : activeTab === "BreatheSafe AI"
                ? "Your personalized health advisory"
                : activeTab === "Clean Route AI"
                ? "Find your cleanest route"
                : "Bengaluru Air Quality"}
            </h1>

            <p className="subtitle">
              {activeTab === "AirWatch AI"
                ? "Curious about the air you breathe? Let's explore."
                : activeTab === "BreatheSafe AI"
                ? "Understand how air quality may affect your wellbeing."
                : activeTab === "Clean Route AI"
                ? "Compare travel time and estimated air-quality exposure."
                : "Monitor pollution. Understand patterns. Breathe smarter."}
            </p>
          </div>

          {activeTab !== "AirWatch AI" && activeTab !== "BreatheSafe AI" && activeTab !== "Clean Route AI" && (
            <button className="refresh" onClick={loadDashboard}>
              <RefreshCw size={16} /> Refresh data
            </button>
          )}
        </header>

        {error && (
          <div className="error">
            <AlertCircle /> {error}
          </div>
        )}

        {/* AIRWATCH AI PAGE */}
        {activeTab === "AirWatch AI" ? (

          <section style={{
            background: "linear-gradient(135deg, #FFF7FC 0%, #F2F2FF 48%, #EDFAF4 100%)",
            borderRadius: 28,
            padding: 26,
            minHeight: 650,
            border: "1px solid #EAE1F2",
            boxShadow: "0 14px 40px rgba(140, 120, 170, 0.12)"
          }}>

            {/* COLOURFUL HEADER */}
            <div style={{
              background: "linear-gradient(115deg, #D6F1E2, #E7DDF8, #FCE2EC)",
              padding: "25px 27px",
              borderRadius: 22,
              display: "flex",
              alignItems: "center",
              gap: 17,
              flexWrap: "wrap",
              boxShadow: "0 7px 20px rgba(170, 150, 190, 0.10)"
            }}>

              <div style={{
                background: "rgba(255,255,255,0.85)",
                borderRadius: 18,
                padding: 15,
                color: "#668D79"
              }}>
                <Bot size={34} />
              </div>

              <div>
                <h2 style={{
                  margin: 0,
                  color: "#344054",
                  fontSize: 25
                }}>
                  AirWatch AI
                </h2>

                <p style={{
                  margin: "7px 0 0",
                  color: "#64746E",
                  fontSize: 14
                }}>
                  Your friendly Bengaluru air-quality companion
                </p>
              </div>

              <div style={{
                marginLeft: "auto",
                background: "rgba(255,255,255,0.85)",
                padding: "9px 15px",
                borderRadius: 25,
                color: "#547B65",
                fontSize: 12,
                fontWeight: 600
              }}>
                <span style={{ color: "#55A978" }}>● </span>
                GEMINI AI
              </div>

            </div>

            {/* WELCOME SECTION */}
            <div style={{
              padding: "25px 5px 16px",
              color: "#344054"
            }}>
              <div style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                background: "#FFF0D9",
                color: "#8B7046",
                padding: "7px 13px",
                borderRadius: 20,
                fontSize: 12,
                marginBottom: 12
              }}>
                <Sparkles size={14} />
                YOUR PERSONAL AIR QUALITY GUIDE
              </div>

              <h2 style={{
                fontSize: 24,
                margin: "0 0 8px"
              }}>
                A little curious about the air today? 🌷
              </h2>

              <p style={{
                color: "#7B8190",
                fontSize: 14,
                lineHeight: 1.7,
                margin: 0
              }}>
                Ask me anything about Bengaluru's AQI, pollution,
                the 40 monitored locations and simple ways to
                stay informed.
              </p>
            </div>

            {/* SUGGESTED QUESTIONS */}
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
              gap: 11,
              margin: "8px 0 22px"
            }}>
              {SUGGESTIONS.map((question, index) => {
                const backgrounds = [
                  "#FFF0D8", "#EAE4FA", "#DFF0FA", "#FBE5EC"
                ];

                return (
                  <button
                    key={question}
                    onClick={() => sendChatMessage(question)}
                    disabled={chatLoading}
                    style={{
                      background: backgrounds[index],
                      border: "1px solid rgba(150,140,170,0.13)",
                      borderRadius: 16,
                      padding: "14px 15px",
                      color: "#53566B",
                      cursor: chatLoading ? "not-allowed" : "pointer",
                      fontSize: 13,
                      textAlign: "left",
                      lineHeight: 1.5,
                      transition: "transform 0.2s ease",
                      opacity: chatLoading ? 0.6 : 1
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = "translateY(-3px)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = "translateY(0)";
                    }}
                  >
                    <Sparkles
                      size={14}
                      style={{
                        verticalAlign: "middle",
                        marginRight: 7
                      }}
                    />
                    {question}
                  </button>
                );
              })}
            </div>

            {/* CHAT PANEL */}
            <div style={{
              background: "rgba(255,255,255,0.86)",
              border: "1px solid #EAE2F2",
              borderRadius: 22,
              padding: 20,
              boxShadow: "0 8px 25px rgba(150,130,180,0.07)"
            }}>

              <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 17,
                gap: 10
              }}>
                <div style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 9,
                  color: "#53566B",
                  fontWeight: 650
                }}>
                  <MessageCircle size={18} />
                  Your conversation
                </div>

                <button
                  onClick={clearChat}
                  disabled={chatLoading}
                  style={{
                    border: "none",
                    background: "#F8E8EF",
                    color: "#946A7D",
                    padding: "8px 12px",
                    borderRadius: 12,
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    cursor: "pointer",
                    fontSize: 12
                  }}
                >
                  <Trash2 size={14} />
                  Clear chat
                </button>
              </div>

              {/* MESSAGES */}
              <div style={{
                minHeight: 290,
                maxHeight: 430,
                overflowY: "auto",
                padding: "5px 3px"
              }}>

                {chatMessages.map((message, index) => (
                  <div
                    key={index}
                    style={{
                      display: "flex",
                      justifyContent:
                        message.role === "user"
                          ? "flex-end"
                          : "flex-start",
                      marginBottom: 17
                    }}
                  >

                    <div style={{
                      maxWidth: "82%",
                      padding: "15px 18px",
                      borderRadius: message.role === "user"
                        ? "19px 19px 5px 19px"
                        : "19px 19px 19px 5px",
                      background: message.role === "user"
                        ? "linear-gradient(135deg, #FFE2D7, #F8DDEB)"
                        : "linear-gradient(135deg, #EAE2FA, #DFEBFA)",
                      color: "#3E4557",
                      lineHeight: 1.7,
                      fontSize: 14,
                      whiteSpace: "pre-wrap",
                      overflowWrap: "anywhere",
                      boxShadow: "0 4px 12px rgba(140,120,170,0.07)"
                    }}>

                      {message.role === "assistant" && (
                        <strong style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 7,
                          marginBottom: 8,
                          color: "#756B9B"
                        }}>
                          <Bot size={16} />
                          AirWatch AI
                        </strong>
                      )}

                      {message.text}

                    </div>
                  </div>
                ))}

                {/* TYPING INDICATOR */}
                {chatLoading && (
                  <div style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 10,
                    background: "linear-gradient(135deg, #EAE2FA, #DFEBFA)",
                    padding: "14px 17px",
                    borderRadius: 17,
                    color: "#716A96",
                    fontSize: 13
                  }}>
                    <Sparkles size={15} />
                    AirWatch AI is thinking...
                    <span className="airwatch-dots">
                      • • •
                    </span>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* ERROR */}
              {chatError && (
                <div style={{
                  background: "#FCE8E8",
                  color: "#A33D48",
                  padding: 13,
                  borderRadius: 13,
                  marginTop: 12,
                  fontSize: 13
                }}>
                  <AlertCircle
                    size={15}
                    style={{
                      verticalAlign: "middle",
                      marginRight: 6
                    }}
                  />
                  {chatError}
                </div>
              )}

              {/* INPUT */}
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  sendChatMessage();
                }}
                style={{
                  display: "flex",
                  gap: 11,
                  marginTop: 19,
                  padding: 7,
                  background: "#F6F2FC",
                  borderRadius: 17,
                  border: "1px solid #E7DFF1"
                }}
              >

                <input
                  value={chatInput}
                  onChange={(event) => setChatInput(event.target.value)}
                  placeholder="Type your question here..."
                  disabled={chatLoading}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    padding: "12px 13px",
                    borderRadius: 12,
                    border: "none",
                    outline: "none",
                    fontSize: 14,
                    background: "transparent",
                    color: "#344054"
                  }}
                />

                <button
                  type="submit"
                  disabled={chatLoading || !chatInput.trim()}
                  style={{
                    background: "linear-gradient(135deg, #CFE5F8, #DED4F6)",
                    color: "#535875",
                    border: "none",
                    borderRadius: 13,
                    padding: "0 20px",
                    cursor: "pointer",
                    opacity: chatLoading || !chatInput.trim() ? 0.5 : 1
                  }}
                >
                  <Send size={19} />
                </button>

              </form>

              <p style={{
                fontSize: 11,
                color: "#9993A8",
                textAlign: "center",
                margin: "15px 0 0"
              }}>
                Made with care for cleaner-air awareness 🌱
                Responses are informational, not medical advice.
              </p>

            </div>
          </section>

        ) : activeTab === "BreatheSafe AI" ? (

          <BreatheSafe />

        ) : activeTab === "Clean Route AI" ? (

          <CleanRoute />

        ) : loading && !summary ? (

          <div className="loading">
            Loading Bengaluru air-quality data...
          </div>

        ) : summary ? (

          <>

            {activeTab !== "Overview" && (
              <button
                className="refresh"
                onClick={() => setActiveTab("Overview")}
                style={{ marginBottom: 18 }}
              >
                <ArrowLeft size={16} /> Back to Overview
              </button>
            )}

            {/* OVERVIEW */}
            {activeTab === "Overview" && (
              <>
                <div className="section-heading">
                  <div>
                    <h2>City overview</h2>
                    <p>Latest available readings from your dataset</p>
                  </div>
                  <span className="live-label">
                    <span /> API CONNECTED
                  </span>
                </div>

                <section className="metrics">
                  <div className="metric-card green">
                    <div className="metric-top">
                      <span>Average US AQI</span><Activity />
                    </div>
                    <strong className="metric-number">{average ?? "—"}</strong>
                    <span className="metric-caption">{category}</span>
                  </div>

                  <div className="metric-card lavender">
                    <div className="metric-top">
                      <span>Monitoring locations</span><MapPin />
                    </div>
                    <strong className="metric-number">{summary.location_count}</strong>
                    <span className="metric-caption">Locations in dataset</span>
                  </div>

                  <div className="metric-card peach">
                    <div className="metric-top">
                      <span>Highest AQI</span><TrendingUp />
                    </div>
                    <strong className="metric-number">
                      {summary.highest_aqi?.aqi ?? "—"}
                    </strong>
                    <span className="metric-caption">
                      {summary.highest_aqi?.location_name}
                    </span>
                  </div>

                  <div className="metric-card blue">
                    <div className="metric-top">
                      <span>Lowest AQI</span><Leaf />
                    </div>
                    <strong className="metric-number">
                      {summary.lowest_aqi?.aqi ?? "—"}
                    </strong>
                    <span className="metric-caption">
                      {summary.lowest_aqi?.location_name}
                    </span>
                  </div>
                </section>

                <section className="content-grid">
                  <div className="panel">
                    <div className="panel-heading">
                      <div>
                        <h3>Pollutant levels</h3>
                        <p>Average measurements across locations</p>
                      </div>
                      <Wind />
                    </div>

                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart data={pollutantData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="name" />
                        <YAxis />
                        <Tooltip />
                        <Bar dataKey="value" radius={[7, 7, 0, 0]}>
                          {pollutantData.map((item, index) => (
                            <Cell
                              key={item.name}
                              fill={COLORS[index % COLORS.length]}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="panel">
                    <div className="panel-heading">
                      <div>
                        <h3>AQI category distribution</h3>
                        <p>Current location readings</p>
                      </div>
                      <Activity />
                    </div>

                    <ResponsiveContainer width="100%" height={250}>
                      <PieChart>
                        <Pie
                          data={categoryData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={55}
                          outerRadius={85}
                          paddingAngle={3}
                        >
                          {categoryData.map((item, index) => (
                            <Cell
                              key={item.name}
                              fill={COLORS[index % COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>

                    <p className="chart-note">
                      {locations.length} location readings
                    </p>
                  </div>
                </section>

                <section className="panel location-panel">
                  <div className="panel-heading">
                    <div>
                      <h3>Location-wise AQI rankings</h3>
                      <p>Ranked from highest to lowest US AQI</p>
                    </div>
                    <span className="count-pill">
                      {locations.length} locations
                    </span>
                  </div>

                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Rank</th>
                          <th>Location</th>
                          <th>US AQI</th>
                          <th>Category</th>
                          <th>PM2.5</th>
                          <th>PM10</th>
                        </tr>
                      </thead>

                      <tbody>
                        {locations.map((item, index) => (
                          <tr key={item.location_id}>
                            <td>#{index + 1}</td>
                            <td className="location-name">
                              {item.location_name}
                            </td>
                            <td><strong>{item.aqi ?? "—"}</strong></td>
                            <td>
                              <span className="category-pill">
                                {item.category}
                              </span>
                            </td>
                            <td>{item.pm2_5 ?? "—"}</td>
                            <td>{item.pm10 ?? "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}

            {/* LOCATIONS */}
            {activeTab === "Locations" && (
              <>
                <div className="section-heading">
                  <div>
                    <h2>Explore Bengaluru locations</h2>
                    <p>
                      Search locations and select map markers for AQI details.
                    </p>
                  </div>
                  <span className="count-pill">
                    {locations.length} locations
                  </span>
                </div>

                <MapView locations={locations} />

                <section className="panel location-panel">
                  <div className="panel-heading">
                    <div>
                      <h3>Search locations</h3>
                      <p>Find AQI readings by area name</p>
                    </div>
                    <Search />
                  </div>

                  <input
                    type="text"
                    placeholder="Search Bengaluru locations..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    style={{
                      width: "100%",
                      padding: 12,
                      border: "1px solid #ddd",
                      borderRadius: 10,
                      marginBottom: 16
                    }}
                  />

                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Location</th>
                          <th>US AQI</th>
                          <th>Category</th>
                          <th>PM2.5</th>
                          <th>PM10</th>
                        </tr>
                      </thead>

                      <tbody>
                        {filteredLocations.map((item) => (
                          <tr key={item.location_id}>
                            <td className="location-name">
                              {item.location_name}
                            </td>
                            <td><strong>{item.aqi ?? "—"}</strong></td>
                            <td>{item.category}</td>
                            <td>{item.pm2_5 ?? "—"}</td>
                            <td>{item.pm10 ?? "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {filteredLocations.length === 0 && (
                      <p className="empty">No matching locations found.</p>
                    )}
                  </div>
                </section>
              </>
            )}

            {/* POLLUTANTS */}
            {activeTab === "Pollutants" && (
              <>
                <div className="section-heading">
                  <div>
                    <h2>Pollutant analysis</h2>
                    <p>
                      Average pollutant measurements across Bengaluru locations
                    </p>
                  </div>
                </div>

                <section className="panel">
                  <div className="panel-heading">
                    <h3>Major pollutant levels</h3>
                    <Wind />
                  </div>

                  <ResponsiveContainer width="100%" height={350}>
                    <BarChart data={pollutantData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                        {pollutantData.map((item, index) => (
                          <Cell
                            key={item.name}
                            fill={COLORS[index % COLORS.length]}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </section>
              </>
            )}

            {/* ANALYTICS */}
            {activeTab === "Analytics" && (
              <>
                <div className="section-heading">
                  <div>
                    <h2>Air quality analytics</h2>
                    <p>
                      Compare pollution levels across monitored locations
                    </p>
                  </div>
                </div>

                <section className="metrics">
                  <div className="metric-card green">
                    <div className="metric-top">
                      <span>Average AQI</span><Activity />
                    </div>
                    <strong className="metric-number">
                      {average ?? "—"}
                    </strong>
                    <span className="metric-caption">{category}</span>
                  </div>

                  <div className="metric-card lavender">
                    <div className="metric-top">
                      <span>Locations analysed</span><MapPin />
                    </div>
                    <strong className="metric-number">
                      {locations.length}
                    </strong>
                    <span className="metric-caption">Bengaluru areas</span>
                  </div>
                </section>

                <section className="panel">
                  <h3>AQI category distribution</h3>

                  <ResponsiveContainer width="100%" height={320}>
                    <PieChart>
                      <Pie
                        data={categoryData}
                        dataKey="value"
                        nameKey="name"
                        outerRadius={110}
                        label
                      >
                        {categoryData.map((item, index) => (
                          <Cell
                            key={item.name}
                            fill={COLORS[index % COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </section>

                <section className="panel">
                  <h3>Highest AQI locations</h3>

                  {locations.slice(0, 10).map((item, index) => (
                    <p
                      key={item.location_id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        padding: 10,
                        borderBottom: "1px solid #eee"
                      }}
                    >
                      <span>
                        #{index + 1} {item.location_name}
                      </span>
                      <strong>{item.aqi ?? "—"}</strong>
                    </p>
                  ))}
                </section>
              </>
            )}

            {/* FOOTER */}
            <footer className="footer">
              <span>
                <Clock size={14} />
                Observation: {summary.observation_time || "Unavailable"}
              </span>
              <span>
                Source: {summary.data_source || "Not specified"}
              </span>
              <span>
                Model-estimated data, not direct sensor readings.
              </span>
            </footer>

          </>

        ) : null}

      </main>
    </div>
  );
}

export default App;
