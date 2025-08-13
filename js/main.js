import { config, saveConfig, DEFAULT_CONFIG, STORAGE_KEY,
         setRunning, running, setCurrentIdx, currentIdx, setNextSwitchAt } from "./state.js";
import { uid, escapeHtml, escapeAttr, showToast } from "./utils.js";
import { readAndCompressImage } from "./image.js";
import * as viewer from "./viewer.js";
import * as timers from "./timers.js";

const dom = {
  navbar: document.getElementById("navbar"),
  stage: document.getElementById("stage"),
  layerA: document.getElementById("layerA"),
  layerB: document.getElementById("layerB"),
  badgeIndex: document.getElementById("badgeIndex"),
  badgeTitle: document.getElementById("badgeTitle"),
  countdown: document.getElementById("countdown"),
  clockWrap: document.getElementById("clock"),
  clockNow: document.getElementById("clockNow"),

  btnStart: document.getElementById("btnStart"),
  btnStop: document.getElementById("btnStop"),
  btnNext: document.getElementById("btnNext"),
  btnFullscreen: document.getElementById("btnFullscreen"),
  btnSettings: document.getElementById("btnSettings"),

  drawer: document.getElementById("drawer"),
  btnCloseDrawer: document.getElementById("btnCloseDrawer"),
  btnSave: document.getElementById("btnSave"),
  inpDuration: document.getElementById("inpDuration"),
  selAnim: document.getElementById("selAnim"),
  chkRefreshOnSwitch: document.getElementById("chkRefreshOnSwitch"),
  chkShowClock: document.getElementById("chkShowClock"),
  chkAutoRefresh: document.getElementById("chkAutoRefresh"),
  inpAutoRefreshMin: document.getElementById("inpAutoRefreshMin"),
  chkHardRefresh: document.getElementById("chkHardRefresh"),
  inpHardRefreshMin: document.getElementById("inpHardRefreshMin"),
  itemsList: document.getElementById("itemsList"),
  btnAddItem: document.getElementById("btnAddItem"),
  btnExport: document.getElementById("btnExport"),
  inpImport: document.getElementById("inpImport"),
  btnReset: document.getElementById("btnReset"),
};

viewer.init(dom);
timers.init(dom);

// ---------- UI: Drawer ----------
function openDrawer(){ dom.drawer.style.transform = "translateX(0%)"; syncFormFromConfig(); }
function closeDrawer(){ dom.drawer.style.transform = "translateX(100%)"; }

dom.btnSettings.addEventListener("click", openDrawer);
dom.btnCloseDrawer.addEventListener("click", closeDrawer);
dom.btnSave.addEventListener("click", () => { syncConfigFromForm(); saveConfig(); showToast("Guardado"); });

// ---------- UI: Start/Stop/Next/Fullscreen ----------
dom.btnStart.addEventListener("click", () => {
  if (!config.items.length) return alert("Agrega al menos 1 item.");
  setRunning(true);
  dom.btnStart.classList.add("hidden");
  dom.btnStop.classList.remove("hidden");
  viewer.switchTo(currentIdx, { refresh: true });
  timers.startTimers();
});

dom.btnStop.addEventListener("click", () => {
  setRunning(false);
  dom.btnStop.classList.add("hidden");
  dom.btnStart.classList.remove("hidden");
  timers.stopTimers();
});

dom.btnNext.addEventListener("click", () => {
  if (!config.items.length) return;
  viewer.switchTo(currentIdx + 1, { refresh: !!config.refreshOnSwitch });
});

dom.btnFullscreen.addEventListener("click", () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
  else document.exitFullscreen?.();
});
document.addEventListener("fullscreenchange", () => {
  const inFs = !!document.fullscreenElement;
  dom.navbar.style.display = inFs ? "none" : "";
});

// ---------- Settings: Sync UI <-> Config ----------
function syncFormFromConfig() {
  dom.inpDuration.value = config.durationSec;
  dom.selAnim.value = config.animation;
  dom.chkRefreshOnSwitch.checked = !!config.refreshOnSwitch;
  dom.chkShowClock.checked = !!config.showClock;
  dom.chkAutoRefresh.checked = !!config.autoRefresh.enabled;
  dom.inpAutoRefreshMin.value = config.autoRefresh.minutes;
  dom.chkHardRefresh.checked = !!config.hardRefresh.enabled;
  dom.inpHardRefreshMin.value = config.hardRefresh.minutes;
  dom.clockWrap.classList.toggle("hidden", !config.showClock);
  renderItemsList();
}

function syncConfigFromForm() {
  config.durationSec = Math.max(5, parseInt(dom.inpDuration.value || "600", 10));
  config.animation = dom.selAnim.value;
  config.refreshOnSwitch = !!dom.chkRefreshOnSwitch.checked;
  config.showClock = !!dom.chkShowClock.checked;
  config.autoRefresh.enabled = !!dom.chkAutoRefresh.checked;
  config.autoRefresh.minutes = Math.max(1, parseInt(dom.inpAutoRefreshMin.value || "30", 10));
  config.hardRefresh.enabled = !!dom.chkHardRefresh.checked;
  config.hardRefresh.minutes = Math.max(5, parseInt(dom.inpHardRefreshMin.value || "60", 10));
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  // Reinicia countdown con nueva duración
  setNextSwitchAt(Date.now() + (config.durationSec * 1000));
  if (running) timers.startTimers();
}
[
  dom.inpDuration, dom.selAnim, dom.chkRefreshOnSwitch, dom.chkShowClock,
  dom.chkAutoRefresh, dom.inpAutoRefreshMin, dom.chkHardRefresh, dom.inpHardRefreshMin
].forEach(el => el.addEventListener("change", syncConfigFromForm));

// ---------- Items list ----------
function renderItemsList() {
  dom.itemsList.innerHTML = "";
  config.items.forEach((it, idx) => {
    const row = document.createElement("div");
    row.className = "rounded-xl border border-neutral-800 p-3 bg-neutral-900/50";

    row.innerHTML = `
      <div class="flex items-center gap-2">
        <span class="text-xs text-neutral-400">${idx+1}.</span>
        <input data-k="title" value="${escapeHtml(it.title||"")}"
               class="flex-1 text-sm rounded bg-neutral-900 border border-neutral-800 px-2 py-1.5"
               placeholder="Título" />
        <select data-k="type"
                class="text-sm rounded bg-neutral-900 border border-neutral-800 px-2 py-1.5">
          <option value="web" ${it.type==="web"?"selected":""}>Web / Reporte</option>
          <option value="image-link" ${it.type==="image-link"?"selected":""}>Imagen (link)</option>
          <option value="image-file" ${it.type==="image-file"?"selected":""}>Imagen (subida)</option>
        </select>

        <button data-act="preview" class="text-xs px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700">Ver</button>
        <button data-act="up" class="text-xs px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700">↑</button>
        <button data-act="down" class="text-xs px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700">↓</button>
        <button data-act="del" class="text-xs px-2 py-1 rounded bg-rose-800 hover:bg-rose-700">Eliminar</button>
      </div>

      <div class="mt-2 grid grid-cols-4 gap-2 items-center">
        <label class="col-span-3 text-xs">
          URL
          <input data-k="url" value="${escapeAttr(it.url||"")}"
                 class="mt-1 w-full text-sm rounded bg-neutral-900 border border-neutral-800 px-2 py-1.5"
                 placeholder="https://... o dejar vacío si usarás archivo"/>
        </label>
        <label class="text-xs ${it.type==="image-file"?"":"opacity-50"}">
          Archivo
          <input data-k="file" type="file" accept="image/*"
                 class="mt-1 w-full text-sm rounded bg-neutral-900 border border-neutral-800 px-2 py-1.5" ${it.type==="image-file"?"":"disabled"}/>
        </label>
      </div>

      <div class="mt-2 text-[11px] text-neutral-400">
        ${it.type==="web" ? "Nota: algunos sitios no permiten ser embebidos (X-Frame-Options/CSP)." :
          "Sugerencia: usa imágenes ≤1920×1080 para no exceder el límite del storage."}
      </div>
    `;

    // inputs -> config
    row.querySelectorAll("[data-k]").forEach(input => {
      input.addEventListener("change", async () => {
        const k = input.getAttribute("data-k");
        if (k === "file") {
          const f = input.files?.[0];
          if (f) {
            const dataUrl = await readAndCompressImage(f, 1920, 1080, 0.85);
            it.type = "image-file";
            it.url = dataUrl;
            row.querySelector('[data-k="type"]').value = "image-file";
            row.querySelector('[data-k="url"]').value = it.url;
            localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
            // si el ítem es visible, re-render inmediato
            if (idx === currentIdx) viewer.rerenderCurrent({ refresh: true });
            showToast("Imagen cargada");
          }
        } else {
          it[k] = input.value;
          localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
          if ((k === "url" || k === "type" || k === "title") && idx === currentIdx) {
            viewer.rerenderCurrent({ refresh: true });
          }
        }
        // habilitar file según tipo
        if (k === "type") {
          const fileInput = row.querySelector('[data-k="file"]');
          (input.value === "image-file") ? fileInput.removeAttribute("disabled")
                                         : fileInput.setAttribute("disabled","true");
        }
      });
    });

    // acciones
    row.querySelectorAll("[data-act]").forEach(btn => {
      btn.addEventListener("click", () => {
        const act = btn.getAttribute("data-act");
        if (act === "up" && idx > 0) {
          [config.items[idx-1], config.items[idx]] = [config.items[idx], config.items[idx-1]];
        }
        if (act === "down" && idx < config.items.length-1) {
          [config.items[idx+1], config.items[idx]] = [config.items[idx], config.items[idx+1]];
        }
        if (act === "del") {
          config.items.splice(idx,1);
          if (currentIdx >= config.items.length) setCurrentIdx(0);
        }
        if (act === "preview") {
          setCurrentIdx(idx);
          viewer.rerenderCurrent({ refresh: true });
          timers.resetSwitchCountdown();
          viewer.updateBadges();
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
        renderItemsList();
      });
    });

    dom.itemsList.appendChild(row);
  });

  // límite 5
  dom.btnAddItem.disabled = config.items.length >= 5;
  dom.btnAddItem.classList.toggle("opacity-50", dom.btnAddItem.disabled);
}

dom.btnAddItem.addEventListener("click", () => {
  if (config.items.length >= 5) return;
  config.items.push({ id: uid(), type: "web", title: "Nuevo", url: "" });
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  renderItemsList();
});

// Import / Export / Reset
dom.btnExport.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(config, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "rotador_config.json";
  a.click();
});
dom.inpImport.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed.items) || parsed.items.length === 0) throw new Error("JSON inválido");
    // Backfill defaults + merge
    const def = structuredClone(DEFAULT_CONFIG);
    Object.assign(config, def, parsed);
    config.autoRefresh = { ...def.autoRefresh, ...(parsed.autoRefresh || {}) };
    config.hardRefresh = { ...def.hardRefresh, ...(parsed.hardRefresh || {}) };
    config.items = parsed.items.slice(0,5);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    syncFormFromConfig();
    showToast("Configuración importada");
  } catch {
    alert("No se pudo importar el JSON.");
  } finally {
    e.target.value = "";
  }
});
dom.btnReset.addEventListener("click", () => {
  if (!confirm("¿Restablecer a valores por defecto?")) return;
  const def = structuredClone(DEFAULT_CONFIG);
  Object.keys(config).forEach(k => delete config[k]);
  Object.assign(config, def);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  syncFormFromConfig();
  showToast("Restablecido");
});

// ---------- Init ----------
(function init(){
  syncFormFromConfig();
  viewer.updateBadges();
  dom.clockWrap.classList.toggle("hidden", !config.showClock);
  viewer.renderFirstIfAny();
})();
