const KEY = 'shanghai-explorer:v2';
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
/** Browser storage can be missing or blocked, so the game must run without it. */
export const load = () => { const v2 = read(KEY); if (v2) return v2; const v1 = read('shanghai-explorer:v1'); return v1?.settings ? { settings: v1.settings } : {}; }; // the prototype block's finds don't carry over
export const save = (data) => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* play on without saving */ } };
