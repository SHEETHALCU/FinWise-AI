import os
from typing import Optional

from dotenv import load_dotenv

load_dotenv()

#Google Gemini (google-genai) wrapper.
class LLMClient:
    """Thin wrapper around Google Gemini so the provider can be swapped easily."""

    def __init__(self, api_key: Optional[str] = None, model: Optional[str] = None) -> None:
        self.api_key = (
            api_key
            or os.getenv("GEMINI_API_KEY")
            or os.getenv("LLM_API_KEY", "")
        )
        self.model = model or os.getenv("LLM_MODEL", "gemini-2.5-flash")

    def is_configured(self) -> bool:
        return bool(self.api_key and self.api_key != "your_gemini_api_key_here")

    def generate_insight(self, system_prompt: str, user_prompt: str) -> str:
        """Generate grounded natural-language insights from structured metrics."""
        if not self.is_configured():
            return (
                "LLM not configured. Set GEMINI_API_KEY in .env to enable "
                "personalized AI explanations."
            )

        from google import genai
        from google.genai import types

        client = genai.Client(api_key=self.api_key)
        response = client.models.generate_content(
            model=self.model,
            contents=user_prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_prompt,
                temperature=0.3,
            ),
        )
        return response.text or ""
