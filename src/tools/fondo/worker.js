// Trabajador (Web Worker) que carga el modelo y le pasa las imágenes, para que
// la página no se quede parada mientras piensa.
//
// Mensajes que recibe:
//   { type: 'probe', options }   → { type: 'probe', backend, model, size, cached }
//   { type: 'load' }             → 'progress'... y luego { type: 'ready', backend } o { type: 'error' }
//   { type: 'run', id, pixels }  → { type: 'mask', id, mask, ms } o { type: 'failed', id }
// pixels: RGBA de SIZE×SIZE. mask: un byte por píxel (0 = fondo, 255 = lo que se queda).
// options: { cpu: true } fuerza el procesador (?cpu en la dirección, para probar).

import gpuWasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url';
import cpuWasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { MODELS, SIZE, MEAN, STD, isCached, loadModel } from './model.js';

let plan = null; // { backend: 'webgpu' | 'wasm', model: 'fp16' | 'fp32' }
let ort = null;
let session = null;
let loading = null;
let options = {};

// Con la tarjeta gráfica (WebGPU) si se puede: con shader-f16, el modelo de
// media precisión; sin él, el de precisión completa. Si no, con el procesador
// y el de media precisión (ONNX Runtime lo pasa a precisión completa por dentro).
async function choosePlan() {
  if (plan) return plan;
  if (!options.cpu) {
    try {
      const adapter = await navigator.gpu?.requestAdapter();
      if (adapter) {
        plan = { backend: 'webgpu', model: adapter.features.has('shader-f16') ? 'fp16' : 'fp32' };
        return plan;
      }
    } catch { /* sin WebGPU */ }
  }
  plan = { backend: 'wasm', model: 'fp16' };
  return plan;
}

async function loadRuntime(backend) {
  if (backend === 'webgpu') {
    ort = await import('onnxruntime-web/webgpu');
    ort.env.wasm.wasmPaths = { wasm: gpuWasmUrl };
  } else {
    ort = await import('onnxruntime-web/wasm');
    ort.env.wasm.wasmPaths = { wasm: cpuWasmUrl };
  }
  // Sin las cabeceras COOP/COEP (GitHub Pages no deja ponerlas) no hay hilos.
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
  ort.env.wasm.proxy = false;
  ort.env.logLevel = 'error';
}

function createSession(bytes, backend) {
  return ort.InferenceSession.create(new Uint8Array(bytes), {
    executionProviders: [backend],
    graphOptimizationLevel: 'all',
    logSeverityLevel: 3, // solo errores: sus avisos no le dicen nada a quien usa la página
  });
}

async function load() {
  const chosen = await choosePlan();
  const progress = (p) => self.postMessage({ type: 'progress', ...p });
  let bytes = await loadModel(MODELS[chosen.model], progress);
  progress({ stage: 'compile' });
  await loadRuntime(chosen.backend);
  try {
    session = await createSession(bytes, chosen.backend);
  } catch (err) {
    if (chosen.backend !== 'webgpu') throw err;
    // La tarjeta gráfica no ha podido con el modelo: se va con el procesador.
    console.warn('WebGPU no ha podido cargar el modelo; se usa el procesador.', err);
    plan = { backend: 'wasm', model: 'fp16' };
    self.postMessage({ type: 'probe', ...(await describe()) });
    if (chosen.model !== plan.model) bytes = await loadModel(MODELS[plan.model], progress);
    progress({ stage: 'compile' });
    await loadRuntime('wasm');
    session = await createSession(bytes, 'wasm');
  }
  bytes = null;
  self.postMessage({ type: 'ready', backend: plan.backend });
}

async function describe() {
  const chosen = await choosePlan();
  return { backend: chosen.backend, model: chosen.model, size: MODELS[chosen.model].size, cached: await isCached(MODELS[chosen.model]) };
}

// RGBA (0-255) → tensor [1, 3, SIZE, SIZE] normalizado.
function toTensor(pixels) {
  const area = SIZE * SIZE;
  const data = new Float32Array(3 * area);
  for (let c = 0; c < 3; c++) {
    const scale = 1 / (255 * STD[c]);
    const shift = MEAN[c] / STD[c];
    const offset = c * area;
    for (let i = 0; i < area; i++) data[offset + i] = pixels[i * 4 + c] * scale - shift;
  }
  return new ort.Tensor('float32', data, [1, 3, SIZE, SIZE]);
}

async function run(id, pixels) {
  const start = performance.now();
  const input = toTensor(pixels);
  // El modelo de rembg tiene más salidas (etapas intermedias): solo se pide la primera.
  const name = session.outputNames[0];
  const outputs = await session.run({ [session.inputNames[0]]: input }, [name]);
  const output = outputs[name];
  const values = await output.getData();
  input.dispose?.();
  output.dispose?.();
  // Como rembg: se estira de 0 a 1 entre el valor más bajo y el más alto.
  let low = Infinity;
  let high = -Infinity;
  for (let i = 0; i < values.length; i++) {
    if (values[i] < low) low = values[i];
    if (values[i] > high) high = values[i];
  }
  const range = high - low > 1e-3 ? high - low : 1;
  if (range === 1) low = 0;
  const mask = new Uint8ClampedArray(SIZE * SIZE);
  for (let i = 0; i < mask.length; i++) mask[i] = ((values[i] - low) / range) * 255 + 0.5;
  self.postMessage({ type: 'mask', id, mask, ms: performance.now() - start }, [mask.buffer]);
}

self.onmessage = async ({ data }) => {
  if (data.options) options = data.options;
  if (data.type === 'probe') {
    self.postMessage({ type: 'probe', ...(await describe()) });
  } else if (data.type === 'load') {
    loading ??= load().catch((err) => {
      loading = null;
      session = null;
      self.postMessage({ type: 'error', reason: err.reason || 'other', message: String(err.message || err) });
    });
  } else if (data.type === 'run') {
    try {
      await run(data.id, data.pixels);
    } catch (err) {
      console.error(err);
      self.postMessage({ type: 'failed', id: data.id, message: String(err.message || err) });
    }
  }
};
