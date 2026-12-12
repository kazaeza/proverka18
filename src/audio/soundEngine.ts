import * as maxBridge from '../bridge/maxBridge.ts';
import { resolvePublicUrl } from '../utils/assets.ts';

export type SoundId =
  | 'tap_tick'
  | 'card_swipe'
  | 'bubble_pop'
  | 'slider_detent'
  | 'drumroll_tick'
  | 'stamp_slap';

const SOUND_FILES: Record<SoundId, string> = {
  tap_tick: 'audio/tap_tick.wav',
  card_swipe: 'audio/card_swipe.wav',
  bubble_pop: 'audio/bubble_pop.wav',
  slider_detent: 'audio/slider_detent.wav',
  drumroll_tick: 'audio/drumroll_tick.wav',
  stamp_slap: 'audio/stamp_slap.wav',
};

const MUTE_KEY = 'q18_muted';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private buffers = new Map<SoundId, AudioBuffer>();
  private loadingStarted = false;
  private muted = false;
  private unlockBound = false;

  async init(): Promise<void> {
    const saved = await maxBridge.storageGet(MUTE_KEY);
    this.muted = saved === '1';
    this.bindGlobalUnlock();
  }

  isMuted(): boolean {
    return this.muted;
  }

  async toggleMute(): Promise<boolean> {
    this.muted = !this.muted;
    await maxBridge.storageSet(MUTE_KEY, this.muted ? '1' : '0');
    if (!this.muted) {
      this.unlockAudioContext();
      this.play('tap_tick');
    }
    return this.muted;
  }

  unlockAudioContext(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.loadingStarted) {
      this.loadingStarted = true;
      void this.preloadBuffers();
    }
  }

  private bindGlobalUnlock(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    const handleGesture = () => {
      this.unlockAudioContext();
    };
    window.addEventListener('pointerdown', handleGesture, { passive: true });
    window.addEventListener('touchstart', handleGesture, { passive: true });
  }

  private async preloadBuffers(): Promise<void> {
    const ctx = this.ctx;
    if (!ctx) return;
    const entries = Object.entries(SOUND_FILES) as Array<[SoundId, string]>;
    await Promise.all(
      entries.map(async ([id, path]) => {
        try {
          const res = await fetch(resolvePublicUrl(path));
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          const decoded = await ctx.decodeAudioData(arr);
          this.buffers.set(id, decoded);
        } catch {
          // Procedural Web Audio fallback handles missing/slow buffers silently
        }
      }),
    );
  }

  play(id: SoundId): void {
    if (this.muted) return;
    this.unlockAudioContext();
    const ctx = this.ctx;
    if (!ctx) return;

    const buffer = this.buffers.get(id);
    if (buffer) {
      try {
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = buffer;
        gain.gain.value = id === 'stamp_slap' ? 0.9 : 0.72;
        source.connect(gain);
        gain.connect(ctx.destination);
        source.start();
        return;
      } catch {
        // Fallback below
      }
    }

    this.playProceduralFallback(ctx, id);
  }

  private playProceduralFallback(ctx: AudioContext, id: SoundId): void {
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      switch (id) {
        case 'tap_tick': {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(760, now);
          osc.frequency.exponentialRampToValueAtTime(320, now + 0.035);
          gain.gain.setValueAtTime(0.14, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
          osc.start(now);
          osc.stop(now + 0.045);
          break;
        }
        case 'slider_detent': {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(1280, now);
          gain.gain.setValueAtTime(0.10, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
          osc.start(now);
          osc.stop(now + 0.035);
          break;
        }
        case 'bubble_pop': {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(340, now);
          osc.frequency.exponentialRampToValueAtTime(840, now + 0.07);
          gain.gain.setValueAtTime(0.16, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
          osc.start(now);
          osc.stop(now + 0.085);
          break;
        }
        case 'drumroll_tick': {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(640, now);
          gain.gain.setValueAtTime(0.11, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
          osc.start(now);
          osc.stop(now + 0.04);
          break;
        }
        case 'card_swipe': {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(240, now);
          osc.frequency.exponentialRampToValueAtTime(480, now + 0.12);
          gain.gain.setValueAtTime(0.12, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
          osc.start(now);
          osc.stop(now + 0.15);
          break;
        }
        case 'stamp_slap': {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(160, now);
          osc.frequency.exponentialRampToValueAtTime(52, now + 0.14);
          gain.gain.setValueAtTime(0.32, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
          osc.start(now);
          osc.stop(now + 0.2);
          break;
        }
      }
    } catch {
      // Ignore if AudioContext is locked
    }
  }
}

export const soundEngine = new SoundEngine();
