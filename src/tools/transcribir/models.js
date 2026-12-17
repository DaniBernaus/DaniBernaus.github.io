// Los dos modelos de /tools/transcribir/: Whisper (OpenAI, licencia MIT) en ONNX,
// convertido por la comunidad de Hugging Face para Transformers.js. Se fija la
// revisión (commit) de cada repositorio: si alguien cambiara los archivos, la
// página seguiría bajando los de esa revisión.
//   https://github.com/openai/whisper
//
// Con el procesador (WebAssembly) se usan los modelos cuantizados a 8 bits; con
// la tarjeta gráfica (WebGPU), a 4 bits (los de 8 bits van muy lentos con WebGPU,
// y en las pruebas los de 4 bits han escrito lo mismo que los de 16).
// JS puro: lo usan la página y el trabajador.

export const MODEL_SOURCE = 'https://github.com/openai/whisper';
export const SAMPLE_RATE = 16000; // Whisper oye a 16 kHz y en un solo canal

// Archivos que baja Transformers.js además de los dos .onnx del modelo.
const COMMON = ['config.json', 'generation_config.json', 'preprocessor_config.json', 'tokenizer.json', 'tokenizer_config.json'];

export const MODELS = {
  // Rápido: Whisper base (74 millones de parámetros).
  fast: {
    repo: 'onnx-community/whisper-base',
    revision: '27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c',
    hf: 'https://huggingface.co/onnx-community/whisper-base',
    size: { wasm: 79664191, webgpu: 145144432 },
  },
  // Preciso: Whisper small (244 millones de parámetros).
  best: {
    repo: 'onnx-community/whisper-small',
    revision: '36050c46d777d46dc4b5f43f6d90574fc38f8732',
    hf: 'https://huggingface.co/onnx-community/whisper-small',
    size: { wasm: 251846613, webgpu: 302101039 },
  },
};

const DTYPE = { wasm: 'q8', webgpu: 'q4' };
const SUFFIX = { q8: '_quantized', q4: '_q4' };

// Qué se baja de un modelo según cómo va a funcionar.
export function planOf(model, backend) {
  const { repo, revision, size } = MODELS[model];
  const dtype = DTYPE[backend] || DTYPE.wasm;
  const base = `https://huggingface.co/${repo}/resolve/${revision}/`;
  return {
    dtype: { encoder_model: dtype, decoder_model_merged: dtype },
    size: size[backend] || size.wasm,
    urls: [...COMMON, `onnx/encoder_model${SUFFIX[dtype]}.onnx`, `onnx/decoder_model_merged${SUFFIX[dtype]}.onnx`].map((f) => base + f),
  };
}

// Transformers.js guarda lo que baja en la Cache API del navegador, con la dirección como clave.
export const CACHE = 'transformers-cache';
export const isModelUrl = (url) => /^https:\/\/huggingface\.co\/onnx-community\/whisper-/.test(url);
