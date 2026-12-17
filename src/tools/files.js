// Archivos en las páginas de /tools/ (imágenes y audio): elegir, arrastrar,
// pegar y guardar.

export function save(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

// Nombre sin la extensión ('foto.final.jpg' → 'foto.final').
export const baseName = (name, fallback = 'imagen') => String(name).replace(/\.[^./\\]+$/, '') || fallback;

export const extOf = (name) => (String(name).match(/\.([^.]+)$/)?.[1] || '').toLowerCase();

// Elegir con el botón o pulsando la zona, arrastrar a cualquier parte de la
// página y pegar con Ctrl+V. onFiles recibe una lista de File.
export function bindDrop({ dropzone, input, pick, onFiles }) {
  pick.addEventListener('click', (e) => {
    e.stopPropagation();
    input.click();
  });
  dropzone.addEventListener('click', () => input.click());
  input.addEventListener('change', () => {
    onFiles([...input.files]);
    input.value = '';
  });

  let depth = 0;
  const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  document.addEventListener('dragenter', (e) => {
    if (!hasFiles(e)) return;
    depth++;
    dropzone.classList.add('is-over');
  });
  document.addEventListener('dragleave', (e) => {
    if (!hasFiles(e)) return;
    depth = Math.max(0, depth - 1);
    if (!depth) dropzone.classList.remove('is-over');
  });
  document.addEventListener('dragover', (e) => {
    if (hasFiles(e)) e.preventDefault();
  });
  document.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth = 0;
    dropzone.classList.remove('is-over');
    onFiles([...e.dataTransfer.files]);
  });
  document.addEventListener('paste', (e) => {
    const files = [...(e.clipboardData?.files || [])];
    if (files.length) {
      e.preventDefault();
      onFiles(files);
    }
  });
}

// Grupo de botones que funciona como un grupo de radios (también con flechas).
export function radioGroup(group, onPick) {
  const buttons = () => [...group.querySelectorAll('[data-value]')].filter((b) => !b.hidden && !b.disabled);
  group.addEventListener('click', (e) => {
    const button = e.target.closest('[data-value]');
    if (button) onPick(button.dataset.value);
  });
  group.addEventListener('keydown', (e) => {
    const list = buttons();
    const index = list.indexOf(document.activeElement);
    if (index < 0) return;
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = list[(index + step + list.length) % list.length];
    next.focus();
    onPick(next.dataset.value);
  });
}
