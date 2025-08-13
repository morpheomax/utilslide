export function uid(){ return Math.random().toString(36).slice(2,10); }

export function bust(url){
  if (!url) return url;
  if (url.startsWith("data:")) return url; // no cache-busting para DataURL
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}_ts=${Date.now()}`;
}

export function pad(n){ return String(n).padStart(2, "0"); }

export function escapeHtml(s){ return (s||"").replace(/[&<>"']/g, m=>({ "&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;" }[m])); }
export function escapeAttr(s){ return escapeHtml(s); }

export function showToast(msg){
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add("show");
  setTimeout(()=> toast.classList.remove("show"), 1200);
}
