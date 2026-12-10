import { useEffect, useState } from 'preact/hooks';
import { loadSettings, saveSettings, type Settings } from './storage';
import { setSoundEnabled } from './sound';
import { setHapticsEnabled } from './platform';

let current: Settings = loadSettings();
const listeners = new Set<(s: Settings) => void>();

function apply(s: Settings) {
  setSoundEnabled(s.sound);
  setHapticsEnabled(s.haptics);
  document.documentElement.dataset.board = s.boardTheme;
}
apply(current);

export function getSettings() {
  return current;
}

export function updateSettings(patch: Partial<Settings>) {
  current = { ...current, ...patch };
  saveSettings(current);
  apply(current);
  for (const l of listeners) l(current);
}

export function useSettings(): Settings {
  const [s, set] = useState(current);
  useEffect(() => {
    listeners.add(set);
    return () => {
      listeners.delete(set);
    };
  }, []);
  return s;
}

export const BOARD_THEMES: { id: string; name: string; light: string; dark: string }[] = [
  { id: 'slate', name: 'Slate', light: '#e3e7ec', dark: '#8297a8' },
  { id: 'walnut', name: 'Walnut', light: '#eedcbc', dark: '#b18560' },
  { id: 'sage', name: 'Sage', light: '#e8ecd9', dark: '#8aa17a' },
  { id: 'ocean', name: 'Ocean', light: '#dbe8f2', dark: '#5f8fb4' },
  { id: 'rose', name: 'Rose', light: '#f2e4e4', dark: '#c08a92' },
  { id: 'night', name: 'Night', light: '#9aa3b0', dark: '#4a5361' },
];
