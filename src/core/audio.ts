import { toMorse, unitMs } from './morse';

export interface MorseTiming {
  /** Vitesse de formation d'un caractere, en mots/minute. Koch impose >= 15. */
  charWpm: number;
  /** Vitesse effective (Farnsworth) : allonge les silences entre caracteres. */
  effectiveWpm: number;
}

export interface MorsePlaybackOptions extends MorseTiming {
  /** Volume principal, de 0 a 1. */
  volume: number;
  /** Frequence de la porteuse, en Hz. */
  frequency?: number;
}

/** Un evenement de la piste : `on` = tonalite, `off` = silence. */
interface Slot {
  on: boolean;
  ms: number;
}

const DEFAULT_FREQUENCY = 620;
const RAMP_S = 0.005;

/**
 * Espacement Farnsworth : les silences entre caracteres sont dilates pour
 * descendre la vitesse globale sans ralentir les caracteres eux-memes.
 */
function farnsworthGapMs(timing: MorseTiming): number {
  const { charWpm, effectiveWpm } = timing;
  const unit = unitMs(charWpm);
  if (effectiveWpm >= charWpm) return unit * 3;
  // Repartition standard PARIS : 19 unites de silence pour 31 unites de mot.
  const totalDelayMs = (60000 * charWpm - 37200 * effectiveWpm) / (charWpm * effectiveWpm);
  const characterGapMs = (totalDelayMs * 3) / 19;
  return Math.max(unit * 3, characterGapMs);
}

/** Decoupe un texte en creneaux de tonalite et de silence. */
export function buildSlots(text: string, timing: MorseTiming): Slot[] {
  const unit = unitMs(timing.charWpm);
  const charGap = farnsworthGapMs(timing);
  const slots: Slot[] = [];
  const chars = text.toUpperCase().split('');

  chars.forEach((char, charIndex) => {
    const code = toMorse(char);
    if (!code) return;
    code.split('').forEach((symbol, symbolIndex) => {
      if (symbolIndex > 0) slots.push({ on: false, ms: unit });
      slots.push({ on: true, ms: symbol === '-' ? unit * 3 : unit });
    });
    if (charIndex < chars.length - 1) slots.push({ on: false, ms: charGap });
  });

  return slots;
}

export function slotsDurationMs(slots: readonly Slot[]): number {
  return slots.reduce((total, slot) => total + slot.ms, 0);
}

/**
 * Lecteur morse base sur la Web Audio API : pas de fichier audio, tout est
 * synthetise, ce qui permet de changer vitesse et volume a la volee.
 */
export class MorseAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private activeSources: OscillatorNode[] = [];
  private stopTimer: number | null = null;
  private tone: { oscillator: OscillatorNode; gain: GainNode } | null = null;
  private listeners = new Set<(playing: boolean) => void>();

  /** Doit etre appele depuis un geste utilisateur pour debloquer l'audio. */
  async unlock(): Promise<void> {
    const context = this.ensureContext();
    if (context.state === 'suspended') {
      await context.resume();
    }
  }

  private ensureContext(): AudioContext {
    if (!this.context) {
      const Ctor: typeof AudioContext =
        window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.context = new Ctor();
      this.master = this.context.createGain();
      this.master.gain.value = 1;
      this.master.connect(this.context.destination);
    }
    return this.context;
  }

  onPlayingChange(listener: (playing: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(playing: boolean): void {
    this.listeners.forEach((listener) => listener(playing));
  }

  /** Coupe immediatement toute lecture en cours. */
  stop(): void {
    if (this.stopTimer !== null) {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    this.activeSources.forEach((source) => {
      try {
        source.stop();
        source.disconnect();
      } catch {
        /* deja arrete */
      }
    });
    this.activeSources = [];
    this.emit(false);
  }

  /**
   * Joue le code morse de `text`. Resout quand la lecture est terminee
   * (ou immediatement interrompue par un nouvel appel).
   */
  async play(text: string, options: MorsePlaybackOptions): Promise<void> {
    const slots = buildSlots(text, options);
    if (slots.length === 0) return;

    await this.unlock();
    this.stop();

    const context = this.ensureContext();
    const master = this.master;
    if (!master) return;

    const frequency = options.frequency ?? DEFAULT_FREQUENCY;
    const peak = Math.max(0, Math.min(1, options.volume)) * 0.35;
    let cursor = context.currentTime + 0.06;

    slots.forEach((slot) => {
      const seconds = slot.ms / 1000;
      if (slot.on && peak > 0) {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0, cursor);
        gain.gain.linearRampToValueAtTime(peak, cursor + RAMP_S);
        gain.gain.setValueAtTime(peak, cursor + Math.max(RAMP_S, seconds - RAMP_S));
        gain.gain.linearRampToValueAtTime(0, cursor + seconds);
        oscillator.connect(gain);
        gain.connect(master);
        oscillator.start(cursor);
        oscillator.stop(cursor + seconds + 0.02);
        oscillator.onended = () => {
          gain.disconnect();
          this.activeSources = this.activeSources.filter((item) => item !== oscillator);
        };
        this.activeSources.push(oscillator);
      }
      cursor += seconds;
    });

    this.emit(true);
    const totalMs = slotsDurationMs(slots) + 120;

    await new Promise<void>((resolve) => {
      this.stopTimer = window.setTimeout(() => {
        this.stopTimer = null;
        this.emit(false);
        resolve();
      }, totalMs);
    });
  }

  /**
   * Tonalite continue, maintenue tant que le joueur appuie sur la touche morse.
   * Sans effet si une tonalite est deja en cours.
   */
  async startTone(volume: number, frequency = DEFAULT_FREQUENCY): Promise<void> {
    if (this.tone) return;
    await this.unlock();
    const context = this.ensureContext();
    const master = this.master;
    if (!master) return;

    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const peak = Math.max(0, Math.min(1, volume)) * 0.35;
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, context.currentTime);
    gain.gain.linearRampToValueAtTime(peak, context.currentTime + RAMP_S);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start();
    this.tone = { oscillator, gain };
  }

  /** Coupe la tonalite continue. */
  stopTone(): void {
    const tone = this.tone;
    if (!tone || !this.context) return;
    this.tone = null;
    const end = this.context.currentTime + RAMP_S;
    tone.gain.gain.cancelScheduledValues(this.context.currentTime);
    tone.gain.gain.setValueAtTime(tone.gain.gain.value, this.context.currentTime);
    tone.gain.gain.linearRampToValueAtTime(0, end);
    tone.oscillator.stop(end + 0.02);
    tone.oscillator.onended = () => tone.gain.disconnect();
  }

  /** Bip court de retour d'interface (bonne ou mauvaise reponse). */
  async blip(kind: 'ok' | 'error', volume: number): Promise<void> {
    await this.unlock();
    const context = this.ensureContext();
    const master = this.master;
    if (!master || volume <= 0) return;

    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime;
    const peak = Math.max(0, Math.min(1, volume)) * 0.22;

    oscillator.type = kind === 'ok' ? 'triangle' : 'sawtooth';
    oscillator.frequency.setValueAtTime(kind === 'ok' ? 660 : 220, start);
    oscillator.frequency.linearRampToValueAtTime(kind === 'ok' ? 990 : 150, start + 0.12);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(peak, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);

    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(start);
    oscillator.stop(start + 0.18);
  }
}

export const morseAudio = new MorseAudio();
