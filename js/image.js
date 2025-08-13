export async function readAndCompressImage(file, maxW=1920, maxH=1080, quality=0.85) {
  const dataUrl = await fileToDataURL(file);
  const img = await loadImage(dataUrl);
  const { canvas, ctx, w, h } = fitToCanvas(img, maxW, maxH);

  ctx.drawImage(img, 0, 0, w, h);

  // Mantener PNG si hay transparencia; caso contrario JPEG
  const isPng = (file.type && file.type.toLowerCase().startsWith("image/png"));
  const out = isPng ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", quality);
  return out;
}

export function fitToCanvas(img, maxW=1920, maxH=1080) {
  let w = img.naturalWidth, h = img.naturalHeight;
  const ratio = Math.min(maxW/w, maxH/h, 1);
  w = Math.floor(w * ratio); h = Math.floor(h * ratio);
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#111"; ctx.fillRect(0,0,w,h);
  return { canvas, ctx, w, h };
}

function fileToDataURL(file){
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

function loadImage(src){
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
