import { create } from 'zustand';

export type MapScene =
  | { kind: 'home' }
  | { kind: 'routes'; selected: 'walk' | 'bike' | 'shuttle' }
  | { kind: 'point'; id: string }
  | { kind: 'ride'; tripId: string; progressM: number }
  | { kind: 'mission'; missionId: string };

interface S {
  scene: MapScene;
  selectedPoint: string | null;
  setScene: (s: MapScene) => void;
  setSelectedPoint: (id: string | null) => void;
}

export const useMapScene = create<S>((set) => ({
  scene: { kind: 'home' },
  selectedPoint: null,
  setScene: (scene) => set({ scene }),
  setSelectedPoint: (selectedPoint) => set({ selectedPoint }),
}));
