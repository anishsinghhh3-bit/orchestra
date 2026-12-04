from __future__ import annotations

import json
import os
from dataclasses import dataclass
from typing import Any

import httpx

from models.schemas import AIProviderName, ProviderCredentials


@dataclass
class ModelAssignment:
    provider: AIProviderName
    model_name: str
    rationale: str


@dataclass
class LLMResult:
    content: str
    provider: AIProviderName
    model_name: str
    tokens_used: int
    cost_cents: float
    used_live_api: bool


class MultiModelRouter:
    """
    Unified multi-provider interface for ORCHESTRA.
    Routes tasks across OpenRouter, Google Gemini, Groq, and APInex using
    verified active models and automatic cross-provider failover before ever
    falling back to deterministic studio synthesis.
    """

    TASK_ROUTING_TABLE: dict[str, dict[str, Any]] = {
        "research_reasoning": {
            "openrouter": "google/gemini-4-neon",
            "gemini": "gemini-2.5-flash",
            "groq": "openai/gpt-oss-120b",
            "apinex": "gpt-4o-mini",
            "studio_local": "orchestra-research-synthesizer",
            "cost_per_1k_cents": 0.35,
        },
        "planning_architecture": {
            "openrouter": "google/gemini-4-neon",
            "gemini": "gemini-2.5-flash",
            "groq": "openai/gpt-oss-120b",
            "apinex": "gpt-4o-mini",
            "studio_local": "orchestra-product-architect",
            "cost_per_1k_cents": 0.40,
        },
        "design_critique": {
            "openrouter": "google/gemini-4-neon",
            "gemini": "gemini-2.5-flash",
            "groq": "openai/gpt-oss-120b",
            "apinex": "gpt-4o-mini",
            "studio_local": "orchestra-design-constitution-engine",
            "cost_per_1k_cents": 0.30,
        },
        "classification_fast": {
            "openrouter": "deepseek/deepseek-v4.1-flash-1017",
            "gemini": "gemini-2.5-flash",
            "groq": "openai/gpt-oss-20b",
            "apinex": "gpt-4o-mini",
            "studio_local": "orchestra-fast-classifier",
            "cost_per_1k_cents": 0.05,
        },
        "engineering_code": {
            "openrouter": "google/gemini-4-neon",
            "gemini": "gemini-2.5-flash",
            "groq": "openai/gpt-oss-120b",
            "apinex": "gpt-4o-mini",
            "studio_local": "orchestra-fullstack-engineer",
            "cost_per_1k_cents": 0.45,
        },
        "workflow_blueprint": {
            "openrouter": "openai/gpt-oss-120b",
            "gemini": "gemini-3.1-flash-lite",
            "groq": "openai/gpt-oss-120b",
            "apinex": "gpt-4o-mini",
            "studio_local": "orchestra-workflow-compiler",
            "cost_per_1k_cents": 0.45,
        },
        "qa_audit": {
            "openrouter": "deepseek/deepseek-v4.1-flash-1017",
            "gemini": "gemini-2.5-flash",
            "groq": "openai/gpt-oss-20b",
            "apinex": "gpt-4o-mini",
            "studio_local": "orchestra-qa-inspector",
            "cost_per_1k_cents": 0.08,
        },
    }

    def _get_available_keys(self, credentials: ProviderCredentials | None) -> dict[AIProviderName, str | None]:
        creds = credentials or ProviderCredentials()
        return {
            AIProviderName.OPENROUTER: creds.openrouter_api_key or os.getenv("OPENROUTER_API_KEY"),
            AIProviderName.GEMINI: creds.gemini_api_key or os.getenv("GEMINI_API_KEY"),
            AIProviderName.GROQ: creds.groq_api_key or os.getenv("GROQ_API_KEY"),
            AIProviderName.APINEX: creds.apinex_api_key or os.getenv("APINEX_API_KEY"),
        }

    def _ordered_candidates(
        self,
        task_profile: str,
        credentials: ProviderCredentials | None = None,
    ) -> list[ModelAssignment]:
        creds = credentials or ProviderCredentials()
        available = self._get_available_keys(creds)
        profile = self.TASK_ROUTING_TABLE.get(task_profile, self.TASK_ROUTING_TABLE["research_reasoning"])

        if task_profile in ("classification_fast", "qa_audit"):
            priority = [AIProviderName.GROQ, AIProviderName.OPENROUTER, AIProviderName.GEMINI, AIProviderName.APINEX]
        elif task_profile == "design_critique":
            priority = [AIProviderName.GEMINI, AIProviderName.OPENROUTER, AIProviderName.GROQ, AIProviderName.APINEX]
        else:
            priority = [AIProviderName.OPENROUTER, AIProviderName.GROQ, AIProviderName.GEMINI, AIProviderName.APINEX]

        if creds.preferred_provider and available.get(creds.preferred_provider):
            priority = [creds.preferred_provider] + [p for p in priority if p != creds.preferred_provider]

        candidates: list[ModelAssignment] = []
        for provider in priority:
            if available.get(provider):
                candidates.append(
                    ModelAssignment(
                        provider=provider,
                        model_name=profile[provider.value],
                        rationale=f"Selected {provider.value} ({profile[provider.value]}) for {task_profile}.",
                    )
                )
        return candidates

    def select_model(
        self,
        task_profile: str,
        credentials: ProviderCredentials | None = None,
    ) -> ModelAssignment:
        candidates = self._ordered_candidates(task_profile, credentials)
        if candidates:
            return candidates[0]
        profile = self.TASK_ROUTING_TABLE.get(task_profile, self.TASK_ROUTING_TABLE["research_reasoning"])
        return ModelAssignment(
            provider=AIProviderName.STUDIO_LOCAL,
            model_name=profile["studio_local"],
            rationale="Studio Local Engine active.",
        )

    async def complete_json(
        self,
        *,
        task_profile: str,
        system_prompt: str,
        user_prompt: str,
        credentials: ProviderCredentials | None = None,
        max_tokens: int = 2200,
        provider_only: bool = False,
    ) -> LLMResult | None:
        """
        Attempts structured JSON generation across configured providers in priority
        order with automatic failover. Returns None only if all live providers fail
        or none are configured.
        """
        candidates = self._ordered_candidates(task_profile, credentials)
        if provider_only and credentials:
            candidates = [item for item in candidates if item.provider == credentials.preferred_provider]
        if not candidates:
            return None

        creds = credentials or ProviderCredentials()
        available = self._get_available_keys(creds)
        cost_rate = self.TASK_ROUTING_TABLE.get(task_profile, {}).get("cost_per_1k_cents", 0.30)

        timeout = 55.0 if task_profile == "workflow_blueprint" else 22.0
        async with httpx.AsyncClient(timeout=timeout) as client:
            for assignment in candidates:
                key = available.get(assignment.provider)
                if not key:
                    continue
                try:
                    if assignment.provider == AIProviderName.OPENROUTER:
                        resp = await client.post(
                            "https://openrouter.ai/api/v1/chat/completions",
                            headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
                            json={
                                "model": assignment.model_name,
                                "messages": [
                                    {"role": "system", "content": system_prompt + " Respond ONLY with valid JSON."},
                                    {"role": "user", "content": user_prompt},
                                ],
                                "max_tokens": max_tokens,
                                "temperature": 0.25,
                            },
                        )
                        resp.raise_for_status()
                        data = resp.json()
                        text = data["choices"][0]["message"]["content"]
                        if not safe_parse_json(text):
                            continue
                        tokens = int(data.get("usage", {}).get("total_tokens", 1200))
                        return LLMResult(
                            content=text,
                            provider=assignment.provider,
                            model_name=assignment.model_name,
                            tokens_used=tokens,
                            cost_cents=round((tokens / 1000.0) * cost_rate, 3),
                            used_live_api=True,
                        )

                    if assignment.provider == AIProviderName.GROQ:
                        resp = await client.post(
                            "https://api.groq.com/openai/v1/chat/completions",
                            headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
                            json={
                                "model": assignment.model_name,
                                "messages": [
                                    {"role": "system", "content": system_prompt + " Respond ONLY with valid JSON."},
                                    {"role": "user", "content": user_prompt},
                                ],
                                "max_completion_tokens": max_tokens,
                                "response_format": {"type": "json_object"},
                                **({"reasoning_effort": "low"} if assignment.model_name.startswith("openai/gpt-oss-") else {}),
                                "temperature": 0.25,
                            },
                        )
                        resp.raise_for_status()
                        data = resp.json()
                        text = data["choices"][0]["message"]["content"]
                        if not safe_parse_json(text):
                            continue
                        tokens = int(data.get("usage", {}).get("total_tokens", 1100))
                        return LLMResult(
                            content=text,
                            provider=assignment.provider,
                            model_name=assignment.model_name,
                            tokens_used=tokens,
                            cost_cents=round((tokens / 1000.0) * cost_rate, 3),
                            used_live_api=True,
                        )

                    if assignment.provider == AIProviderName.GEMINI:
                        url = f"https://generativelanguage.googleapis.com/v1beta/models/{assignment.model_name}:generateContent"
                        resp = await client.post(
                            url,
                            headers={"x-goog-api-key": key},
                            json={
                                "systemInstruction": {"parts": [{"text": system_prompt + " Respond ONLY with valid JSON."}]},
                                "contents": [{"parts": [{"text": user_prompt}]}],
                                "generationConfig": {
                                    "temperature": 0.25,
                                    "maxOutputTokens": max_tokens,
                                    "responseMimeType": "application/json",
                                },
                            },
                        )
                        resp.raise_for_status()
                        data = resp.json()
                        text = data["candidates"][0]["content"]["parts"][0]["text"]
                        if not safe_parse_json(text):
                            continue
                        meta = data.get("usageMetadata", {})
                        tokens = int(meta.get("totalTokenCount", 1250))
                        return LLMResult(
                            content=text,
                            provider=assignment.provider,
                            model_name=assignment.model_name,
                            tokens_used=tokens,
                            cost_cents=round((tokens / 1000.0) * cost_rate, 3),
                            used_live_api=True,
                        )

                    if assignment.provider == AIProviderName.APINEX:
                        base = ((creds.apinex_base_url if creds.apinex_api_key else None) or os.getenv("APINEX_BASE_URL") or "").rstrip("/")
                        if not base:
                            continue
                        resp = await client.post(
                            f"{base}/chat/completions",
                            headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
                            json={
                                "model": assignment.model_name,
                                "messages": [
                                    {"role": "system", "content": system_prompt + " Respond ONLY with valid JSON."},
                                    {"role": "user", "content": user_prompt},
                                ],
                                "max_tokens": max_tokens,
                                "temperature": 0.25,
                            },
                        )
                        resp.raise_for_status()
                        data = resp.json()
                        text = data["choices"][0]["message"]["content"]
                        if not safe_parse_json(text):
                            continue
                        tokens = int(data.get("usage", {}).get("total_tokens", 1000))
                        return LLMResult(
                            content=text,
                            provider=assignment.provider,
                            model_name=assignment.model_name,
                            tokens_used=tokens,
                            cost_cents=round((tokens / 1000.0) * cost_rate, 3),
                            used_live_api=True,
                        )
                except Exception:
                    # Fail over to the next configured provider
                    continue

        return None


def safe_parse_json(raw: str) -> dict[str, Any] | None:
    if not raw or not isinstance(raw, str):
        return None
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        cleaned = "\n".join(lines[1:-1] if lines[-1].strip().startswith("```") else lines[1:]).strip()
    try:
        parsed = json.loads(cleaned)
        return parsed if isinstance(parsed, dict) else None
    except Exception:
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start != -1 and end > start:
            try:
                parsed = json.loads(cleaned[start : end + 1])
                return parsed if isinstance(parsed, dict) else None
            except Exception:
                return None
        return None
