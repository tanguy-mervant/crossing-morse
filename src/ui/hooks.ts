import { useCallback, useEffect, useRef, useState } from 'react';
import { morseAudio } from '@/core/audio';
import { useSettingsStore } from '@/store/settingsStore';

/** Joue le code morse d'un texte avec les reglages courants du joueur. */
export function usePlayMorse(): (text: string) => Promise<void> {
  const volume = useSettingsStore((state) => state.volume);
  const charWpm = useSettingsStore((state) => state.charWpm);
  const effectiveWpm = useSettingsStore((state) => state.effectiveWpm);

  return useCallback(
    (text: string) => morseAudio.play(text, { volume, charWpm, effectiveWpm }),
    [volume, charWpm, effectiveWpm],
  );
}

/** Vrai pendant `duration` ms apres chaque changement de `token`. */
export function useFlash(token: number, duration = 420): boolean {
  const [active, setActive] = useState(false);
  const firstToken = useRef(token);

  useEffect(() => {
    if (token === firstToken.current) return;
    setActive(true);
    const timer = window.setTimeout(() => setActive(false), duration);
    return () => window.clearTimeout(timer);
  }, [token, duration]);

  return active;
}

/** Ecoute le clavier physique, en ignorant les champs de saisie. */
export function useKeyListener(
  handler: (event: KeyboardEvent) => void,
  enabled: boolean,
): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!enabled) return;
    const listener = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      handlerRef.current(event);
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [enabled]);
}

/** Meme principe, pour le relachement des touches. */
export function useKeyUpListener(handler: (event: KeyboardEvent) => void, enabled: boolean): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!enabled) return;
    const listener = (event: KeyboardEvent) => handlerRef.current(event);
    window.addEventListener('keyup', listener);
    return () => window.removeEventListener('keyup', listener);
  }, [enabled]);
}
