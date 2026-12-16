// Pinta las secciones que salen de los datos (content.js) en el idioma actual.

import {
  PROFILE, EXPERIENCE, EDUCATION, SPOKEN, SKILL_GROUPS, SPHERE_EXTRA, PROJECTS, STATS, MONTHS, pick,
} from './content.js';
import { icon } from './icons.js';
import { pikSurvivorArt } from './pixelArt.js';
import { TOOLS } from './tools/list.js';
import { toolCard } from './tools/card.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const externalAttrs = 'target="_blank" rel="noopener noreferrer"';

function formatMonth(value, lang) {
  const [year, month] = value.split('-').map(Number);
  return `${MONTHS[lang][month - 1]} ${year}`;
}

function monthsBetween(start, end) {
  const [y1, m1] = start.split('-').map(Number);
  const [y2, m2] = end.split('-').map(Number);
  return (y2 - y1) * 12 + (m2 - m1) + 1;
}

export function renderAll(lang, t) {
  renderStats(t);
  renderSpoken(lang);
  renderTimeline(lang, t);
  renderEducation(lang, t);
  renderSkillGroups(lang);
  renderProjects(lang, t);
  renderTools(lang, t);
  renderContact();
  renderSocials();
  renderBand(lang);
}

function renderStats(t) {
  document.getElementById('stats').innerHTML = STATS.map((s, i) => `
    <li class="stat reveal" style="--d:${i}">
      <span class="stat-value" data-count="${s.value}">${s.value}</span>
      <span class="stat-label">${esc(t(s.key))}</span>
    </li>`).join('');
}

function renderSpoken(lang) {
  document.getElementById('spoken').innerHTML = SPOKEN.map((l) => `
    <li>
      <span class="spoken-name">${esc(pick(l.name, lang))}</span>
      <span class="spoken-bar" aria-hidden="true"><i style="--w:${l.value * 100}%"></i></span>
      <span class="spoken-level">${esc(pick(l.level, lang))}</span>
    </li>`).join('');
}

function renderTimeline(lang, t) {
  document.getElementById('timeline').innerHTML = EXPERIENCE.map((job, i) => {
    const endText = job.end ? formatMonth(job.end, lang) : t('exp.present');
    const months = job.end ? monthsBetween(job.start, job.end) : null;
    const duration = months ? `· ${months} ${t(months === 1 ? 'exp.month' : 'exp.months')}` : '';
    const company = job.url
      ? `<a href="${esc(job.url)}" ${externalAttrs}>${esc(job.company)}<span class="icon icon--sm">${icon('external')}</span></a>`
      : esc(job.company);
    return `
      <li class="job reveal reveal--flip" style="--d:${i}">
        <span class="job-node" aria-hidden="true">${icon('briefcase')}</span>
        <article class="job-card tilt-soft">
          <p class="job-date mono">${esc(formatMonth(job.start, lang))} – ${esc(endText)}${duration ? ` <span class="dim nowrap">${esc(duration)}</span>` : ''}</p>
          <h3 class="job-role">${esc(pick(job.role, lang))}</h3>
          <p class="job-company">${company}</p>
          <ul class="job-points">${job.points[lang].map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
          ${job.tags?.length ? `<ul class="tags">${job.tags.map((tag) => `<li>${esc(pick(tag, lang))}</li>`).join('')}</ul>` : ''}
        </article>
      </li>`;
  }).join('');
}

function renderEducation(lang, t) {
  document.getElementById('education').innerHTML = EDUCATION.map((ed, i) => `
    <div class="reveal reveal--flip" style="--d:${i}">
    <article class="edu-card tilt">
      <div class="tilt-layer">
        <p class="edu-top"><span class="edu-icon">${icon('cap')}</span><span class="edu-level mono">${esc(t(`edu.${ed.level}`))}</span></p>
        <h4>${esc(pick(ed.title, lang))}</h4>
        <p class="edu-school">${esc(ed.school)} · <span class="mono">${ed.start} – ${ed.end ?? esc(t('exp.present'))}</span></p>
        <p class="edu-text">${esc(pick(ed.text, lang))}</p>
      </div>
      <span class="glare" aria-hidden="true"></span>
    </article>
    </div>`).join('');
}

function renderSkillGroups(lang) {
  document.getElementById('skill-groups').innerHTML = SKILL_GROUPS.map((group, i) => `
    <section class="skill-group reveal" style="--d:${i}">
      <h3 class="mini-title mono">${esc(pick(group.title, lang))}</h3>
      <ul class="chips">${group.items.map((item) => `<li>${esc(pick(item, lang))}</li>`).join('')}</ul>
    </section>`).join('');
}

// Palabras de la esfera: todas las habilidades, sin repetir.
export function sphereWords(lang) {
  const words = [...SKILL_GROUPS.flatMap((g) => g.items), ...SPHERE_EXTRA].map((w) => pick(w, lang));
  return [...new Set(words)];
}

function linkButton(link, t) {
  const map = {
    play: { icon: 'play', label: t('projects.play'), cls: 'btn--primary' },
    live: { icon: 'external', label: t('projects.live'), cls: 'btn--ghost' },
    code: { icon: 'code', label: t('projects.code'), cls: 'btn--ghost' },
    demo: { icon: 'play', label: t('projects.demo'), cls: 'btn--primary' },
    download: { icon: 'download', label: t('projects.download'), cls: 'btn--primary' },
  };
  const m = map[link.kind];
  // Las descargas van a un archivo de esta misma web: se guardan con su nombre (link.file).
  const attrs = link.kind === 'download' ? `download="${esc(link.file)}"` : externalAttrs;
  return `<a class="btn btn--sm ${m.cls}" href="${esc(link.url)}" ${attrs}><span>${esc(m.label)}</span><span class="icon">${icon(m.icon)}</span></a>`;
}

function projectMedia(p, lang, t) {
  if (p.art === 'pixel') {
    return `<div class="project-media project-media--art tilt">${pikSurvivorArt()}<span class="glare" aria-hidden="true"></span></div>`;
  }
  const [first, ...rest] = p.images;
  const thumbs = p.images.length > 1
    ? `<div class="thumbs" role="group" aria-label="${esc(t('projects.gallery'))}">${p.images.map((img, i) => `
        <button type="button" class="thumb${i === 0 ? ' is-active' : ''}" data-index="${i}" aria-label="${esc(pick(img.caption, lang))}" aria-pressed="${i === 0}">
          <img src="${esc(img.src)}" alt="" loading="lazy" decoding="async" width="160" height="100" />
        </button>`).join('')}</div>`
    : '';
  void rest;
  return `
    <div class="project-media">
      <button type="button" class="shot tilt" data-gallery="${esc(p.id)}" data-index="0" aria-label="${esc(t('projects.open'))}: ${esc(pick(first.caption, lang))}">
        <span class="shot-inner tilt-layer">
          <img src="${esc(first.src)}" alt="${esc(pick(first.caption, lang))}" loading="lazy" decoding="async" />
        </span>
        <span class="shot-caption mono">${esc(pick(first.caption, lang))}</span>
        <span class="shot-zoom" aria-hidden="true">${icon('expand')}</span>
        <span class="glare" aria-hidden="true"></span>
      </button>
      ${thumbs}
    </div>`;
}

function renderProjects(lang, t) {
  document.getElementById('project-list').innerHTML = PROJECTS.map((p, i) => {
    const groups = p.groups?.length
      ? `<div class="project-groups project-groups--${p.groups.length}">${p.groups.map((g) => `
          <div class="project-group">
            <h4 class="mini-title mono">${esc(pick(g.title, lang))}</h4>
            <ul>${g.items[lang].map((item) => `<li>${esc(item)}</li>`).join('')}</ul>
          </div>`).join('')}</div>`
      : '';
    const meta = [pick(p.type, lang), p.year].filter(Boolean).join(' · ');
    return `
      <article class="project ${p.featured ? 'project--featured' : ''} ${p.groups ? '' : 'project--compact'} ${i % 2 ? 'project--flip' : ''} reveal" id="project-${esc(p.id)}">
        <div class="project-top">
          ${projectMedia(p, lang, t)}
          <div class="project-info">
            ${p.featured ? `<p class="project-flag mono">${esc(t('projects.featured'))}</p>` : ''}
            <h3 class="project-name">${esc(p.name)}${p.badge ? `<span class="badge">${esc(p.badge)}</span>` : ''}</h3>
            <p class="project-meta mono">${esc(meta)}</p>
            <p class="project-summary">${esc(pick(p.summary, lang))}</p>
            <ul class="tags">${p.tags.map((tag) => `<li>${esc(pick(tag, lang))}</li>`).join('')}</ul>
            <div class="project-links">${p.links.map((l) => linkButton(l, t)).join('')}</div>
          </div>
        </div>
        ${groups}
      </article>`;
  }).join('');
}

// Herramientas: tarjetas pequeñas que llevan a /tools/<id>/.
function renderTools(lang, t) {
  document.getElementById('tool-cards').innerHTML = TOOLS
    .map((tool, i) => toolCard(tool, lang, tool.path, t('tools.open')).replace('class="tool-card"', `class="tool-card reveal" style="--d:${i}"`))
    .join('');
}

function renderContact() {
  document.getElementById('email-text').textContent = PROFILE.email;
  document.getElementById('email-link').href = `mailto:${PROFILE.email}`;
  document.getElementById('contact-links').innerHTML = PROFILE.links.map((l) => `
    <li><a href="${esc(l.url)}" ${externalAttrs} class="contact-link">
      <span class="icon">${icon(l.id)}</span>
      <span><strong>${esc(l.label)}</strong><span class="dim">${esc(l.handle)}</span></span>
    </a></li>`).join('');
}

function renderSocials() {
  document.querySelectorAll('[data-socials]').forEach((el) => {
    const ids = el.dataset.socials.split(',');
    el.innerHTML = PROFILE.links.filter((l) => ids.includes(l.id)).map((l) => `
      <a class="social" href="${esc(l.url)}" ${externalAttrs} aria-label="${esc(l.label)}">${icon(l.id)}</a>`).join('');
  });
}

function renderBand(lang) {
  const words = sphereWords(lang);
  const row = (list) => {
    const chunk = list.map((w) => `<span>${esc(w)}</span><i aria-hidden="true">✦</i>`).join('');
    return chunk + chunk + chunk;
  };
  const rows = document.querySelectorAll('.band-row');
  rows[0].innerHTML = row(words);
  rows[1].innerHTML = row([...words].reverse());
}
