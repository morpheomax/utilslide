import { config, nextSwitchAt, setNextSwitchAt, currentIdx, } from "./state.js";
import { pad } from "./utils.js";
import { switchTo, rerenderCurrent } from "./viewer.js";

let dom = null;
let tTick = null, tSoft = null, tHard = null;

export function init(domRefs){
  dom = domRefs;
}

export function startTimers(){
  stopTimers();

  tTick = setInterval(() => {
    const rem = Math.max(0, nextSwitchAt - Date.now());
    const s = Math.ceil(rem / 1000);
    dom.countdown.textContent = `${pad(Math.floor(s/60))}:${pad(s%60)}`;

    // reloj
    dom.clockWrap.classList.toggle("hidden", !config.showClock);
    if (config.showClock) {
      const d = new Date();
      dom.clockNow.textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    if (rem <= 0) {
      const refresh = !!config.refreshOnSwitch;
      switchTo(currentIdx + 1, { refresh });
    }
  }, 250);

  if (config.autoRefresh.enabled) {
    tSoft = setInterval(() => {
      rerenderCurrent({ refresh: true });
    }, Math.max(1, config.autoRefresh.minutes) * 60 * 1000);
  }

  if (config.hardRefresh.enabled) {
    tHard = setInterval(() => {
      location.reload();
    }, Math.max(5, config.hardRefresh.minutes) * 60 * 1000);
  }
}

export function stopTimers(){
  clearInterval(tTick);  tTick = null;
  clearInterval(tSoft);  tSoft = null;
  clearInterval(tHard);  tHard = null;
}

/** Cuando se cambia la duración u otra config que afecta tiempo */
export function resetSwitchCountdown(){
  setNextSwitchAt(Date.now() + (config.durationSec * 1000));
}
