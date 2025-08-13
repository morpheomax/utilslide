import { config, setCurrentIdx, setNextSwitchAt, currentIdx as idxRef } from "./state.js";
import { bust } from "./utils.js";

let dom = null;
let showingA = true;

export function init(domRefs){
  dom = domRefs;
}

/** Renderiza un item en una capa dada (A/B) */
export function renderItemToLayer(item, layer, { refresh=false } = {}) {
  layer.innerHTML = "";
  if (!item) return;

  if (item.type === "web") {
    const iframe = document.createElement("iframe");
    iframe.allowFullscreen = true;
    iframe.src = refresh ? bust(item.url) : item.url;
    layer.appendChild(iframe);
  } else if (item.type === "image-link" || item.type === "image-file") {
    const img = document.createElement("img");
    img.alt = item.title || "Imagen";
    if (refresh && item.url && item.url.startsWith("data:")) {
      img.src = "";
      requestAnimationFrame(() => { img.src = item.url; });
    } else {
      img.src = refresh ? bust(item.url) : item.url;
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

/** Cambia al índice especificado, con animación y refresh opcional */
export function switchTo(index, { refresh=false } = {}) {
  if (!config.items.length) return;

  const total = config.items.length;
  const nextIdx = ((index % total) + total) % total;
  setCurrentIdx(nextIdx);

  const nextItem = config.items[nextIdx];
  const hidden = showingA ? dom.layerB : dom.layerA;
  const visible = showingA ? dom.layerA : dom.layerB;

  renderItemToLayer(nextItem, hidden, { refresh });

  if (config.animation === "fade") {
    hidden.style.opacity = 0;
    hidden.style.pointerEvents = "none";
    requestAnimationFrame(() => {
      hidden.style.opacity = 1;
      visible.style.opacity = 0;
      setTimeout(() => {
        visible.style.pointerEvents = "none";
        hidden.style.pointerEvents = "auto";
        showingA = !showingA;
      }, 450);
    });
  } else {
    hidden.style.opacity = 1;
    visible.style.opacity = 0;
    visible.style.pointerEvents = "none";
    hidden.style.pointerEvents = "auto";
    showingA = !showingA;
  }

  setNextSwitchAt(Date.now() + (config.durationSec * 1000));
  updateBadges();
}

/** Actualiza badges (posición/título) */
export function updateBadges() {
  const total = config.items.length || 1;
  dom.badgeIndex.textContent = `${idxRef + 1}/${total}`;
  dom.badgeTitle.textContent = config.items[idxRef]?.title || "—";
}

/** Re-renderiza el item visible (por ejemplo tras editarlo) */
export function rerenderCurrent({ refresh=false } = {}) {
  if (!config.items.length) return;
  const active = showingA ? dom.layerA : dom.layerB;
  renderItemToLayer(config.items[idxRef], active, { refresh });
}

/** Render inicial si hay ítems y aún no se ejecuta el rotador */
export function renderFirstIfAny() {
  if (config.items.length) {
    renderItemToLayer(config.items[0], dom.layerA, { refresh: true });
  }
}
