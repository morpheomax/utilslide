import { uid } from "./utils.js";

export const STORAGE_KEY = "rotadorConfig_v1";

export const DEFAULT_CONFIG = {
  durationSec: 600,               // 10 min
  animation: "fade",              // "fade" | "none"
  refreshOnSwitch: true,
  showClock: false,
  autoRefresh: { enabled: true, minutes: 30 },
  hardRefresh: { enabled: false, minutes: 60 },
  items: [
    { id: uid(), type: "web", title: "Reporte 1", url: "https://app.powerbi.com/view?r=REEMPLAZA_1" },
    { id: uid(), type: "web", title: "Reporte 2", url: "https://app.powerbi.com/view?r=REEMPLAZA_2" },
  ]
};

export let config = loadConfig();
export let running = false;
export let currentIdx = 0;
export let nextSwitchAt = Date.now() + (config.durationSec * 1000);

export function setRunning(v){ running = v; }
export function setCurrentIdx(v){ currentIdx = v; }
export function setNextSwitchAt(ts){ nextSwitchAt = ts; }

export function loadConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_CONFIG);
    const cfg = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_CONFIG),
      ...cfg,
      autoRefresh: { ...DEFAULT_CONFIG.autoRefresh, ...(cfg.autoRefresh || {}) },
      hardRefresh: { ...DEFAULT_CONFIG.hardRefresh, ...(cfg.hardRefresh || {}) },
      items: Array.isArray(cfg.items) ? cfg.items.slice(0,5) : []
    };
  } catch {
    return structuredClone(DEFAULT_CONFIG);
  }
}

export function saveConfig() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}
