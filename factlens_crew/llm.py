"""LLM provider clients and unified fallback ladder for FactLens Crew.

- Option A: Gemini (`GEMINI_API_KEY`, default `gemini-3-flash-preview`) via fast REST (fails fast on 429)
- Option B: NVIDIA NIM (`NVIDIA_API_KEY`, default `nvidia/nemotron-3.5-lightning-30b-a3b`)
- Option C: Kaggle Model Proxy (`MODEL_PROXY_URL` + `MODEL_PROXY_API_KEY`, default `claude-sonnet-5@default`)
- Legacy: Featherless (`FEATHERLESS_API_KEY`)
"""

from __future__ import annotations

import json
import os
import re
import time
import urllib.error
import urllib.request
from typing import Any, Dict, List

_SYSTEM_JSON_MSG = "Return only valid JSON. No markdown."
_GEMINI_COOLDOWN_UNTIL = 0.0


def _fast_mode_enabled() -> bool:
    return os.getenv("FACTLENS_FAST_MODE", "0").strip().lower() in {"1", "true", "yes", "on"}


def _normalize_openai_base(base_url: str) -> str:
    base = base_url.strip().rstrip("/")
    if base.endswith("/chat/completions"):
        base = base[: -len("/chat/completions")]
    return base


def _resolve_gemini_model_name(model_env: str, default_model: str) -> str:
    return (
        os.getenv("GEMINI_MODEL", "").strip()
        or os.getenv(model_env, "").strip()
        or default_model
    )


def generate_openai_compat_json(
    prompt: str,
    base_url: str,
    api_key: str,
    model_name: str,
    timeout_s: int = 12,
) -> Dict[str, Any]:
    """Call any OpenAI-compatible `/chat/completions` endpoint and parse JSON."""
    if not base_url or not model_name:
        return {}

    clean_base = _normalize_openai_base(base_url)
    max_tokens = int(os.getenv("FACTLENS_MAX_TOKENS", "1536"))
    endpoint = f"{clean_base}/chat/completions"
    body_obj: Dict[str, Any] = {
        "model": model_name,
        "messages": [
            {"role": "system", "content": _SYSTEM_JSON_MSG},
            {"role": "user", "content": prompt},
        ],
        "max_tokens": max_tokens,
    }
    if "claude" not in model_name.lower():
        body_obj["temperature"] = 0.2
    if "integrate.api.nvidia.com" in clean_base and "nemotron" in model_name.lower():
        body_obj["chat_template_kwargs"] = {"enable_thinking": False}
    payload = json.dumps(body_obj).encode("utf-8")

    headers = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"

    try:
        req = urllib.request.Request(endpoint, data=payload, headers=headers, method="POST")
        with urllib.request.urlopen(req, timeout=max(3, timeout_s)) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        msg = data.get("choices", [{}])[0].get("message", {})
        content = msg.get("content") or msg.get("reasoning_content") or ""
        return _extract_json(str(content))
    except Exception as exc:
        print(f"[llm] openai-compat {model_name} failed: {exc}", flush=True)
        return {}


def _proxy_is_expired() -> bool:
    exp = os.getenv("MODEL_PROXY_EXPIRY_TIME", "").strip()
    if not exp:
        return False
    try:
        import datetime as dt

        exp_dt = dt.datetime.fromisoformat(exp.replace("Z", "+00:00"))
        return exp_dt <= dt.datetime.now(dt.timezone.utc)
    except Exception:
        return False


def _refresh_kaggle_proxy_token() -> bool:
    """Auto-refresh the 1-hour Kaggle Model Proxy token via `kaggle b auth -y` if kaggle.json is available."""
    import shutil
    import subprocess
    from pathlib import Path

    if not shutil.which("kaggle"):
        return False
    env = os.environ.copy()
    if not env.get("KAGGLE_CONFIG_DIR"):
        for candidate in (Path.home() / ".kaggle", Path.home() / "Downloads"):
            if (candidate / "kaggle.json").exists():
                env["KAGGLE_CONFIG_DIR"] = str(candidate)
                break
    try:
        res = subprocess.run(["kaggle", "b", "auth", "-y"], env=env, capture_output=True, text=True, timeout=20)
        if res.returncode != 0:
            return False
        env_path = Path(__file__).resolve().parent.parent / ".env"
        if env_path.exists():
            for raw_line in env_path.read_text(encoding="utf-8", errors="ignore").splitlines():
                line = raw_line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                k = k.strip()
                v = v.strip().strip('"').strip("'")
                if k.startswith("MODEL_PROXY_") and v:
                    os.environ[k] = v
        return not _proxy_is_expired()
    except Exception:
        return False


def _try_proxy_json(prompt: str, timeout_s: int, model_override: str = "") -> Dict[str, Any]:
    if _proxy_is_expired() and not _refresh_kaggle_proxy_token():
        return {}
    proxy_base = (
        os.getenv("MODEL_PROXY_URL")
        or os.getenv("PROXY_API_BASE")
        or os.getenv("KAGGLE_PROXY_URL")
        or ""
    ).strip()
    if not proxy_base:
        return {}
    if "kaggle.net/models" in proxy_base and not proxy_base.rstrip("/").endswith(("/openapi", "/v1")):
        proxy_base = proxy_base.rstrip("/") + "/openapi"
    proxy_key = (os.getenv("MODEL_PROXY_API_KEY") or os.getenv("PROXY_API_KEY") or "").strip()
    proxy_model = (model_override or os.getenv("PROXY_MODEL", "claude-sonnet-5@default")).strip() or "claude-sonnet-5@default"
    return generate_openai_compat_json(prompt, proxy_base, proxy_key, proxy_model, timeout_s=timeout_s)


def _try_nvidia_json(prompt: str, timeout_s: int) -> Dict[str, Any]:
    nvidia_key = os.getenv("NVIDIA_API_KEY", "").strip()
    if not nvidia_key:
        return {}
    nvidia_base = os.getenv("NVIDIA_API_BASE", "https://integrate.api.nvidia.com/v1").strip()
    nvidia_model = os.getenv("NVIDIA_MODEL", "nvidia/nemotron-3.5-lightning-30b-a3b").strip() or "nvidia/nemotron-3.5-lightning-30b-a3b"
    return generate_openai_compat_json(prompt, nvidia_base, nvidia_key, nvidia_model, timeout_s=timeout_s)


def _try_gemini_direct_json(prompt: str, model_env: str, default_model: str, timeout_s: int) -> Dict[str, Any]:
    """Fast direct REST call to Gemini so 429/errors fail immediately without 45s SDK backoff."""
    global _GEMINI_COOLDOWN_UNTIL
    if time.time() < _GEMINI_COOLDOWN_UNTIL:
        return {}
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return {}
    model_name = _resolve_gemini_model_name(model_env, default_model)
    max_tokens = int(os.getenv("FACTLENS_MAX_TOKENS", "1536"))
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key}"
    payload = json.dumps(
        {
            "contents": [{"parts": [{"text": f"{_SYSTEM_JSON_MSG}\n\n{prompt}"}]}],
            "generationConfig": {
                "temperature": 0.2,
                "maxOutputTokens": max_tokens,
                "responseMimeType": "application/json",
            },
        }
    ).encode("utf-8")
    req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=max(3, min(10, timeout_s))) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        parts = data.get("candidates", [{}])[0].get("content", {}).get("parts", [])
        text = "".join(str(p.get("text", "")) for p in parts)
        return _extract_json(text)
    except urllib.error.HTTPError as exc:
        if exc.code == 429:
            _GEMINI_COOLDOWN_UNTIL = time.time() + 60.0
        print(f"[llm] gemini {model_name} failed: {exc}", flush=True)
        return {}
    except Exception as exc:
        print(f"[llm] gemini {model_name} failed: {exc}", flush=True)
        return {}


def generate_gemini_json(prompt: str, model_env: str = "GEMINI_INTAKE_MODEL", default_model: str = "gemini-3-flash-preview") -> Dict[str, Any]:
    """Primary fast backbone: Gemini first, falling back immediately to Kaggle Proxy or NVIDIA NIM on 429/error."""
    if _fast_mode_enabled():
        return {}
    timeout_s = int(os.getenv("GEMINI_CALL_TIMEOUT_SECONDS", os.getenv("FACTLENS_STAGE_TIMEOUT_SEC", "10")))

    res = _try_gemini_direct_json(prompt, model_env, default_model, timeout_s=timeout_s)
    if res:
        return res

    res = _try_proxy_json(prompt, timeout_s=timeout_s, model_override=_resolve_gemini_model_name(model_env, default_model))
    if res:
        return res

    return _try_nvidia_json(prompt, timeout_s=timeout_s)


def generate_featherless_json(
    prompt: str,
    model_env: str = "FEATHERLESS_MODEL",
    default_model: str = "meta-llama/Meta-Llama-3.1-8B-Instruct",
) -> Dict[str, Any]:
    """Reasoning / Skeptic / Heavy Moderator provider ladder.

    Order: Kaggle Proxy -> NVIDIA NIM -> Featherless -> Gemini fallback.
    """
    if _fast_mode_enabled():
        return {}
    timeout_s = int(os.getenv("FACTLENS_STAGE_TIMEOUT_SEC", "12"))

    res = _try_proxy_json(prompt, timeout_s=timeout_s, model_override=_resolve_gemini_model_name(model_env, default_model))
    if res:
        return res

    res = _try_nvidia_json(prompt, timeout_s=timeout_s)
    if res:
        return res

    featherless_key = os.getenv("FEATHERLESS_API_KEY", "").strip()
    if featherless_key:
        base_url = os.getenv("FEATHERLESS_API_BASE", "https://api.featherless.ai/v1").strip()
        model_name = os.getenv(model_env, default_model).strip() or default_model
        res = generate_openai_compat_json(prompt, base_url, featherless_key, model_name, timeout_s=timeout_s)
        if res:
            return res

    return _try_gemini_direct_json(prompt, "GEMINI_MODERATOR_MODEL", "gemini-3-flash-preview", timeout_s=timeout_s)


def compact_sources_for_prompt(sources: List[Any], limit: int = 8) -> str:
    rows = []
    for idx, source in enumerate(sources[:limit], start=1):
        snip = str(source.snippet or "")[:350]
        rows.append(
            f"{idx}. title={source.title!r}; url={source.url!r}; "
            f"credibility={source.credibility}; snippet={snip!r}"
        )
    return "\n".join(rows)


def _extract_json(text: str) -> Dict[str, Any]:
    text = str(text or "").strip()
    if not text:
        return {}
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.I | re.S).strip()
    try:
        parsed = json.loads(text)
        return parsed if isinstance(parsed, dict) else {}
    except Exception:
        pass

    match = re.search(r"\{[\s\S]*\}", text)
    if not match:
        return {}
    try:
        parsed = json.loads(match.group(0))
    except Exception:
        return {}
    return parsed if isinstance(parsed, dict) else {}
