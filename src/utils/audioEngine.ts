import { AlarmToneStyle } from '../types/simulator';

export interface VoiceDispatcherState {
  isAudioUnlocked: boolean;
  isSpeaking: boolean;
  currentUtteranceText: string | null;
  speechSupported: boolean;
}

class SpeakerAudioEngine {
  private ctx: AudioContext | null = null;
  private voices: SpeechSynthesisVoice[] = [];
  private isSpeakingFlag = false;
  private currentText: string | null = null;
  private listeners: Set<(state: VoiceDispatcherState) => void> = new Set();

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.loadVoices();
      window.speechSynthesis.addEventListener('voiceschanged', () => {
        this.loadVoices();
      });
    }
  }

  private loadVoices() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const available = window.speechSynthesis.getVoices();
    if (available.length > 0) {
      this.voices = available;
      this.notify();
    }
  }

  public getVoices(): SpeechSynthesisVoice[] {
    if (this.voices.length === 0 && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.voices = window.speechSynthesis.getVoices();
    }
    return this.voices;
  }

  public subscribe(listener: (state: VoiceDispatcherState) => void): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getState(): VoiceDispatcherState {
    const speechSupported =
      typeof window !== 'undefined' && 'speechSynthesis' in window;
    return {
      isAudioUnlocked: this.ctx !== null && this.ctx.state === 'running',
      isSpeaking: this.isSpeakingFlag,
      currentUtteranceText: this.currentText,
      speechSupported,
    };
  }

  private notify() {
    const state = this.getState();
    this.listeners.forEach((fn) => fn(state));
  }

  public async unlock(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!this.ctx && AudioCtx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      this.notify();
      return this.ctx?.state === 'running';
    } catch {
      return false;
    }
  }

  public playAlarmTone(style: AlarmToneStyle, volume = 0.7): boolean {
    if (style === 'voice-only') return false;
    if (typeof window === 'undefined') return false;

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return false;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }

      const now = this.ctx.currentTime;
      const masterGain = this.ctx.createGain();
      const safeVol = Math.max(0.05, Math.min(1, volume)) * 0.28;
      masterGain.connect(this.ctx.destination);

      if (style === 'siren') {
        // Dual-tone emergency alarm sweep (780 Hz -> 1040 Hz -> 780 Hz)
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2200, now);

        osc.frequency.setValueAtTime(760, now);
        osc.frequency.linearRampToValueAtTime(1060, now + 0.22);
        osc.frequency.linearRampToValueAtTime(760, now + 0.44);
        osc.frequency.linearRampToValueAtTime(1060, now + 0.66);

        masterGain.gain.setValueAtTime(0.001, now);
        masterGain.gain.exponentialRampToValueAtTime(safeVol, now + 0.04);
        masterGain.gain.setValueAtTime(safeVol, now + 0.6);
        masterGain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);

        osc.connect(filter);
        filter.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.8);
      } else if (style === 'pulse') {
        // Crisp 3-pulse radar threshold beep
        [0, 0.17, 0.34].forEach((offset) => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          const pulseGain = this.ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(1180, now + offset);

          pulseGain.gain.setValueAtTime(0.001, now + offset);
          pulseGain.gain.exponentialRampToValueAtTime(
            safeVol * 0.85,
            now + offset + 0.015
          );
          pulseGain.gain.exponentialRampToValueAtTime(
            0.001,
            now + offset + 0.12
          );

          osc.connect(pulseGain);
          pulseGain.connect(this.ctx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + 0.13);
        });
      } else if (style === 'chime') {
        // Aviation-style dual caution chime (880 Hz + 660 Hz)
        [
          { freq: 987.77, start: 0, dur: 0.28 },
          { freq: 783.99, start: 0.2, dur: 0.42 },
        ].forEach((note) => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          const noteGain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(note.freq, now + note.start);

          noteGain.gain.setValueAtTime(0.001, now + note.start);
          noteGain.gain.exponentialRampToValueAtTime(
            safeVol * 1.15,
            now + note.start + 0.02
          );
          noteGain.gain.exponentialRampToValueAtTime(
            0.001,
            now + note.start + note.dur
          );

          osc.connect(noteGain);
          noteGain.connect(this.ctx.destination);
          osc.start(now + note.start);
          osc.stop(now + note.start + note.dur + 0.02);
        });
      }

      this.notify();
      return true;
    } catch {
      return false;
    }
  }

  public speak(
    text: string,
    options: {
      voiceURI?: string;
      rate?: number;
      volume?: number;
      interrupt?: boolean;
      onStart?: () => void;
      onEnd?: () => void;
    } = {}
  ): 'spoken' | 'unsupported' {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return 'unsupported';
    }

    const synth = window.speechSynthesis;
    if (options.interrupt !== false) {
      synth.cancel();
    }

    // Workaround for Chromium speechSynthesis pause bug
    if (synth.paused) {
      synth.resume();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    const voices = this.getVoices();
    if (options.voiceURI) {
      const selected = voices.find(
        (v) =>
          `${v.voiceURI}:::${v.name}:::${v.lang}` === options.voiceURI ||
          v.voiceURI === options.voiceURI
      );
      if (selected) utterance.voice = selected;
    } else {
      const englishVoice =
        voices.find((v) => v.lang.startsWith('en') && v.localService) ||
        voices.find((v) => v.lang.startsWith('en'));
      if (englishVoice) utterance.voice = englishVoice;
    }

    utterance.rate = options.rate ?? 1.05;
    utterance.pitch = 1.0;
    utterance.volume = Math.max(0, Math.min(1, options.volume ?? 0.9));

    utterance.onstart = () => {
      this.isSpeakingFlag = true;
      this.currentText = text;
      this.notify();
      options.onStart?.();
    };

    const cleanup = () => {
      this.isSpeakingFlag = false;
      this.currentText = null;
      this.notify();
      options.onEnd?.();
    };

    utterance.onend = cleanup;
    utterance.onerror = cleanup;

    this.isSpeakingFlag = true;
    this.currentText = text;
    this.notify();

    synth.speak(utterance);
    return 'spoken';
  }

  public stopSpeaking() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.isSpeakingFlag = false;
    this.currentText = null;
    this.notify();
  }
}

export const speakerEngine = new SpeakerAudioEngine();
