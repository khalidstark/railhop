// Reduced motion: the system setting, or ?still=1 (used to capture the fallback stills).
export function reducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches || /[?&]still=1/.test(location.search);
}

export function webglOk(): boolean {
  try {
    if (/[?&]nogl=1/.test(location.search)) return false;
    return !!document.createElement("canvas").getContext("webgl2");
  } catch { return false; }
}
