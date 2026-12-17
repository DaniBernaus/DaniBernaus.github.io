// XMP: los metadatos en XML de Adobe (en fotos y en PDF). Se leen y se cambian
// con el DOMParser del navegador, sin tocar las propiedades que no se editan.

import { text } from './bytes.js';

export const NS = {
  x: 'adobe:ns:meta/',
  rdf: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
  dc: 'http://purl.org/dc/elements/1.1/',
  xmp: 'http://ns.adobe.com/xap/1.0/',
  xmpRights: 'http://ns.adobe.com/xap/1.0/rights/',
  xmpMM: 'http://ns.adobe.com/xap/1.0/mm/',
  pdf: 'http://ns.adobe.com/pdf/1.3/',
  photoshop: 'http://ns.adobe.com/photoshop/1.0/',
  exif: 'http://ns.adobe.com/exif/1.0/',
  exifEX: 'http://cipa.jp/exif/1.0/',
  tiff: 'http://ns.adobe.com/tiff/1.0/',
  Iptc4xmpCore: 'http://iptc.org/std/Iptc4xmpCore/1.0/xmlns/',
};
const PREFIX = Object.fromEntries(Object.entries(NS).map(([prefix, uri]) => [uri, prefix]));
const XMLNS = 'http://www.w3.org/2000/xmlns/';
const XML = 'http://www.w3.org/XML/1998/namespace';
const RDF = NS.rdf;

// Texto (o bytes UTF-8) del paquete XMP → documento XML, o null si no se entiende.
export function parseXmp(source) {
  const s = typeof source === 'string' ? source : text(source);
  const xml = cut(s, /<([\w.-]+:)?(xmpmeta|xapmeta)[\s>/]/) || cut(s, /<([\w.-]+:)?RDF[\s>/]/);
  if (!xml) return null;
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length || !descriptionsOrRdf(doc)) return null;
  return doc;
}

function cut(s, open) {
  const start = s.search(open);
  if (start < 0) return '';
  const m = s.slice(start).match(/^<([\w.-]+:)?(\w+)/);
  const close = `</${m[1] || ''}${m[2]}>`;
  const end = s.lastIndexOf(close);
  return end > start ? s.slice(start, end + close.length) : '';
}

const rdfRoot = (doc) => doc.getElementsByTagNameNS(RDF, 'RDF')[0] || null;
const descriptionsOrRdf = (doc) => Boolean(rdfRoot(doc));
const descriptions = (doc) => [...(rdfRoot(doc)?.children || [])].filter((d) => d.namespaceURI === RDF && d.localName === 'Description');

export function emptyXmp() {
  return new DOMParser().parseFromString(
    `<x:xmpmeta xmlns:x="${NS.x}"><rdf:RDF xmlns:rdf="${RDF}"><rdf:Description rdf:about=""/></rdf:RDF></x:xmpmeta>`,
    'application/xml',
  );
}

// Todas las propiedades de primer nivel (en forma de atributo o de elemento).
function props(doc) {
  const out = [];
  for (const d of descriptions(doc)) {
    for (const a of [...d.attributes]) {
      if (!a.namespaceURI || a.namespaceURI === XMLNS || a.namespaceURI === RDF || a.namespaceURI === XML) continue;
      out.push({ d, node: a, ns: a.namespaceURI, local: a.localName, prefix: a.prefix, attr: true });
    }
    for (const c of d.children) out.push({ d, node: c, ns: c.namespaceURI, local: c.localName, prefix: c.prefix, attr: false });
  }
  return out;
}

const own = (el) => [...el.attributes].filter((a) => a.namespaceURI && a.namespaceURI !== XMLNS && a.namespaceURI !== RDF && a.namespaceURI !== XML);

function structText(el) {
  const parts = [];
  const walk = (node) => {
    for (const a of own(node)) parts.push(`${a.localName}: ${a.value}`);
    const kids = [...node.children];
    if (!kids.length) {
      const s = node.textContent.trim();
      if (s && node !== el) parts.push(node.namespaceURI === RDF ? s : `${node.localName}: ${s}`);
      else if (s) parts.push(s);
    }
    kids.forEach(walk);
  };
  walk(el);
  const s = parts.join('; ');
  return s.length > 300 ? `${s.slice(0, 300)}…` : s;
}

function itemText(li) {
  return li.children.length || own(li).length ? structText(li) : li.textContent.trim();
}

function valueOf(node) {
  if (node.nodeType === 2) return node.value.trim();
  const resource = node.getAttributeNS(RDF, 'resource');
  if (resource) return resource;
  const box = [...node.children].find((c) => c.namespaceURI === RDF && ['Alt', 'Seq', 'Bag'].includes(c.localName));
  if (box) {
    const items = [...box.children].filter((li) => li.localName === 'li');
    if (box.localName === 'Alt') {
      const main = items.find((li) => li.getAttributeNS(XML, 'lang') === 'x-default') || items[0];
      return main ? itemText(main) : '';
    }
    return items.map(itemText).filter(Boolean).join(', ');
  }
  if (node.children.length || own(node).length) return structText(node);
  return node.textContent.trim();
}

export function xmpGet(doc, ns, local) {
  if (!doc) return '';
  const p = props(doc).find((x) => x.ns === ns && x.local === local);
  return p ? valueOf(p.node) : '';
}

export function xmpHas(doc, ns, local) {
  return Boolean(doc) && props(doc).some((x) => x.ns === ns && x.local === local);
}

// Quita las propiedades que cumplen test(ns, local). Devuelve cuántas.
export function xmpRemove(doc, test) {
  let removed = 0;
  for (const p of props(doc)) {
    if (!test(p.ns, p.local)) continue;
    if (p.attr) p.d.removeAttributeNode(p.node);
    else p.node.remove();
    removed++;
  }
  return removed;
}

// Pone una propiedad (quitando la que hubiera). kind: 'text', 'alt' (con
// idioma, como dc:title), 'seq' (lista ordenada, dc:creator) o 'bag' (lista,
// separada por comas al escribirla).
export function xmpSet(doc, ns, local, value, kind = 'text') {
  xmpRemove(doc, (n, l) => n === ns && l === local);
  if (!value) return;
  let d = descriptions(doc)[0];
  if (!d) {
    d = doc.createElementNS(RDF, 'rdf:Description');
    d.setAttributeNS(RDF, 'rdf:about', '');
    rdfRoot(doc).append(d);
  }
  const prefix = prefixFor(d, ns);
  const el = doc.createElementNS(ns, `${prefix}:${local}`);
  if (kind === 'text') el.textContent = value;
  else {
    const box = doc.createElementNS(RDF, `rdf:${{ alt: 'Alt', seq: 'Seq', bag: 'Bag' }[kind]}`);
    const items = kind === 'bag' ? value.split(/[,;]/).map((s) => s.trim()).filter(Boolean) : [value];
    for (const item of items) {
      const li = doc.createElementNS(RDF, 'rdf:li');
      if (kind === 'alt') li.setAttributeNS(XML, 'xml:lang', 'x-default');
      li.textContent = item;
      box.append(li);
    }
    el.append(box);
  }
  d.append(el);
}

function prefixFor(d, ns) {
  const existing = d.lookupPrefix(ns);
  if (existing) return existing;
  let prefix = PREFIX[ns] || 'ns';
  for (let n = 1; d.lookupNamespaceURI(prefix); n++) prefix = `${PREFIX[ns] || 'ns'}${n}`;
  d.setAttributeNS(XMLNS, `xmlns:${prefix}`, ns);
  return prefix;
}

export function xmpSerialize(doc) {
  const body = new XMLSerializer().serializeToString(doc.documentElement);
  return `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>\n${body}\n<?xpacket end="w"?>`;
}

export const xmpClone = (doc) => {
  const copy = document.implementation.createDocument(null, null, null);
  copy.append(copy.importNode(doc.documentElement, true));
  return copy;
};

// Para la lista "Todos los datos".
export function xmpList(doc) {
  if (!doc) return [];
  return props(doc).map((p) => ({
    ns: p.ns,
    local: p.local,
    key: `${p.prefix || PREFIX[p.ns] || p.ns}:${p.local}`,
    value: valueOf(p.node),
  }));
}

export const xmpCount = (doc) => (doc ? props(doc).length : 0);

// Fechas de XMP ('2024-05-01T10:20:30+02:00') → valor de <input type="datetime-local">.
export function xmpDateToInput(s) {
  const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) return '';
  return `${m[1]}-${m[2]}-${m[3]}T${m[4] || '00'}:${m[5] || '00'}:${m[6] || '00'}`;
}
