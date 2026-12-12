#!/usr/bin/env python3
"""Synthesize 6 tactile 16-bit mono WAV samples (<= 120 KB total) for Проверка на 18+."""

from __future__ import annotations

import os
import wave
import numpy as np

SAMPLE_RATE = 22050
OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "audio")


def _fft_bandpass(x: np.ndarray, low_hz: float, high_hz: float, sr: int = SAMPLE_RATE) -> np.ndarray:
    n = len(x)
    freqs = np.fft.rfftfreq(n, 1.0 / sr)
    spec = np.fft.rfft(x)

    bw_low = max(20.0, low_hz * 0.25)
    bw_high = max(50.0, high_hz * 0.15)

    mask = np.ones_like(freqs)
    if low_hz > 0:
        t = np.clip((freqs - (low_hz - bw_low)) / max(1e-6, bw_low), 0.0, 1.0)
        mask *= 0.5 * (1.0 - np.cos(np.pi * t))
    if high_hz < sr * 0.5:
        t = np.clip(((high_hz + bw_high) - freqs) / max(1e-6, bw_high), 0.0, 1.0)
        mask *= 0.5 * (1.0 - np.cos(np.pi * t))

    return np.fft.irfft(spec * mask, n=n)


def _pink_noise(rng: np.random.Generator, n: int, slope: float = 0.65, sr: int = SAMPLE_RATE) -> np.ndarray:
    freqs = np.fft.rfftfreq(n, 1.0 / sr)
    spec = np.fft.rfft(rng.standard_normal(n))
    tilt = 1.0 / np.power(np.maximum(freqs, 60.0), slope)
    tilt[0] = 0.0
    out = np.fft.irfft(spec * tilt, n=n)
    std = float(np.std(out))
    return out / std if std > 1e-9 else out


def _apply_fades(x: np.ndarray, fade_in_s: float = 0.002, fade_out_s: float = 0.010, sr: int = SAMPLE_RATE) -> np.ndarray:
    out = x.copy()
    n_in = min(len(out) // 3, int(round(fade_in_s * sr)))
    n_out = min(len(out) // 2, int(round(fade_out_s * sr)))
    if n_in > 0:
        out[:n_in] *= 0.5 * (1.0 - np.cos(np.pi * np.linspace(0.0, 1.0, n_in)))
    if n_out > 0:
        out[-n_out:] *= 0.5 * (1.0 + np.cos(np.pi * np.linspace(0.0, 1.0, n_out)))
    return out


def _save_wav(filename: str, samples: np.ndarray, peak: float = 0.86, sr: int = SAMPLE_RATE) -> int:
    os.makedirs(OUT_DIR, exist_ok=True)
    max_abs = float(np.max(np.abs(samples))) if len(samples) else 0.0
    if max_abs > 1e-9:
        samples = samples * (peak / max_abs)
    pcm = np.clip(np.round(samples * 32767.0), -32768, 32767).astype(np.int16)
    path = os.path.join(OUT_DIR, filename)
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())
    return os.path.getsize(path)


def gen_tap_tick(rng: np.random.Generator) -> np.ndarray:
    dur = 0.06
    n = int(round(dur * SAMPLE_RATE))
    t = np.linspace(0.0, dur, n, endpoint=False)
    f = 420.0 + 980.0 * np.exp(-t / 0.006)
    phase = 2.0 * np.pi * np.cumsum(f) / SAMPLE_RATE
    tone = np.sin(phase) * np.exp(-t / 0.012)
    click = _fft_bandpass(rng.standard_normal(n), 900.0, 3200.0) * np.exp(-t / 0.006)
    mix = 0.72 * tone + 0.28 * click
    return _apply_fades(np.tanh(mix * 1.1), fade_in_s=0.001, fade_out_s=0.012)


def gen_card_swipe(rng: np.random.Generator) -> np.ndarray:
    dur = 0.18
    n = int(round(dur * SAMPLE_RATE))
    t = np.linspace(0.0, dur, n, endpoint=False)
    env = np.sin(np.pi * (t / dur)) ** 0.85 * np.exp(-t / 0.12)
    paper = _fft_bandpass(_pink_noise(rng, n, 0.55), 550.0, 4200.0) * env
    air_sweep = np.sin(2.0 * np.pi * np.cumsum(260.0 + 380.0 * (t / dur)) / SAMPLE_RATE) * env * 0.22
    return _apply_fades(paper + air_sweep, fade_in_s=0.008, fade_out_s=0.025)


def gen_bubble_pop(rng: np.random.Generator) -> np.ndarray:
    dur = 0.09
    n = int(round(dur * SAMPLE_RATE))
    t = np.linspace(0.0, dur, n, endpoint=False)
    f = 340.0 + 540.0 * (1.0 - np.exp(-t / 0.024))
    phase = 2.0 * np.pi * np.cumsum(f) / SAMPLE_RATE
    pop = np.sin(phase) * np.exp(-t / 0.022)
    harmonic = 0.25 * np.sin(2.0 * phase) * np.exp(-t / 0.014)
    _ = rng.random()
    return _apply_fades(np.tanh((pop + harmonic) * 1.15), fade_in_s=0.002, fade_out_s=0.015)


def gen_slider_detent(rng: np.random.Generator) -> np.ndarray:
    dur = 0.04
    n = int(round(dur * SAMPLE_RATE))
    t = np.linspace(0.0, dur, n, endpoint=False)
    body = np.sin(2.0 * np.pi * 1350.0 * t) * np.exp(-t / 0.006)
    notch = _fft_bandpass(rng.standard_normal(n), 1500.0, 4800.0) * np.exp(-t / 0.004)
    return _apply_fades(0.70 * body + 0.35 * notch, fade_in_s=0.001, fade_out_s=0.008)


def gen_drumroll_tick(rng: np.random.Generator) -> np.ndarray:
    dur = 0.05
    n = int(round(dur * SAMPLE_RATE))
    t = np.linspace(0.0, dur, n, endpoint=False)
    rim = (0.65 * np.sin(2.0 * np.pi * 680.0 * t) + 0.35 * np.sin(2.0 * np.pi * 1120.0 * t)) * np.exp(-t / 0.010)
    snare = _fft_bandpass(_pink_noise(rng, n, 0.4), 1200.0, 5200.0) * np.exp(-t / 0.009) * 0.40
    return _apply_fades(rim + snare, fade_in_s=0.001, fade_out_s=0.010)


def gen_stamp_slap(rng: np.random.Generator) -> np.ndarray:
    dur = 0.24
    n = int(round(dur * SAMPLE_RATE))
    t = np.linspace(0.0, dur, n, endpoint=False)
    # Rubber stamp impact thump (160 -> 52 Hz)
    f_thump = 52.0 + 108.0 * np.exp(-t / 0.028)
    phase = 2.0 * np.pi * np.cumsum(f_thump) / SAMPLE_RATE
    thump = np.sin(phase) * np.exp(-t / 0.068)
    # Crisp rubber-on-cardboard slap transient
    slap = _fft_bandpass(_pink_noise(rng, n, 0.45), 650.0, 3900.0) * np.exp(-t / 0.016)
    # Desk wood low-mid resonance
    desk = np.sin(2.0 * np.pi * 185.0 * t) * np.exp(-t / 0.045) * 0.35
    mix = 0.82 * thump + 0.62 * slap + desk
    return _apply_fades(np.tanh(mix * 1.35), fade_in_s=0.001, fade_out_s=0.035)


def main() -> None:
    rng = np.random.default_rng(18018)
    generators = {
        "tap_tick.wav": gen_tap_tick,
        "card_swipe.wav": gen_card_swipe,
        "bubble_pop.wav": gen_bubble_pop,
        "slider_detent.wav": gen_slider_detent,
        "drumroll_tick.wav": gen_drumroll_tick,
        "stamp_slap.wav": gen_stamp_slap,
    }
    total_bytes = 0
    for name, fn in generators.items():
        samples = fn(rng)
        size = _save_wav(name, samples)
        total_bytes += size
        print(f"{name}: {size / 1024:.1f} KB ({len(samples) / SAMPLE_RATE:.2f}s)")

    print(f"Total public/audio size: {total_bytes / 1024:.1f} KB ({total_bytes} bytes)")
    assert total_bytes <= 120 * 1024, f"Audio budget exceeded: {total_bytes} > {120 * 1024}"


if __name__ == "__main__":
    main()
