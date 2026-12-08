"""Telugu speech for devices that have no Telugu voice of their own (for example Chrome on Windows).

The app first uses the phone's or browser's own Telugu voice. When there is none, it asks
GET /api/tts for the audio, which is made here with the open-source Piper engine and the
te_IN "padmavathi" voice (trained on AI4Bharat IndicVoices-R, CC-BY-4.0).

The voice file (about 63 MB) is not kept in the repository: each server instance downloads it once
from Hugging Face at a pinned revision, checks its SHA-256, and keeps it in /tmp.
"""
from __future__ import annotations

import hashlib
import io
import os
import re
import threading
import urllib.request
import wave

VOICE = "te_IN-padmavathi-medium"
REVISION = "7e394cbe8861b97c4b4bccbae60f2ce57dcd916f"
BASE_URL = f"https://huggingface.co/rhasspy/piper-voices/resolve/{REVISION}/te/te_IN/padmavathi/medium/"
MODEL_SHA256 = "414aa5960d91ceb6e45bbdf8c27fdc71af09f205130d7be4e99470f3c2cfa57d"
CACHE_DIR = os.environ.get("TTS_CACHE_DIR", "/tmp/mandimitra-tts")
MAX_CHARS = 400
CREDIT = "Telugu voice: Piper te_IN padmavathi, trained on AI4Bharat IndicVoices-R (CC-BY-4.0)"

_TELUGU = re.compile(r"[ఀ-౿]")
_LETTER = re.compile(r"[^\W\d_]", re.UNICODE)
_voice = None
_lock = threading.Lock()


class TTSUnavailable(RuntimeError):
    """The voice could not be loaded (no network to fetch it, or the engine is missing)."""


def clean_text(text: str) -> str:
    """Make text easy to read aloud: "₹3,400" -> "3400 రూపాయలు", drop symbols and digit-group commas."""
    s = re.sub(r"₹\s?([\d,]+(?:\.\d+)?)", r"\1 రూపాయలు", text or "")
    s = re.sub(r"(?<=\d),(?=\d)", "", s)
    s = re.sub(r"[^\w\s.,?!:;()%\-ఀ-౿]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def is_telugu(text: str) -> bool:
    """Only Telugu text is spoken here (English is read by the device), up to MAX_CHARS."""
    if not text or len(text) > MAX_CHARS:
        return False
    letters = _LETTER.findall(text)
    te = _TELUGU.findall(text)
    return bool(te) and len(te) >= 0.25 * max(1, len(letters))


def _download(name: str, sha256: str | None) -> str:
    path = os.path.join(CACHE_DIR, name)
    if os.path.exists(path):
        return path
    os.makedirs(CACHE_DIR, exist_ok=True)
    tmp = path + ".part"
    digest = hashlib.sha256()
    with urllib.request.urlopen(BASE_URL + name, timeout=60) as r, open(tmp, "wb") as f:
        while chunk := r.read(1 << 20):
            digest.update(chunk)
            f.write(chunk)
    if sha256 and digest.hexdigest() != sha256:
        os.remove(tmp)
        raise TTSUnavailable(f"{name}: checksum mismatch")
    os.replace(tmp, path)
    return path


def _load():
    global _voice
    if _voice is not None:
        return _voice
    with _lock:
        if _voice is None:
            try:
                try:
                    from piper_tts import PiperVoice
                except ImportError:  # older package name
                    from piper import PiperVoice
                _download(f"{VOICE}.onnx.json", None)
                model = _download(f"{VOICE}.onnx", MODEL_SHA256)
                _voice = PiperVoice.load(model)
            except TTSUnavailable:
                raise
            except Exception as e:  # network or engine problem
                raise TTSUnavailable(str(e)) from e
    return _voice


def warm() -> None:
    _load()


def synthesize(text: str) -> tuple[bytes, str]:
    """Telugu text -> (audio bytes, media type). MP3 when the encoder is available, else WAV."""
    voice = _load()
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        voice.synthesize_wav(text, w)
    try:
        import lameenc
    except ImportError:
        return buf.getvalue(), "audio/wav"
    buf.seek(0)
    with wave.open(buf, "rb") as w:
        rate, pcm = w.getframerate(), w.readframes(w.getnframes())
    enc = lameenc.Encoder()
    enc.set_bit_rate(64)
    enc.set_in_sample_rate(rate)
    enc.set_channels(1)
    enc.set_quality(2)
    return bytes(enc.encode(pcm) + enc.flush()), "audio/mpeg"
