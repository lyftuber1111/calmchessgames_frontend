import os
import numpy as np
from scipy.io import wavfile

OUT_DIR = "assets/audio"
os.makedirs(OUT_DIR, exist_ok=True)
SR = 44100


def save_wav(name: str, data: np.ndarray) -> None:
    peak = np.max(np.abs(data))
    if peak > 1e-6:
        data = data / max(peak, 1.0) * 0.88
    pcm = np.clip(data * 32767.0, -32767, 32767).astype(np.int16)
    wavfile.write(os.path.join(OUT_DIR, name), SR, pcm)


def synth_laser_fire() -> None:
    dur = 0.14
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    freq = 1400.0 * np.exp(-t * 24.0) + 190.0
    phase = 2.0 * np.pi * np.cumsum(freq) / SR
    mod = np.sin(2.0 * np.pi * 420.0 * t) * np.exp(-t * 28.0) * 2.2
    carrier = np.sin(phase + mod) * 0.7 + np.sign(np.sin(phase)) * 0.25
    click = np.random.default_rng(1).normal(0, 1, len(t)) * np.exp(-t * 95.0) * 0.45
    env = np.exp(-t * 20.0) * (1.0 - np.exp(-t * 450.0))
    save_wav("laser_fire.wav", (carrier + click) * env)


def synth_enemy_fire() -> None:
    dur = 0.18
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    freq = 720.0 * np.exp(-t * 14.0) + 140.0
    phase = 2.0 * np.pi * np.cumsum(freq) / SR
    sig = np.tanh(2.0 * np.sin(phase)) * 0.65 + np.sin(phase * 0.5) * 0.3
    env = np.exp(-t * 16.0) * (1.0 - np.exp(-t * 280.0))
    save_wav("enemy_fire.wav", sig * env)


def synth_hit_confirm() -> None:
    dur = 0.09
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    sig = np.sin(2 * np.pi * 1180 * t) * 0.55 + np.sin(2 * np.pi * 1760 * t) * 0.45
    env = np.exp(-t * 38.0) * (1.0 - np.exp(-t * 600.0))
    save_wav("hit_confirm.wav", sig * env)


def synth_shield_deploy() -> None:
    dur = 0.24
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    f1 = 220.0 + 520.0 * (1.0 - np.exp(-t * 18.0))
    p1 = 2.0 * np.pi * np.cumsum(f1) / SR
    shimmer = np.sin(p1) * 0.5 + np.sin(p1 * 1.5) * 0.3 + np.sin(p1 * 2.0) * 0.2
    env = np.exp(-t * 10.0) * (1.0 - np.exp(-t * 180.0))
    save_wav("shield_deploy.wav", shimmer * env)


def synth_shield_parry() -> None:
    dur = 0.36
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    f_sweep = 480.0 + 1400.0 * (1.0 - np.exp(-t * 14.0))
    p_sweep = 2.0 * np.pi * np.cumsum(f_sweep) / SR
    chord = (
        np.sin(2 * np.pi * 587.33 * t) * 0.35
        + np.sin(2 * np.pi * 880.0 * t) * 0.35
        + np.sin(2 * np.pi * 1318.5 * t) * 0.3
        + np.sin(p_sweep) * 0.45
    )
    snap = np.random.default_rng(7).normal(0, 1, len(t)) * np.exp(-t * 70.0) * 0.4
    env = np.exp(-t * 8.5) * (1.0 - np.exp(-t * 400.0))
    save_wav("shield_parry.wav", (chord + snap) * env)


def synth_emp_shockwave() -> None:
    dur = 0.85
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    sub_f = 155.0 * np.exp(-t * 4.5) + 38.0
    sub_p = 2.0 * np.pi * np.cumsum(sub_f) / SR
    sub = np.tanh(1.6 * np.sin(sub_p)) * 0.8
    ring = np.sin(2 * np.pi * 920.0 * t * np.exp(-t * 0.8)) * np.exp(-t * 4.0) * 0.35
    rng = np.random.default_rng(13)
    noise = rng.normal(0, 1, len(t))
    crackle = np.where(np.abs(noise) > 1.7, noise, 0.0) * np.exp(-t * 5.0) * 0.45
    whoosh = noise * np.exp(-t * 7.5) * 0.3
    env = (1.0 - np.exp(-t * 180.0)) * np.exp(-t * 2.8)
    save_wav("emp_shockwave.wav", (sub + ring + crackle + whoosh) * env)


def synth_explosion() -> None:
    dur = 0.55
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    rng = np.random.default_rng(42)
    noise = rng.normal(0, 1, len(t))
    kernel = np.ones(18) / 18.0
    rumble = np.convolve(noise, kernel, mode="same")
    boom_f = 135.0 * np.exp(-t * 9.0) + 32.0
    boom = np.sin(2 * np.pi * np.cumsum(boom_f) / SR) * np.exp(-t * 7.0)
    sig = boom * 0.75 + rumble * 1.6 * np.exp(-t * 6.5) + noise * 0.35 * np.exp(-t * 22.0)
    env = 1.0 - np.exp(-t * 320.0)
    save_wav("explosion.wav", np.tanh(sig * 1.4) * env)


def synth_player_damage() -> None:
    dur = 0.34
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    rng = np.random.default_rng(99)
    buzz = np.sign(np.sin(2 * np.pi * 110.0 * t)) * 0.45 + np.sin(2 * np.pi * 78.0 * t) * 0.55
    noise = rng.normal(0, 1, len(t)) * np.exp(-t * 14.0) * 0.5
    env = np.exp(-t * 8.0) * (1.0 - np.exp(-t * 350.0))
    save_wav("player_damage.wav", np.tanh((buzz + noise) * 1.3) * env)


def synth_glitch_tier() -> None:
    dur = 0.42
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    rng = np.random.default_rng(77)
    steps = (t * 28.0).astype(int)
    freqs = np.array([440, 660, 880, 1320, 990, 1760, 1180, 1980])
    f = freqs[steps % len(freqs)]
    arp = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.5
    noise = rng.normal(0, 1, len(t))
    gate = (np.sin(2 * np.pi * 34.0 * t) > 0).astype(float)
    sig = arp * 0.65 + noise * gate * 0.35
    env = np.exp(-t * 5.0) * (1.0 - np.exp(-t * 300.0))
    save_wav("glitch_tier.wav", sig * env)


def synth_wave_spawn() -> None:
    dur = 0.75
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    f = 110.0 * np.exp(t * 2.2)
    p = 2.0 * np.pi * np.cumsum(f) / SR
    saw = 2.0 * ((p / (2 * np.pi)) % 1.0) - 1.0
    sub = np.sin(p * 0.5)
    env = np.sin(np.pi * t / dur) ** 0.8
    save_wav("wave_spawn.wav", (saw * 0.45 + sub * 0.55) * env)


def synth_laser_grid_hum() -> None:
    dur = 0.65
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    hum = (
        np.sin(2 * np.pi * 120.0 * t) * 0.4
        + np.sin(2 * np.pi * 240.0 * t) * 0.3
        + np.sin(2 * np.pi * 360.0 * t) * 0.2
    )
    pulse = 0.65 + 0.35 * np.sin(2 * np.pi * 14.0 * t)
    env = np.sin(np.pi * t / dur)
    save_wav("laser_grid_hum.wav", hum * pulse * env)


def synth_ui_click() -> None:
    dur = 0.06
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    sig = np.sin(2 * np.pi * 980.0 * t) * 0.5 + np.sin(2 * np.pi * 1470.0 * t) * 0.4
    env = np.exp(-t * 55.0) * (1.0 - np.exp(-t * 800.0))
    save_wav("ui_click.wav", sig * env)


def synth_thruster_dash() -> None:
    dur = 0.28
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    rng = np.random.default_rng(108)
    noise = rng.normal(0, 1, len(t))
    # Band-swept air/plasma whoosh
    kernel = np.ones(8) / 8.0
    smooth_noise = np.convolve(noise, kernel, mode="same")
    # Rising-then-falling sci-fi thruster turbine sweep
    freq = 240.0 + 920.0 * np.exp(-((t - 0.045) / 0.075) ** 2)
    phase = 2.0 * np.pi * np.cumsum(freq) / SR
    turbine = np.sin(phase) * 0.45 + np.sin(phase * 2.0) * 0.18
    sub_punch = np.sin(2.0 * np.pi * (120.0 * np.exp(-t * 10.0) + 45.0) * t) * np.exp(-t * 14.0) * 0.5
    whoosh = (smooth_noise * 0.7 + noise * 0.22) * np.exp(-t * 9.5)
    env = (1.0 - np.exp(-t * 260.0)) * np.exp(-t * 7.2)
    save_wav("thruster_dash.wav", np.tanh((turbine + sub_punch + whoosh) * 1.25) * env)


if __name__ == "__main__":
    synth_laser_fire()
    synth_enemy_fire()
    synth_hit_confirm()
    synth_shield_deploy()
    synth_shield_parry()
    synth_emp_shockwave()
    synth_explosion()
    synth_player_damage()
    synth_glitch_tier()
    synth_wave_spawn()
    synth_laser_grid_hum()
    synth_ui_click()
    synth_thruster_dash()
    print("Generated all SFX in", OUT_DIR)
