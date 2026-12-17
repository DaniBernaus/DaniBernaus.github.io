// Saca el sonido de un archivo de audio o vídeo como lo quiere Whisper: a 16 kHz
// y en un solo canal (Float32Array). El navegador lo decodifica (MP3, WAV, M4A,
// OGG, OPUS, FLAC, MP4, WebM...) y lo pasa a 16 kHz él mismo.

import { SAMPLE_RATE } from './models.js';

export async function decodeAudio(file) {
  const bytes = await file.arrayBuffer();
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const decoded = await new Offline(1, 1, SAMPLE_RATE).decodeAudioData(bytes);
  const channels = decoded.numberOfChannels;
  const length = decoded.length;
  // Copia propia (se manda al trabajador y deja de estar aquí).
  const mono = new Float32Array(length);
  for (let c = 0; c < channels; c++) {
    const data = decoded.getChannelData(c);
    for (let i = 0; i < length; i++) mono[i] += data[i];
  }
  if (channels > 1) {
    const k = 1 / channels;
    for (let i = 0; i < length; i++) mono[i] *= k;
  }
  return mono;
}
