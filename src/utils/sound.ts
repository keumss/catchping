import { Rarity } from '../types/teenieping';

let audioCtx: AudioContext | null = null;
let sharedVoiceAudio: HTMLAudioElement | null = null;
let voicePrimed = false;
let voiceSeqToken = 0;

// Tiny silent WAV (44 bytes header + 2 bytes silence) to unlock iOS Safari audio element synchronously
const SILENT_WAV =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

function getCtx(): AudioContext | null {
  try {
    if (typeof window === 'undefined') return null;
    if (!audioCtx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function getSharedVoiceAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null;
  if (!sharedVoiceAudio) {
    sharedVoiceAudio = new Audio();
    sharedVoiceAudio.preload = 'auto';
  }
  return sharedVoiceAudio;
}

/**
 * Call synchronously inside user click/tap handlers before async timers/animations
 * so iOS Safari and mobile browsers permit subsequent neural voice playback.
 */
export function primeVoicePlayer(): void {
  getCtx();
  const audio = getSharedVoiceAudio();
  if (!audio || voicePrimed) return;
  try {
    audio.muted = true;
    audio.src = SILENT_WAV;
    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        audio.pause();
        audio.currentTime = 0;
        audio.muted = false;
        voicePrimed = true;
      }).catch(() => {
        audio.muted = false;
      });
    } else {
      audio.muted = false;
      voicePrimed = true;
    }
  } catch {
    audio.muted = false;
  }
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  delay = 0,
  volume = 0.14,
  endFreq?: number,
) {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + duration);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  } catch {
    // Ignore audio errors on restricted devices
  }
}

export function playTap(enabled: boolean) {
  if (!enabled) return;
  playTone(680, 0.08, 'sine', 0, 0.09, 880);
}

export function playShake(enabled: boolean) {
  if (!enabled) return;
  for (let i = 0; i < 4; i++) {
    playTone(320 + i * 75, 0.09, 'triangle', i * 0.12, 0.1, 460 + i * 75);
  }
}

export function playCatch(rarity: Rarity, enabled: boolean) {
  if (!enabled) return;
  if (rarity === 'legend') {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((n, idx) => playTone(n, 0.28, 'triangle', idx * 0.075, 0.14));
  } else if (rarity === 'royal') {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => playTone(n, 0.24, 'triangle', idx * 0.085, 0.13));
  } else if (rarity === 'rare') {
    [440, 554.37, 659.25, 880].forEach((n, idx) => playTone(n, 0.18, 'sine', idx * 0.07, 0.12));
  } else {
    [523.25, 659.25, 783.99].forEach((n, idx) => playTone(n, 0.15, 'sine', idx * 0.07, 0.11));
  }
}

export function playPet(enabled: boolean) {
  if (!enabled) return;
  playTone(620, 0.11, 'sine', 0, 0.1, 920);
  playTone(880, 0.14, 'sine', 0.09, 0.1, 1180);
}

export function playSnack(enabled: boolean, isFavorite: boolean) {
  if (!enabled) return;
  playTone(520, 0.08, 'triangle', 0, 0.11, 740);
  playTone(660, 0.09, 'triangle', 0.09, 0.11, 880);
  if (isFavorite) {
    playTone(1046.5, 0.22, 'sine', 0.18, 0.13, 1318.5);
  }
}

export function playLevelUp(enabled: boolean) {
  if (!enabled) return;
  [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((n, i) => playTone(n, 0.2, 'triangle', i * 0.07, 0.14));
}

export function playCorrect(enabled: boolean) {
  if (!enabled) return;
  playTone(587.33, 0.12, 'sine', 0, 0.12);
  playTone(880, 0.2, 'sine', 0.1, 0.13);
}

export function playWrong(enabled: boolean) {
  if (!enabled) return;
  playTone(260, 0.18, 'sawtooth', 0, 0.06, 180);
}

export function playStamp(enabled: boolean) {
  if (!enabled) return;
  playTone(420, 0.09, 'square', 0, 0.06, 620);
  playTone(784, 0.2, 'triangle', 0.09, 0.13, 1046);
}

function stripEmojis(text: string): string {
  return text
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/[~!]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pickBestKoreanVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const koVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('ko'));
  if (koVoices.length === 0) return undefined;
  const preferred = ['sunhi', 'natural', 'google', 'sora', 'enhanced', 'yuna'];
  for (const key of preferred) {
    const found = koVoices.find((v) => v.name.toLowerCase().includes(key));
    if (found) return found;
  }
  return koVoices[0];
}

export function stopVoice(): void {
  voiceSeqToken += 1;
  try {
    const audio = getSharedVoiceAudio();
    if (audio) {
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      audio.currentTime = 0;
    }
  } catch {
    // ignore
  }
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore
  }
}

export const stopSpeaking = stopVoice;

export function speakKorean(text: string, enabled: boolean, onEnd?: () => void): void {
  if (!enabled) {
    onEnd?.();
    return;
  }
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onEnd?.();
      return;
    }
    window.speechSynthesis.cancel();
    const cleaned = stripEmojis(text);
    if (!cleaned) {
      onEnd?.();
      return;
    }
    const utter = new SpeechSynthesisUtterance(cleaned);
    utter.lang = 'ko-KR';
    utter.pitch = 1.04;
    utter.rate = 0.98;
    utter.volume = 1;
    const koVoice = pickBestKoreanVoice(window.speechSynthesis.getVoices());
    if (koVoice) {
      utter.voice = koVoice;
    }
    utter.onend = () => onEnd?.();
    utter.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utter);
  } catch {
    onEnd?.();
  }
}

/**
 * Play one or more pre-generated neural Korean MP3 clips sequentially.
 * Automatically cancels any previous playback and falls back to tuned Web Speech TTS
 * if audio files cannot be played (e.g. offline cache miss).
 */
export function playVoiceSequence(
  relativePaths: string[],
  enabled: boolean,
  fallbackText?: string,
  onEnd?: () => void,
): void {
  if (!enabled || relativePaths.length === 0) {
    onEnd?.();
    return;
  }

  stopVoice();
  const token = voiceSeqToken;
  const audio = getSharedVoiceAudio();
  if (!audio) {
    if (fallbackText) speakKorean(fallbackText, true, onEnd);
    else onEnd?.();
    return;
  }

  const base = import.meta.env.BASE_URL;
  let index = 0;

  const fallbackOrEnd = () => {
    if (token !== voiceSeqToken) return;
    audio.onended = null;
    audio.onerror = null;
    if (fallbackText) {
      speakKorean(fallbackText, true, onEnd);
    } else {
      onEnd?.();
    }
  };

  const playNext = () => {
    if (token !== voiceSeqToken) return;
    if (index >= relativePaths.length) {
      audio.onended = null;
      audio.onerror = null;
      onEnd?.();
      return;
    }
    const url = `${base}${relativePaths[index]}`;
    index += 1;
    audio.muted = false;
    audio.src = url;
    audio.currentTime = 0;
    audio.onended = () => playNext();
    audio.onerror = () => fallbackOrEnd();
    try {
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => fallbackOrEnd());
      }
    } catch {
      fallbackOrEnd();
    }
  };

  playNext();
}
