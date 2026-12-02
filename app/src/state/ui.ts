import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Mode = 'rider' | 'owner';

interface UIState {
  lang: 'en' | 'ar';
  onboarded: boolean;
  mode: Mode;
  demo: { active: boolean; step: number };
  toast: { id: number; text: string; tone: 'ok' | 'warn' | 'err' } | null;
  setLang: (l: 'en' | 'ar') => void;
  setOnboarded: (v: boolean) => void;
  setMode: (m: Mode) => void;
  setDemo: (d: { active: boolean; step: number }) => void;
  showToast: (text: string, tone?: 'ok' | 'warn' | 'err') => void;
  clearToast: () => void;
}

export const useUI = create<UIState>()(
  persist(
    (set) => ({
      lang: 'en',
      onboarded: false,
      mode: 'rider',
      demo: { active: false, step: 0 },
      toast: null,
      setLang: (lang) => set({ lang }),
      setOnboarded: (onboarded) => set({ onboarded }),
      setMode: (mode) => set({ mode }),
      setDemo: (demo) => set({ demo }),
      showToast: (text, tone = 'ok') => set({ toast: { id: Date.now(), text, tone } }),
      clearToast: () => set({ toast: null }),
    }),
    {
      name: 'railhop.ui.v1',
      partialize: (s) => ({ lang: s.lang, onboarded: s.onboarded, mode: s.mode, demo: s.demo }),
    },
  ),
);
