// El modelo que quita el fondo: IS-Net "general use", de DIS (Xuebin Qin y
// otros, licencia Apache 2.0), en ONNX, desde Hugging Face. Se fija la revisión
// y la huella SHA-256 de cada archivo: si alguien lo cambiara, no se usaría.
//   https://github.com/xuebinqin/DIS
// El de precisión completa es el mismo archivo que publica rembg (MIT); el de
// media precisión es una conversión a fp16 de ese archivo (mitad de tamaño y,
// probado, casi el mismo resultado).

export const MODEL_SOURCE = 'https://github.com/xuebinqin/DIS';
const hf = (repo, revision, file) => `https://huggingface.co/${repo}/resolve/${revision}/${file}`;

export const MODELS = {
  // Media precisión: para el procesador y para tarjetas gráficas con shader-f16.
  fp16: {
    url: hf('Ko033/isnet-general-use-onnx', '5349b617911fd60c619b52f32e2b593517b78df3', 'onnx/model_fp16.onnx'),
    size: 88141111,
    sha256: '0857167263ad816d67c26852b99c2861e46a86c9a889527061a5eb2a6f90d32c',
  },
  // Precisión completa: para tarjetas gráficas sin shader-f16.
  fp32: {
    url: hf('BritishWerewolf/IS-Net', '9783722d9f964c0286a411e7e8e6fede947d5a53', 'onnx/model.onnx'),
    size: 178648008,
    sha256: '60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a',
  },
};

// Entrada del modelo: imagen RGB de 1024×1024 con cada canal en x / 255 - 0.5
// (como lo usa rembg). Salida: probabilidad (0-1) de que cada píxel se quede.
export const SIZE = 1024;
export const MEAN = [0.5, 0.5, 0.5];
export const STD = [1, 1, 1];

const CACHE = 'danibernaus-fondo-v2';

async function openCache() {
  try {
    return await caches.open(CACHE);
  } catch {
    return null; // sin Cache API (modo privado de algunos navegadores): se descarga cada vez
  }
}

async function sha256(buffer) {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function isCached(model) {
  const cache = await openCache();
  return Boolean(cache && (await cache.match(model.url)));
}

// Devuelve los bytes del modelo: del navegador si ya está guardado y, si no,
// de Hugging Face (avisando del progreso). Siempre comprueba la huella.
export async function loadModel(model, onProgress) {
  const cache = await openCache();
  const saved = cache && (await cache.match(model.url));
  if (saved) {
    onProgress({ stage: 'checking' });
    const buffer = await saved.arrayBuffer();
    if (buffer.byteLength === model.size && (await sha256(buffer)) === model.sha256) return buffer;
    await cache.delete(model.url); // estropeado: se vuelve a descargar
  }

  let response;
  try {
    response = await fetch(model.url, { mode: 'cors', credentials: 'omit' });
  } catch {
    throw Object.assign(new Error('network'), { reason: 'network' });
  }
  if (!response.ok || !response.body) throw Object.assign(new Error(`HTTP ${response.status}`), { reason: 'network' });

  const bytes = new Uint8Array(model.size);
  const reader = response.body.getReader();
  let done = 0;
  onProgress({ stage: 'download', done, total: model.size });
  for (;;) {
    let part;
    try {
      part = await reader.read();
    } catch {
      throw Object.assign(new Error('network'), { reason: 'network' });
    }
    if (part.done) break;
    if (done + part.value.length > model.size) throw Object.assign(new Error('size'), { reason: 'hash' });
    bytes.set(part.value, done);
    done += part.value.length;
    onProgress({ stage: 'download', done, total: model.size });
  }
  if (done !== model.size) throw Object.assign(new Error('size'), { reason: done ? 'network' : 'hash' });

  onProgress({ stage: 'checking' });
  if ((await sha256(bytes.buffer)) !== model.sha256) throw Object.assign(new Error('sha256'), { reason: 'hash' });

  if (cache) {
    try {
      await cache.put(model.url, new Response(bytes.buffer.slice(0), { headers: { 'Content-Type': 'application/octet-stream' } }));
    } catch { /* sin espacio: la próxima vez se vuelve a descargar */ }
  }
  return bytes.buffer;
}
