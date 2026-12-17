// Trabajador (Web Worker) que carga Whisper y transcribe, para que la página no
// se quede parada mientras piensa.
//
// Mensajes que recibe:
//   { type: 'probe', options }                  → { type: 'probe', backend }
//   { type: 'load', model }                     → 'progress'... y luego { type: 'ready', model, backend } o { type: 'error', model, reason, message }
//   { type: 'run', id, model, audio, language } → 'detected', 'position', 'partial'... y luego { type: 'done', id, ... } o { type: 'failed', id, message }
// audio: Float32Array a 16 kHz y un solo canal. language: código ('es', 'en'...) o null para detectarlo.
// options: { cpu: true } fuerza el procesador (?cpu en la dirección, para probar).

import { pipeline, env, Tensor, WhisperTextStreamer } from '@huggingface/transformers';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url';
import { MODELS, SAMPLE_RATE, planOf } from './models.js';

env.allowLocalModels = false;
// ONNX Runtime desde la propia web (Transformers.js lo bajaría de jsDelivr).
env.backends.onnx.wasm.wasmPaths = { wasm: wasmUrl };
// Sin las cabeceras COOP/COEP (GitHub Pages no deja ponerlas) no hay hilos.
env.backends.onnx.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
env.backends.onnx.setLogLevel?.('error');

const WINDOW = 30; // segundos que oye Whisper de una vez
const STRIDE = 5; // solape entre trozos, a cada lado (como el pipeline de Transformers.js)

let options = {};
let backend = null; // 'webgpu' | 'wasm'
let choosing = null;
const loaded = new Map(); // modelo → promesa del pipeline

// Con la tarjeta gráfica (WebGPU) si se puede; si no, con el procesador.
function chooseBackend() {
  choosing ??= (async () => {
    backend = 'wasm';
    if (!options.cpu) {
      try {
        if (await navigator.gpu?.requestAdapter()) backend = 'webgpu';
      } catch { /* sin WebGPU */ }
    }
  })();
  return choosing.then(() => backend);
}

// Progreso de la descarga: Transformers.js avisa archivo por archivo; se suman.
function progressReporter(model) {
  const files = new Map();
  let last = 0;
  return (p) => {
    if (p.status === 'initiate') {
      if (!files.has(p.file)) files.set(p.file, { loaded: 0, total: 0 });
    } else if (p.status === 'progress' || p.status === 'done') {
      const prev = files.get(p.file) || { loaded: 0, total: 0 };
      const total = p.total || prev.total;
      files.set(p.file, { loaded: p.status === 'done' ? total || prev.loaded : p.loaded, total });
    } else {
      return;
    }
    const now = performance.now();
    if (p.status === 'progress' && now - last < 120) return;
    last = now;
    let done = 0;
    for (const f of files.values()) done += f.loaded;
    self.postMessage({ type: 'progress', model, done });
  };
}

async function create(model, device) {
  const { repo, revision } = MODELS[model];
  return pipeline('automatic-speech-recognition', repo, {
    revision,
    device,
    dtype: planOf(model, device).dtype,
    progress_callback: progressReporter(model),
  });
}

async function load(model) {
  // Solo un modelo a la vez en memoria (el preciso ocupa bastante).
  for (const [other, promise] of loaded) {
    if (other === model) continue;
    loaded.delete(other);
    promise.then((pipe) => pipe?.dispose()).catch(() => {});
  }
  const device = await chooseBackend();
  try {
    return await create(model, device);
  } catch (err) {
    if (device !== 'webgpu' || isNetwork(err)) throw err;
    // La tarjeta gráfica no ha podido con el modelo: se va con el procesador.
    console.warn('WebGPU no ha podido cargar el modelo; se usa el procesador.', err);
    backend = 'wasm';
    self.postMessage({ type: 'probe', backend });
    return create(model, 'wasm');
  }
}

function isNetwork(err) {
  return /fetch|network|load failed|status|Could not locate/i.test(String(err?.message || err));
}

function ensure(model) {
  if (!loaded.has(model)) {
    // Si mientras carga se pide otro, este se suelta y ya no se avisa de él.
    const current = () => loaded.get(model) === promise;
    const promise = load(model).then(
      (pipe) => {
        if (current()) self.postMessage({ type: 'ready', model, backend });
        return pipe;
      },
      (err) => {
        if (!current()) return null;
        loaded.delete(model);
        console.error(err);
        self.postMessage({ type: 'error', model, reason: isNetwork(err) ? 'network' : 'other', message: String(err?.message || err) });
        return null;
      },
    );
    loaded.set(model, promise);
  }
  return loaded.get(model);
}

// Idioma más probable del principio del audio: un paso del decodificador con
// solo <|startoftranscript|>, y el token de idioma con más puntuación.
async function detectLanguage(model, features) {
  const config = model.generation_config;
  const output = await model({
    input_features: features,
    decoder_input_ids: new Tensor('int64', BigInt64Array.of(BigInt(config.decoder_start_token_id)), [1, 1]),
  });
  const logits = output.logits.data;
  const offset = logits.length - output.logits.dims.at(-1);
  let best = null;
  let bestScore = -Infinity;
  for (const [token, id] of Object.entries(config.lang_to_id)) {
    if (logits[offset + id] > bestScore) {
      bestScore = logits[offset + id];
      best = token.slice(2, -2); // '<|es|>' → 'es'
    }
  }
  return best;
}

// Como el pipeline de Transformers.js con chunk_length_s (trozos de 30 s que se
// solapan 5 s y luego se juntan), pero trozo a trozo, avisando del progreso y
// del texto que ya está.
async function transcribe(pipe, id, audio, language) {
  const { processor, model, tokenizer } = pipe;
  const fe = processor.feature_extractor.config;
  const timePrecision = fe.chunk_length / model.config.max_source_positions;
  const window = SAMPLE_RATE * WINDOW;
  const stride = SAMPLE_RATE * STRIDE;
  const duration = audio.length / SAMPLE_RATE;
  const start = performance.now();

  const pieces = [];
  for (let offset = 0; ; offset += window - 2 * stride) {
    const end = offset + window;
    pieces.push({ offset, end: Math.min(end, audio.length), first: offset === 0, last: end >= audio.length });
    if (end >= audio.length) break;
  }

  const done = [];
  for (const piece of pieces) {
    const sub = audio.subarray(piece.offset, piece.end);
    const { input_features } = await processor(sub);
    if (!language) {
      language = await detectLanguage(model, input_features);
      self.postMessage({ type: 'detected', id, language });
    }
    const pieceStart = piece.offset / SAMPLE_RATE;
    const streamer = new WhisperTextStreamer(tokenizer, {
      skip_prompt: true,
      time_precision: timePrecision,
      on_chunk_end: (time) => self.postMessage({ type: 'position', id, time: Math.min(duration, pieceStart + time) }),
    });
    const output = await model.generate({
      inputs: input_features,
      language,
      task: 'transcribe',
      return_timestamps: true,
      num_frames: Math.floor(sub.length / fe.hop_length),
      streamer,
    });
    done.push({
      tokens: output[0].tolist(),
      stride: [sub.length / SAMPLE_RATE, piece.first ? 0 : STRIDE, piece.last ? 0 : STRIDE],
    });
    const [, { chunks }] = tokenizer._decode_asr(done, { time_precision: timePrecision, return_timestamps: true, force_full_sequences: false });
    const segments = chunks.map((c) => ({ start: c.timestamp[0], end: c.timestamp[1], text: c.text }));
    if (piece.last) {
      self.postMessage({ type: 'done', id, segments, language, ms: performance.now() - start });
    } else {
      self.postMessage({ type: 'partial', id, segments, position: (piece.end - stride) / SAMPLE_RATE });
    }
  }
}

self.onmessage = async ({ data }) => {
  if (data.options) options = { ...options, ...data.options };
  if (data.type === 'probe') {
    self.postMessage({ type: 'probe', backend: await chooseBackend() });
  } else if (data.type === 'load') {
    ensure(data.model);
  } else if (data.type === 'run') {
    try {
      const pipe = await ensure(data.model);
      if (!pipe) throw new Error('model');
      await transcribe(pipe, data.id, data.audio, data.language);
    } catch (err) {
      console.error(err);
      self.postMessage({ type: 'failed', id: data.id, message: String(err?.message || err) });
    }
  }
};
