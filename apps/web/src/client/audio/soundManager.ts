import { Howler } from "howler";
import { webPlatformAdapter } from "../platform/webAdapter.js";

const MUTE_KEY = "overbid.sound.muted";

class SoundManager {
  private muted: boolean;
  private unlocked = false;

  constructor() {
    this.muted = webPlatformAdapter.storage.getItem(MUTE_KEY) === "1";
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    webPlatformAdapter.storage.setItem(MUTE_KEY, muted ? "1" : "0");
    Howler.mute(muted);
  }

  unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    try {
      const ctx = Howler.ctx as AudioContext | null | undefined;
      if (ctx && ctx.state === "suspended") {
        void ctx.resume();
      }
    } catch {
      // Ignore WebAudio unlock errors in restricted environments
    }
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = "triangle",
    gainPeak = 0.08,
    delaySec = 0,
  ): void {
    if (this.muted) return;
    try {
      this.unlock();
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = (Howler.ctx as AudioContext | null) ?? new AudioCtx();
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // Non-fatal audio fallback
    }
  }

  playBid(): void {
    this.playTone(540, 0.09, "triangle", 0.09);
    this.playTone(720, 0.11, "triangle", 0.08, 0.05);
  }

  playPass(): void {
    this.playTone(320, 0.08, "sine", 0.06);
    this.playTone(230, 0.12, "sine", 0.05, 0.05);
  }

  playTick(): void {
    this.playTone(880, 0.04, "square", 0.03);
  }

  playGavel(): void {
    this.playTone(170, 0.14, "sawtooth", 0.11);
    this.playTone(440, 0.22, "triangle", 0.09, 0.07);
    this.playTone(660, 0.25, "triangle", 0.09, 0.14);
  }

  playLotTease(): void {
    this.playTone(260, 0.06, "sine", 0.04);
  }

  playAutoClaimTick(stepIndex: number, isLast = false): void {
    const base = 420 + Math.min(Math.max(stepIndex, 0), 5) * 50;
    this.playTone(190, 0.09, "triangle", 0.06);
    this.playTone(base, 0.13, "triangle", 0.08, 0.03);
    if (isLast) {
      this.playTone(base * 1.25, 0.22, "triangle", 0.075, 0.11);
    }
  }

  playVerdict(): void {
    this.playTone(392, 0.14, "triangle", 0.08, 0);
    this.playTone(494, 0.14, "triangle", 0.08, 0.1);
    this.playTone(587, 0.16, "triangle", 0.09, 0.2);
    this.playTone(784, 0.3, "triangle", 0.1, 0.32);
  }
}

export const soundManager = new SoundManager();
