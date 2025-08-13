// ==================== Config & Storage ====================
const STORAGE_KEY = "rotadorConfig_v1";

const DEFAULT_CONFIG = {
  durationSec: 600,               // Alternar cada 10 minutos
  animation: "fade",              // "fade" | "none"
  refreshOnSwitch: true,          // Refrescar al cambiar (cache-busting)
  showClock: false,
  autoRefresh: { enabled: true, minutes: 30 }, // Soft (reinyecta src/imagen)
  hardRefresh: { enabled: false, minutes: 60 },// Hard (location.reload)
  items: [
    { id: uid(), type: "web",   title: "Reporte 1", url: "https://app.powerbi.com/view?r=REEMPLAZA_1" },
    { id: uid(), type: "web",   title: "Reporte 2", url: "https://app.powerbi.com/view?r=REEMPLAZA_2" },
  ]
};

function loadConfig() {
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
function saveConfig() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  showToast("Guardado");
}

// ==================== State ====================
let config = loadConfig();
let running = false;
let currentIdx = 0;
let timerTick = null, timerAutoRefresh = null, timerHardRefresh = null;
let nextSwitchAt = Date.now() + (config.durationSec*1000);

// DOM refs
const nav = document.getElementById("navbar");
const stage = document.getElementById("stage");
const layerA = document.getElementById("layerA");
const layerB = document.getElementById("layerB");
const badgeIndex = document.getElementById("badgeIndex");
const badgeTitle = document.getElementById("badgeTitle");
const countdown = document.getElementById("countdown");
const clockWrap = document.getElementById("clock");
const clockNow = document.getElementById("clockNow");

const btnStart = document.getElementById("btnStart");
const btnStop = document.getElementById("btnStop");
const btnNext = document.getElementById("btnNext");
const btnFullscreen = document.getElementById("btnFullscreen");
const btnSettings = document.getElementById("btnSettings");

const drawer = document.getElementById("drawer");
const btnCloseDrawer = document.getElementById("btnCloseDrawer");
const btnSave = document.getElementById("btnSave");
const inpDuration = document.getElementById("inpDuration");
const selAnim = document.getElementById("selAnim");
const chkRefreshOnSwitch = document.getElementById("chkRefreshOnSwitch");
const chkShowClock = document.getElementById("chkShowClock");
const chkAutoRefresh = document.getElementById("chkAutoRefresh");
const inpAutoRefreshMin = document.getElementById("inpAutoRefreshMin");
const chkHardRefresh = document.getElementById("chkHardRefresh");
const inpHardRefreshMin = document.getElementById("inpHardRefreshMin");
const itemsList = document.getElementById("itemsList");
const btnAddItem = document.getElementById("btnAddItem");
const btnExport = document.getElementById("btnExport");
const inpImport = document.getElementById("inpImport");
const btnReset = document.getElementById("btnReset");
const toast = document.getElementById("toast");

// ==================== Utils ====================
function uid(){ return Math.random().toString(36).slice(2,10); }
function bust(url){
  if (!url) return url;
  if (url.startsWith("data:")) return url; // DataURL: no se bustean con querystring
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}_ts=${Date.now()}`;
}
function isImageType(type){ return type === "image-link" || type === "image-file"; }
function pad(n){ return String(n).padStart(2, "0"); }
function setOpacity(el, v){ el.style.opacity = v; }
function setPointerEvents(el, on){ el.style.pointerEvents = on ? "auto" : "none"; }
function showToast(msg){
  toast.textContent = msg;
  toast.classList.add("show");
  setTimeout(()=> toast.classList.remove("show"), 1200);
}

// ==================== Viewer ====================
let showingA = true;

function renderItemToLayer(item, layer, opts = { refresh: false }) {
  layer.innerHTML = "";
  if (!item) return;

  if (item.type === "web") {
    const iframe = document.createElement("iframe");
    iframe.allowFullscreen = true;
    iframe.src = opts.refresh ? bust(item.url) : item.url;
    layer.appendChild(iframe);
  } else if (item.type === "image-link" || item.type === "image-file") {
    const img = document.createElement("img");
    img.alt = item.title || "Imagen";
    if (opts.refresh && item.url && item.url.startsWith("data:")) {
      // Forzar reload de DataURL
      img.src = ""; // reset
      requestAnimationFrame(() => { img.src = item.url; });
    } else {
      img.src = opts.refresh ? bust(item.url) : item.url;
    }
    img.style.objectFit = "contain";
    layer.appendChild(img);
  } else {
    const div = document.createElement("div");
    div.className = "w-full h-full flex items-center justify-center";
    div.textContent = "Tipo no soportado";
    layer.appendChild(div);
  }
}

function updateBadges() {
  const total = config.items.length || 1;
  badgeIndex.textContent = `${currentIdx + 1}/${total}`;
  badgeTitle.textContent = config.items[currentIdx]?.title || "—";
}

function switchTo(idx, { refresh = false } = {}) {
  if (!config.items.length) return;
  currentIdx = ((idx % config.items.length) + config.items.length) % config.items.length;

  const nextItem = config.items[currentIdx];

  const hidden = showingA ? layerB : layerA;
  const visible = showingA ? layerA : layerB;

  renderItemToLayer(nextItem, hidden, { refresh });

  if (config.animation === "fade") {
    setOpacity(hidden, 0);
    setPointerEvents(hidden, false);
    requestAnimationFrame(() => {
      setOpacity(hidden, 1);
      setOpacity(visible, 0);
      setTimeout(() => {
        setPointerEvents(visible, false);
        setPointerEvents(hidden, true);
        showingA = !showingA;
      }, 450);
    });
  } else {
    hidden.style.opacity = 1;
    visible.style.opacity = 0;
    setPointerEvents(visible, false);
    setPointerEvents(hidden, true);
    showingA = !showingA;
  }

  nextSwitchAt = Date.now() + (config.durationSec * 1000);
  updateBadges();
}

// Re-render si el ítem editado está visible
function rerenderIfVisible(idx, { refresh=false } = {}) {
  if (!config.items.length) return;
  if (running) {
    if (idx === currentIdx) {
      const activeLayer = showingA ? layerA : layerB;
      renderItemToLayer(config.items[idx], activeLayer, { refresh });
    }
  } else {
    // Si no está corriendo y es el primero, muéstralo en capa A
    if (idx === 0) renderItemToLayer(config.items[0], layerA, { refresh: true });
  }
}

// ==================== Timers ====================
function startTimers() {
  stopTimers();

  timerTick = setInterval(() => {
    const rem = Math.max(0, nextSwitchAt - Date.now());
    const s = Math.ceil(rem / 1000);
    countdown.textContent = `${pad(Math.floor(s/60))}:${pad(s%60)}`;

    if (config.showClock) {
      const d = new Date();
      clockNow.textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    if (rem <= 0) {
      const refresh = !!config.refreshOnSwitch;
      switchTo(currentIdx + 1, { refresh });
    }
  }, 250);

  if (config.autoRefresh.enabled) {
    timerAutoRefresh = setInterval(() => {
      const curItem = config.items[currentIdx];
      const activeLayer = showingA ? layerA : layerB;
      renderItemToLayer(curItem, activeLayer, { refresh: true });
    }, Math.max(1, config.autoRefresh.minutes) * 60 * 1000);
  }

  if (config.hardRefresh.enabled) {
    timerHardRefresh = setInterval(() => {
      location.reload();
    }, Math.max(5, config.hardRefresh.minutes) * 60 * 1000);
  }
}

function stopTimers() {
  clearInterval(timerTick); timerTick = null;
  clearInterval(timerAutoRefresh); timerAutoRefresh = null;
  clearInterval(timerHardRefresh); timerHardRefresh = null;
}

// ==================== Controls ====================
btnStart.addEventListener("click", () => {
  if (!config.items.length) return alert("Agrega al menos 1 item.");
  running = true;
  btnStart.classList.add("hidden");
  btnStop.classList.remove("hidden");
  switchTo(currentIdx, { refresh: true });
  startTimers();
});
btnStop.addEventListener("click", () => {
  running = false;
  btnStop.classList.add("hidden");
  btnStart.classList.remove("hidden");
  stopTimers();
});
btnNext.addEventListener("click", () => {
  if (!config.items.length) return;
  const refresh = !!config.refreshOnSwitch;
  switchTo(currentIdx + 1, { refresh });
});
btnFullscreen.addEventListener("click", () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
  else document.exitFullscreen?.();
});
document.addEventListener("fullscreenchange", () => {
  const inFs = !!document.fullscreenElement;
  nav.style.display = inFs ? "none" : "";
});

btnSettings.addEventListener("click", openDrawer);
btnCloseDrawer.addEventListener("click", closeDrawer);
btnSave.addEventListener("click", () => { syncConfigFromForm(); saveConfig(); });

// Drawer open/close
function openDrawer(){ drawer.style.transform = "translateX(0%)"; syncFormFromConfig(); }
function closeDrawer(){ drawer.style.transform = "translateX(100%)"; }

// ==================== Settings Form ====================
function syncFormFromConfig() {
  inpDuration.value = config.durationSec;
  selAnim.value = config.animation;
  chkRefreshOnSwitch.checked = !!config.refreshOnSwitch;
  chkShowClock.checked = !!config.showClock;
  chkAutoRefresh.checked = !!config.autoRefresh.enabled;
  inpAutoRefreshMin.value = config.autoRefresh.minutes;
  chkHardRefresh.checked = !!config.hardRefresh.enabled;
  inpHardRefreshMin.value = config.hardRefresh.minutes;
  clockWrap.classList.toggle("hidden", !config.showClock);
  renderItemsList();
}
function syncConfigFromForm() {
  config.durationSec = Math.max(5, parseInt(inpDuration.value || "600", 10));
  config.animation = selAnim.value;
  config.refreshOnSwitch = !!chkRefreshOnSwitch.checked;
  config.showClock = !!chkShowClock.checked;
  config.autoRefresh.enabled = !!chkAutoRefresh.checked;
  config.autoRefresh.minutes = Math.max(1, parseInt(inpAutoRefreshMin.value || "30", 10));
  config.hardRefresh.enabled = !!chkHardRefresh.checked;
  config.hardRefresh.minutes = Math.max(5, parseInt(inpHardRefreshMin.value || "60", 10));
  clockWrap.classList.toggle("hidden", !config.showClock);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config)); // guarda silencioso
}

// Render de items con controles
function renderItemsList() {
  itemsList.innerHTML = "";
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

    // Wire up inputs
    row.querySelectorAll("[data-k]").forEach(input => {
      input.addEventListener("change", async () => {
        const k = input.getAttribute("data-k");
        if (k === "file") {
          const f = input.files?.[0];
          if (f) {
            // Convertimos y guardamos DataURL; set tipo automáticamente
            const dataUrl = await readAndCompressImage(f, 1920, 1080, 0.85);
            it.type = "image-file";
            it.url = dataUrl;
            row.querySelector('[data-k="type"]').value = "image-file";
            row.querySelector('[data-k="url"]').value = it.url;
            localStorage.setItem(STORAGE_KEY, JSON.stringify(config)); // guarda silencioso
            rerenderIfVisible(idx, { refresh: true });
            showToast("Imagen cargada");
          }
        } else {
          it[k] = input.value;
          localStorage.setItem(STORAGE_KEY, JSON.stringify(config)); // guarda silencioso
          if ((k === "url" || k === "type" || k === "title") && idx === currentIdx) {
            rerenderIfVisible(idx, { refresh: true });
          }
        }

        // habilita/deshabilita file según tipo
        if (k === "type") {
          const fileInput = row.querySelector('[data-k="file"]');
          if (input.value === "image-file") {
            fileInput.removeAttribute("disabled");
            row.querySelector('[data-k="url"]').placeholder = "(se usará el archivo subido si no pones URL)";
          } else {
            fileInput.setAttribute("disabled", "true");
          }
        }
      });
    });

    // Acciones
    row.querySelectorAll("[data-act]").forEach(btn => {
      btn.addEventListener("click", () => {
        const act = btn.getAttribute("data-act");
        if (act === "up" && idx > 0) {
          const tmp = config.items[idx-1]; config.items[idx-1] = config.items[idx]; config.items[idx] = tmp;
        }
        if (act === "down" && idx < config.items.length-1) {
          const tmp = config.items[idx+1]; config.items[idx+1] = config.items[idx]; config.items[idx] = tmp;
        }
        if (act === "del") {
          config.items.splice(idx,1);
          if (currentIdx >= config.items.length) currentIdx = 0;
        }
        if (act === "preview") {
          // Muestra este ítem inmediatamente
          currentIdx = idx;
          rerenderIfVisible(idx, { refresh: true });
          if (running) {
            // reajusta el temporizador de cambio
            nextSwitchAt = Date.now() + (config.durationSec * 1000);
            updateBadges();
          } else {
            updateBadges();
          }
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
        renderItemsList();
      });
    });

    itemsList.appendChild(row);
  });

  // límite 5
  btnAddItem.disabled = config.items.length >= 5;
  btnAddItem.classList.toggle("opacity-50", btnAddItem.disabled);
}

btnAddItem.addEventListener("click", () => {
  if (config.items.length >= 5) return;
  config.items.push({ id: uid(), type: "web", title: "Nuevo", url: "" });
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  renderItemsList();
});

// Import / Export / Reset
btnExport.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(config, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "rotador_config.json";
  a.click();
});
inpImport.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed.items) || parsed.items.length === 0) throw new Error("JSON inválido");
    config = loadConfig();
    config = { ...config, ...parsed };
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
btnReset.addEventListener("click", () => {
  if (!confirm("¿Restablecer a valores por defecto?")) return;
  config = structuredClone(DEFAULT_CONFIG);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  syncFormFromConfig();
  showToast("Restablecido");
});

// ==================== Image utils ====================
function readAndCompressImage(file, maxW=1920, maxH=1080, quality=0.85) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const { canvas, ctx, w, h } = fitToCanvas(img, maxW, maxH);
        ctx.drawImage(img, 0, 0, w, h);
        try {
          // Mantener PNG si viene PNG (transparencia); usar JPEG para el resto
          const mime = (file.type && file.type.toLowerCase().startsWith("image/png")) ? "image/png" : "image/jpeg";
          const dataUrl = mime === "image/png" ? canvas.toDataURL("image/png")
                                               : canvas.toDataURL("image/jpeg", quality);
          resolve(dataUrl);
        } catch (e) { reject(e); }
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
function fitToCanvas(img, maxW=1920, maxH=1080) {
  let w = img.naturalWidth, h = img.naturalHeight;
  const ratio = Math.min(maxW/w, maxH/h, 1);
  w = Math.floor(w * ratio); h = Math.floor(h * ratio);
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#111"; ctx.fillRect(0,0,w,h);
  return { canvas, ctx, w, h };
}

// ==================== Helpers ====================
function escapeHtml(s){ return (s||"").replace(/[&<>"']/g, m=>({ "&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;" }[m])); }
function escapeAttr(s){ return escapeHtml(s); }

// ==================== Init ====================
(function init(){
  syncFormFromConfig();
  updateBadges();
  clockWrap.classList.toggle("hidden", !config.showClock);

  if (config.items.length) {
    renderItemToLayer(config.items[0], layerA, { refresh: true });
  }
})();
