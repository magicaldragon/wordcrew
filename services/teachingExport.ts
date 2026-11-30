/**
 * Exports a lesson as one self-contained HTML file.
 *
 * Images and audio are inlined as data URLs, so the file opens on a classroom
 * laptop with no app, server or network connection. Arrow keys page through the
 * deck; N shows the teacher notes; F enters fullscreen.
 */

import type { TeachingLesson } from './teachingMaterials';

const toDataUrl = async (src: string): Promise<string> => {
  if (!src || src.startsWith('data:')) return src;
  try {
    const response = await fetch(src);
    if (!response.ok) return src;
    const blob = await response.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? src));
      reader.onerror = () => reject(reader.error ?? new Error('Could not read media.'));
      reader.readAsDataURL(blob);
    });
  } catch {
    return src;
  }
};

const slug = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'lesson';

export const buildLessonHtml = async (lesson: TeachingLesson): Promise<string> => {
  const slides = await Promise.all(
    lesson.slides.map(async (slide) => ({
      kicker: slide.kicker ?? '',
      title: slide.title,
      bullets: slide.bullets,
      notes: slide.notes ?? '',
      pageLabel: slide.pageLabel ?? '',
      image: slide.image ? await toDataUrl(slide.image) : '',
      audio: await Promise.all(
        slide.audio.map(async (track) => ({ label: track.label, src: await toDataUrl(track.src) })),
      ),
    })),
  );

  const payload = {
    title: lesson.title,
    subtitle: lesson.subtitle,
    source: lesson.source,
    level: lesson.level,
    pages: lesson.pages,
    slides,
  };
  // `</script>` inside a title or note would end the inline script early.
  const json = JSON.stringify(payload).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(lesson.title)}</title>
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; background: #0b1120; color: #e2e8f0; }
  body { font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; }
  .deck { display: flex; flex-direction: column; height: 100vh; }
  header { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 14px 24px; border-bottom: 1px solid #1e293b; }
  .brand { min-width: 0; }
  .brand strong { display: block; font-size: 14px; letter-spacing: .02em; }
  .brand span { display: block; font-size: 11px; color: #94a3b8; margin-top: 2px; }
  .tools { display: flex; gap: 8px; flex-wrap: wrap; }
  button { border: 1px solid #334155; background: #111c30; color: #e2e8f0; border-radius: 8px; padding: 7px 12px; font: inherit; font-size: 12px; cursor: pointer; }
  button:hover { background: #1a2a44; }
  main { flex: 1; min-height: 0; padding: 22px; }
  .slide { height: 100%; display: grid; grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr); gap: 26px; }
  .slide.no-image { grid-template-columns: minmax(0, 1fr); }
  .slide.no-image .copy { max-width: 980px; margin: 0 auto; align-self: center; width: 100%; }
  .page { display: flex; align-items: center; justify-content: center; min-height: 0; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; overflow: hidden; cursor: zoom-in; }
  .page img { max-width: 100%; max-height: 100%; object-fit: contain; display: block; }
  .copy { min-height: 0; overflow-y: auto; padding: 8px 4px; }
  .kicker { font-size: 11px; font-weight: 800; letter-spacing: .2em; text-transform: uppercase; color: #34d399; }
  h1 { font-size: clamp(22px, 2.4vw, 38px); line-height: 1.13; margin: 10px 0 18px; }
  ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 12px; }
  li { position: relative; padding-left: 20px; font-size: clamp(13px, 1.15vw, 18px); line-height: 1.55; color: #dbe4f0; }
  li::before { content: ""; position: absolute; left: 2px; top: .62em; width: 7px; height: 7px; border-radius: 50%; background: #34d399; }
  .audio { display: flex; flex-direction: column; gap: 8px; margin-top: 18px; }
  .audio p { margin: 0; font-size: 11px; font-weight: 700; color: #94a3b8; letter-spacing: .06em; text-transform: uppercase; }
  audio { width: 100%; height: 34px; }
  .page-label { margin-top: 16px; font-size: 11px; color: #64748b; }
  .notes { display: none; margin-top: 18px; border-left: 3px solid #34d399; background: #0f1c2e; padding: 12px 14px; font-size: 13px; line-height: 1.6; color: #b6c4d6; border-radius: 0 8px 8px 0; }
  .notes.open { display: block; }
  footer { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 24px; border-top: 1px solid #1e293b; }
  .dots { display: flex; gap: 6px; flex-wrap: wrap; }
  .dot { width: 8px; height: 8px; border-radius: 50%; background: #334155; }
  .dot.on { background: #34d399; }
  .count { font-size: 12px; color: #94a3b8; }
  .zoom { position: fixed; inset: 0; background: rgba(2, 6, 23, .94); display: none; align-items: center; justify-content: center; padding: 24px; z-index: 50; cursor: zoom-out; }
  .zoom.open { display: flex; }
  .zoom img { max-width: 100%; max-height: 100%; object-fit: contain; }
  @media (max-width: 900px) {
    .slide { grid-template-columns: 1fr; grid-template-rows: minmax(0, .85fr) minmax(0, 1.15fr); }
    .page { min-height: 220px; }
  }
</style>
</head>
<body>
<div class="deck">
  <header>
    <div class="brand">
      <strong id="lessonTitle"></strong>
      <span id="lessonMeta"></span>
    </div>
    <div class="tools">
      <button type="button" id="notesBtn" title="Show teacher notes (N)">Notes</button>
      <button type="button" id="fullBtn" title="Fullscreen (F)">Fullscreen</button>
    </div>
  </header>
  <main><div id="slide"></div></main>
  <footer>
    <button type="button" id="prev">← Back</button>
    <div class="dots" id="dots"></div>
    <span class="count" id="count"></span>
    <button type="button" id="next">Next →</button>
  </footer>
</div>
<div class="zoom" id="zoom"><img id="zoomImg" alt="" /></div>
<script>
const data = ${json};
let index = 0;
let notesOpen = false;

const titleEl = document.getElementById('lessonTitle');
const metaEl = document.getElementById('lessonMeta');
const slideEl = document.getElementById('slide');
const dotsEl = document.getElementById('dots');
const countEl = document.getElementById('count');
const zoomEl = document.getElementById('zoom');
const zoomImg = document.getElementById('zoomImg');

titleEl.textContent = data.title;
metaEl.textContent = [data.subtitle, data.source, 'Pages ' + data.pages, data.level].filter(Boolean).join(' · ');

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function render() {
  const slide = data.slides[index];
  const hasImage = Boolean(slide.image);
  slideEl.innerHTML = '';
  const layout = el('div', 'slide' + (hasImage ? '' : ' no-image'));

  if (hasImage) {
    const page = el('div', 'page');
    const img = el('img');
    img.src = slide.image;
    img.alt = slide.pageLabel || 'Page ' + (index + 1);
    page.appendChild(img);
    page.addEventListener('click', function () {
      zoomImg.src = slide.image;
      zoomEl.classList.add('open');
    });
    layout.appendChild(page);
  }

  const copy = el('div', 'copy');
  if (slide.kicker) copy.appendChild(el('p', 'kicker', slide.kicker));
  copy.appendChild(el('h1', '', slide.title));
  const list = el('ul');
  slide.bullets.forEach(function (bullet) { list.appendChild(el('li', '', bullet)); });
  copy.appendChild(list);

  if (slide.audio && slide.audio.length) {
    const box = el('div', 'audio');
    box.appendChild(el('p', '', 'Audio'));
    slide.audio.forEach(function (track) {
      const wrap = el('div');
      wrap.appendChild(el('div', 'page-label', track.label));
      const audio = el('audio');
      audio.controls = true;
      audio.preload = 'none';
      audio.src = track.src;
      audio.addEventListener('play', function () {
        document.querySelectorAll('audio').forEach(function (other) {
          if (other !== audio) other.pause();
        });
      });
      wrap.appendChild(audio);
      box.appendChild(wrap);
    });
    copy.appendChild(box);
  }

  if (slide.pageLabel) copy.appendChild(el('p', 'page-label', slide.pageLabel));

  if (slide.notes) {
    const notes = el('div', 'notes' + (notesOpen ? ' open' : ''), slide.notes);
    copy.appendChild(notes);
  }

  layout.appendChild(copy);
  slideEl.appendChild(layout);

  dotsEl.innerHTML = '';
  data.slides.forEach(function (_, i) {
    dotsEl.appendChild(el('span', 'dot' + (i === index ? ' on' : '')));
  });
  countEl.textContent = 'Slide ' + (index + 1) + ' / ' + data.slides.length;
  copy.scrollTop = 0;
}

function go(step) {
  index = Math.max(0, Math.min(data.slides.length - 1, index + step));
  render();
}

document.getElementById('prev').addEventListener('click', function () { go(-1); });
document.getElementById('next').addEventListener('click', function () { go(1); });
document.getElementById('notesBtn').addEventListener('click', function () {
  notesOpen = !notesOpen;
  render();
});
document.getElementById('fullBtn').addEventListener('click', function () {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(function () {});
});
zoomEl.addEventListener('click', function () { zoomEl.classList.remove('open'); });
document.addEventListener('keydown', function (event) {
  if (event.key === 'ArrowRight' || event.key === 'PageDown' || event.key === ' ') { event.preventDefault(); go(1); }
  else if (event.key === 'ArrowLeft' || event.key === 'PageUp') { event.preventDefault(); go(-1); }
  else if (event.key === 'n' || event.key === 'N') { notesOpen = !notesOpen; render(); }
  else if (event.key === 'f' || event.key === 'F') { document.getElementById('fullBtn').click(); }
  else if (event.key === 'Escape') { zoomEl.classList.remove('open'); }
});

render();
</script>
</body>
</html>`;
};

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const downloadLessonHtml = async (lesson: TeachingLesson): Promise<void> => {
  const html = await buildLessonHtml(lesson);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${slug(lesson.title)}-${slug(lesson.pages)}.html`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
};
