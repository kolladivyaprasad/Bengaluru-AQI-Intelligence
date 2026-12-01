
import csv
import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from google import genai
from google.genai import types

# --------------------------------------------------
# 1. CONFIGURATION
# --------------------------------------------------

PROJECT_ROOT = Path(__file__).resolve().parent.parent

load_dotenv(PROJECT_ROOT / ".env")

API_KEY = os.getenv("GEMINI_API_KEY")

MODEL_NAME = "gemini-3.5-flash-lite"

router = APIRouter()

# Reuse the Gemini client instead of creating one
# for every message.
client = genai.Client(api_key=API_KEY) if API_KEY else None


# --------------------------------------------------
# 2. CHAT REQUEST
# --------------------------------------------------

class ChatRequest(BaseModel):
    message: str


# --------------------------------------------------
# 3. LOAD AQI DATASET
# --------------------------------------------------

def load_aqi_context():

    csv_path = (
        PROJECT_ROOT
        / "data"
        / "live"
        / "live_aqi_readings.csv"
    )

    if not csv_path.exists():
        raise HTTPException(
            status_code=500,
            detail="AQI dataset not found."
        )

    try:
        with csv_path.open(
            "r",
            encoding="utf-8-sig",
            newline=""
        ) as file:
            rows = list(csv.DictReader(file))

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Could not read the AQI dataset."
        )

    if not rows:
        raise HTTPException(
            status_code=500,
            detail="AQI dataset is empty."
        )

    context_lines = []

    for row in rows:

        context_lines.append(
            f"{row.get('location_name', 'Unknown')} | "
            f"AQI: {row.get('us_aqi', 'N/A')} | "
            f"PM2.5: {row.get('pm2_5', 'N/A')} | "
            f"PM10: {row.get('pm10', 'N/A')} | "
            f"NO2: {row.get('nitrogen_dioxide', 'N/A')} | "
            f"O3: {row.get('ozone', 'N/A')} | "
            f"CO: {row.get('carbon_monoxide', 'N/A')} | "
            f"SO2: {row.get('sulphur_dioxide', 'N/A')} | "
            f"Time: {row.get('observation_time', 'N/A')}"
        )

    return "\n".join(context_lines)


# --------------------------------------------------
# 4. AIRWATCH AI CHAT ENDPOINT
# --------------------------------------------------

@router.post("/api/chat")
def chat_with_airwatch(request: ChatRequest):

    if not API_KEY or client is None:
        raise HTTPException(
            status_code=500,
            detail="Gemini API key is missing. Check your .env file."
        )

    question = request.message.strip()

    if not question:
        raise HTTPException(
            status_code=400,
            detail="Please enter a message."
        )

    if len(question) > 2000:
        raise HTTPException(
            status_code=400,
            detail="Please keep your question under 2000 characters."
        )

    try:

        # Load the latest dataset
        dataset_context = load_aqi_context()

        prompt = f"""
You are AirWatch AI, a friendly Bengaluru air-quality assistant.

Answer the user's question using the dataset below.

YOUR TASKS:
- Explain AQI in simple language.
- Identify the highest and lowest AQI locations.
- Compare Bengaluru locations.
- Explain PM2.5, PM10, NO2, O3, CO and SO2.
- Explain AQI categories.
- Give general air-quality precautions.

IMPORTANT RULES:
1. Use dataset values for Bengaluru readings.
2. Never invent AQI or pollutant values.
3. Compare numeric AQI values when ranking locations.
4. Mention location names and actual values.
5. Readings are model-based estimates, not direct sensor readings.
6. If data is missing, say so.
7. General educational explanations can use your knowledge.
8. Do not provide medical diagnoses.
9. Use simple, friendly language.
10. Keep answers concise, preferably under 80 words.

BENGALURU AQI DATA:
{dataset_context}

USER QUESTION:
{question}

Give a direct and helpful answer.
"""

        # Generate a concise response
        response = client.models.generate_content(
            model=MODEL_NAME,
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=0.3,
                max_output_tokens=220
            )
        )

        answer = response.text

        if not answer:
            raise HTTPException(
                status_code=502,
                detail="Gemini returned an empty response."
            )

        return {
            "reply": answer
        }

    except HTTPException:
        raise

    except Exception as error:

        print("AirWatch AI error:", repr(error))

        raise HTTPException(
            status_code=502,
            detail=(
                "AirWatch AI could not respond right now. "
                "Please try again."
            )
        )
