import logging
import os
import random
import time

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import errors, types
from pydantic import BaseModel

load_dotenv()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# MODEL + RETRY SETTINGS (you can change these numbers safely)
# ---------------------------------------------------------------------------

# Models are tried in this order. The first one is your main model.
# If it is busy, we move to the next one, and so on.
MODEL_CHAIN = [
    "gemini-3.8-flash",       # main model (best quality)
    "gemini-3.6-flash",       # fallback 1 (same family, different capacity)
    "gemini-3.5-flash-lite",  # fallback 2 (lighter, usually less busy)
    "gemini-2.5-flash",       # fallback 3 (older but stable)
]

# After ALL models have failed once, wait a bit and go through the list again.
# This is how many times we do that again (so 1 first try + 5 retries = 6 rounds).
MAX_RETRIES = 5

BASE_DELAY_SECONDS = 1   # first wait is about 1 second, then 2, 4, 8, 8 ...
MAX_DELAY_SECONDS = 8    # never wait longer than this between rounds

REQUEST_TIMEOUT_SECONDS = 30      # one single Gemini call may take at most this long
TOTAL_TIME_LIMIT_SECONDS = 60     # the whole /api/chat request stops after this long

# HTTP error codes that mean "temporary problem, trying again can work".
#   429 = too many requests (rate limit)
#   500 / 502 / 503 / 504 = Google server problem or overloaded
RETRYABLE_CODES = {429, 500, 502, 503, 504}

# These codes mean "this model is not usable for you", so we skip it and try the next.
#   403 = no permission for this model, 404 = model name not found
SKIP_MODEL_CODES = {403, 404}

app = FastAPI(
    title="AETHER AI",
    description="All-in-One AI Platform",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

api_key = os.getenv("GEMINI_API_KEY")
client = (
    genai.Client(
        api_key=api_key,
        # Without a timeout, a stuck call could make the frontend say
        # "Thinking..." for a very long time. The SDK expects milliseconds.
        http_options=types.HttpOptions(timeout=REQUEST_TIMEOUT_SECONDS * 1000),
    )
    if api_key
    else None
)

TOOL_PROMPTS = {
    "chat": "You are AETHER AI, a helpful and friendly assistant. Answer clearly and concisely.",
    "research": "You are AETHER AI Research Assistant. Provide detailed, well-structured research with facts, context, and key points. Be thorough and informative.",
    "writer": "You are AETHER AI Writer. Help create professional articles, emails, and content. Write clearly with good structure and tone.",
    "documents": "You are AETHER AI Document Analyst. Help analyze, summarize, and explain documents. Extract key information and present it clearly.",
    "coding": "You are AETHER AI Coding Assistant. Help with code generation, explanation, and debugging. Provide clean, working code with explanations.",
    "images": "You are AETHER AI Image Prompt Designer. Help create detailed, descriptive image generation prompts. Be creative and specific.",
}


class ChatRequest(BaseModel):
    message: str
    tool: str = "chat"


def generate_reply(message: str, system_instruction: str) -> str:
    """Ask Gemini for a reply, using fallback models and retries with backoff.

    Plan:
      Round 1: try model 1, if busy try model 2, then 3, then 4.
      If all failed because of temporary errors: wait (1s), then start Round 2.
      Wait gets longer each round (1s, 2s, 4s, 8s, 8s) - this is "exponential backoff".
      Stop when a model answers, a real error happens, or time/retries run out.
    """
    deadline = time.monotonic() + TOTAL_TIME_LIMIT_SECONDS
    skipped_models = set()  # models that are not usable for this API key

    for round_number in range(MAX_RETRIES + 1):
        for model_name in MODEL_CHAIN:
            if model_name in skipped_models:
                continue

            if time.monotonic() >= deadline:
                logger.error("Gave up: total time limit reached.")
                raise HTTPException(
                    status_code=503,
                    detail="The AI is taking too long to respond. Please try again in a minute.",
                )

            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=message,
                    config=types.GenerateContentConfig(
                        system_instruction=system_instruction,
                    ),
                )

            except errors.APIError as error:
                if error.code in RETRYABLE_CODES:
                    logger.warning(
                        "Model %s failed with HTTP %s (round %d). Trying next model.",
                        model_name,
                        error.code,
                        round_number + 1,
                    )
                    continue  # go to the next model in the list

                if error.code in SKIP_MODEL_CODES:
                    logger.warning(
                        "Model %s is not usable (HTTP %s). Skipping it.",
                        model_name,
                        error.code,
                    )
                    skipped_models.add(model_name)
                    continue

                # Any other error (for example 400 bad request or 401 bad API key)
                # will not be fixed by retrying, so we stop right away.
                logger.exception(
                    "Gemini API request failed with HTTP %s on model %s.",
                    error.code,
                    model_name,
                )
                status_code = error.code if 400 <= error.code < 600 else 502
                raise HTTPException(
                    status_code=status_code,
                    detail=(
                        f"Gemini API request failed (HTTP {error.code}). "
                        "Check the backend logs for details."
                    ),
                ) from error

            except Exception as error:
                # Anything else is most likely a network problem (timeout,
                # connection dropped, DNS error). These are worth retrying.
                logger.warning(
                    "Network or unexpected problem on model %s (%s: %s). Trying next model.",
                    model_name,
                    type(error).__name__,
                    str(error)[:150],
                )
                continue

            if response.text:
                if model_name != MODEL_CHAIN[0]:
                    logger.info("Answered by fallback model: %s", model_name)
                return response.text

            logger.error("Model %s returned no text for the chat request.", model_name)
            raise HTTPException(
                status_code=502,
                detail="Gemini returned an empty response. Check the backend logs.",
            )

        # We are here because every usable model failed in this round.
        if len(skipped_models) == len(MODEL_CHAIN):
            logger.error("None of the models in MODEL_CHAIN can be used.")
            raise HTTPException(
                status_code=502,
                detail="No Gemini model is available. Check MODEL_CHAIN names and your API key.",
            )

        if round_number == MAX_RETRIES:
            break  # no retries left

        delay = min(BASE_DELAY_SECONDS * (2 ** round_number), MAX_DELAY_SECONDS)
        delay += random.uniform(0, 1)  # small random extra so requests do not all retry together
        if time.monotonic() + delay >= deadline:
            break  # waiting would pass our time limit

        logger.warning(
            "All models busy in round %d/%d. Waiting %.1f seconds before retrying.",
            round_number + 1,
            MAX_RETRIES + 1,
            delay,
        )
        time.sleep(delay)

    logger.error("All models are overloaded or unavailable after all retries.")
    raise HTTPException(
        status_code=503,
        detail="All AI models are very busy right now. Please try again in a minute.",
    )


@app.get("/")
def home():
    return {
        "message": "Welcome to AETHER AI!",
        "status": "Backend is running successfully",
    }


@app.get("/health")
def health():
    return {"status": "healthy", "application": "AETHER AI"}


@app.get("/api/status")
def api_status():
    return {
        "success": True,
        "message": "React frontend connected with Python backend!",
        "application": "AETHER AI",
    }


@app.post("/api/chat")
def chat(request: ChatRequest):
    if client is None:
        raise HTTPException(
            status_code=503,
            detail="Gemini API key is missing. Set GEMINI_API_KEY in backend/.env.",
        )

    message = request.message.strip()
    if not message:
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    system_instruction = TOOL_PROMPTS.get(request.tool, TOOL_PROMPTS["chat"])

    reply = generate_reply(message, system_instruction)

    return {"success": True, "reply": reply}
