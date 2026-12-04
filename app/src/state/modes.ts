/** Session modes from the URL: ?video=1 (clean screen recording) and ?debug=1 (demo controls). */
function flag(name: string): boolean {
  try {
    const q = new URLSearchParams(window.location.search).get(name);
    if (q === '1') sessionStorage.setItem(`railhop.${name}`, '1');
    if (q === '0') sessionStorage.removeItem(`railhop.${name}`);
    return sessionStorage.getItem(`railhop.${name}`) === '1';
  } catch {
    return new URLSearchParams(window.location.search).get(name) === '1';
  }
}

export const VIDEO = flag('video');
export const DEBUG = flag('debug') && !VIDEO;
