/**
 * Exports a lesson as one self-contained HTML file.
 *
 * Audio is inlined as data URLs, so the file opens on a classroom laptop with no
 * app, server or network connection. Slides are rebuilt from the lesson's
 * structured blocks — never from page scans. Arrow keys page through the deck;
 * N shows the teacher notes, A reveals the exercise answers; F enters fullscreen.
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
      lead: slide.lead ?? '',
      blocks: slide.blocks,
      notes: slide.notes ?? '',
      pageLabel: slide.pageLabel ?? '',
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
  main { flex: 1; min-height: 0; overflow-y: auto; padding: 28px clamp(20px, 4vw, 56px) 40px; background: radial-gradient(ellipse at top, rgba(52, 211, 153, .1), transparent 55%); }
  .slide { max-width: 1040px; margin: 0 auto; }
  .kicker { margin: 0; font-size: 11px; font-weight: 800; letter-spacing: .2em; text-transform: uppercase; color: #34d399; }
  h1 { font-size: clamp(24px, 3vw, 40px); line-height: 1.12; margin: 8px 0 0; }
  .lead { margin: 12px 0 0; max-width: 780px; font-size: clamp(13px, 1.15vw, 17px); line-height: 1.6; color: #94a3b8; }
  .blocks { margin-top: 26px; display: flex; flex-direction: column; gap: 18px; }
  .blist { margin: 0; padding: 0; list-style: none; display: grid; gap: 10px; }
  .blist li { position: relative; padding-left: 20px; font-size: clamp(13px, 1.1vw, 17px); line-height: 1.55; color: #dbe4f0; }
  .blist li::before { content: ""; position: absolute; left: 2px; top: .62em; width: 7px; height: 7px; border-radius: 50%; background: #34d399; }
  .cards { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); }
  .cards-four { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .card { border: 1px solid #1e293b; background: #0f1c2e; border-radius: 12px; padding: 14px 16px; }
  .card strong { display: block; font-size: 15px; line-height: 1.35; }
  .card span { display: block; margin-top: 4px; font-size: 13px; line-height: 1.55; color: #94a3b8; }
  .tbl-wrap { overflow-x: auto; border: 1px solid #1e293b; border-radius: 12px; }
  .tbl { width: 100%; border-collapse: collapse; text-align: left; font-size: 14px; }
  .tbl th { background: #132238; color: #cbd5e1; font-size: 11px; text-transform: uppercase; letter-spacing: .08em; padding: 10px 12px; white-space: nowrap; }
  .tbl td { padding: 10px 12px; border-top: 1px solid #1e293b; color: #c7d3e3; vertical-align: top; line-height: 1.5; }
  .tbl td:first-child { color: #f1f5f9; font-weight: 600; }
  .tbl tbody tr:nth-child(even) td { background: #0e1a2c; }
  .caption { margin: 8px 0 0; font-size: 12px; color: #64748b; }
  .split { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
  .panel { border: 1px solid #1e293b; background: #0f1c2e; border-radius: 12px; padding: 14px 16px; }
  .panel h3 { margin: 0 0 10px; font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: #34d399; }
  .panel .blist li { font-size: 14px; }
  .panel .blist li::before { width: 5px; height: 5px; background: #64748b; }
  .callout { border-left: 4px solid #34d399; background: #0f1c2e; border-radius: 0 12px 12px 0; padding: 12px 16px; }
  .callout strong { display: block; margin-bottom: 4px; font-size: 11px; letter-spacing: .1em; text-transform: uppercase; color: #34d399; }
  .callout p { margin: 0; font-size: 14px; line-height: 1.6; color: #c7d3e3; }
  .callout.example { border-color: #38bdf8; }
  .callout.example strong { color: #38bdf8; }
  .callout.remember { border-color: #fbbf24; }
  .callout.remember strong { color: #fbbf24; }
  .goal { border: 1px solid #1f6b45; background: #0f2c1f; border-radius: 16px; padding: 18px 20px; }
  .goal strong { display: flex; align-items: center; gap: 8px; font-size: 11px; letter-spacing: .16em; text-transform: uppercase; color: #6ee7b7; }
  .goal p { margin: 8px 0 0; font-size: clamp(20px, 2vw, 30px); font-weight: 800; line-height: 1.3; color: #f1f5f9; }
  .aud { border: 1px solid #1f6b45; background: #0f2c1f; border-radius: 12px; padding: 12px 14px; }
  .aud > p { margin: 0 0 8px; font-size: 11px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: #6ee7b7; }
  .aud .track-label { margin: 8px 0 4px; }
  .aud .track-label:first-of-type { margin-top: 0; }
  .aud span.caption { display: block; margin-top: 8px; font-size: 12px; color: #8b9bb0; }
  .steps { margin: 0; padding: 0; list-style: none; counter-reset: step; display: grid; gap: 12px; }
  .steps li { position: relative; padding-left: 44px; }
  .steps li::before { counter-increment: step; content: counter(step, decimal-leading-zero); position: absolute; left: 0; top: 0; width: 30px; height: 30px; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 1px solid #1f6b45; background: #0f2c1f; color: #34d399; font-size: 11px; font-weight: 700; }
  .steps strong { display: block; font-size: 15px; line-height: 1.4; }
  .steps span { display: block; margin-top: 2px; font-size: 13px; line-height: 1.55; color: #94a3b8; }
  .ex-title { margin: 0 0 4px; font-size: 11px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; color: #34d399; }
  .ex-instr { margin: 0; font-size: 14px; line-height: 1.6; color: #c7d3e3; }
  .ex-note { margin: 4px 0 0; font-size: 12px; line-height: 1.55; color: #7c8ba1; }
  .ex .aud { margin: 12px 0 0; }
  .ex-list { margin: 10px 0 0; padding: 0; list-style: none; display: grid; gap: 8px; }
  .ex-item { display: block; width: 100%; text-align: left; border: 1px solid #1e293b; background: #0f1c2e; border-radius: 12px; padding: 10px 12px; }
  .ex-item:hover { background: #12233a; }
  .ex-item.open { border-color: #1f6b45; background: rgba(52, 211, 153, .07); }
  .ex-head { display: flex; gap: 10px; align-items: flex-start; }
  .ex-num { flex: none; min-width: 24px; padding: 1px 6px; margin-top: 1px; border-radius: 999px; border: 1px solid #334155; background: #16233a; font-size: 11px; font-weight: 700; text-align: center; color: #cbd5e1; }
  .ex-prompt { font-size: 14px; line-height: 1.55; color: #dbe4f0; }
  .ex-ans { display: none; margin: 8px 0 0 34px; }
  .ex-item.open .ex-ans { display: block; }
  .ex-badge { display: inline-block; border-radius: 6px; background: rgba(52, 211, 153, .16); color: #6ee7b7; font-size: 11px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; padding: 2px 8px; }
  .ex-why { display: block; margin-top: 6px; font-size: 12px; line-height: 1.55; color: #8b9bb0; }
  .drill { border: 1px solid #1e293b; background: #0f1c2e; border-radius: 12px; padding: 14px 16px; }
  .drill-meta { margin: 6px 0 0; font-size: 11px; color: #7c8ba1; }
  .drill-set { margin: 16px 0 0; font-size: 11px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: #93a4bd; }
  .drill-list { margin: 12px 0 0; padding: 0; list-style: none; display: grid; gap: 8px; }
  .drill-item { display: block; width: 100%; text-align: left; border: 1px solid #1e293b; background: #0b1626; border-radius: 10px; padding: 10px 12px; }
  .drill-item:hover { background: #12233a; }
  .drill-item.open { border-color: #1f6b45; background: rgba(52, 211, 153, .07); }
  .drill-head { display: flex; gap: 8px; align-items: flex-start; }
  .lv { flex: none; margin-top: 2px; border-radius: 999px; border: 1px solid #334155; padding: 1px 7px; font-size: 10px; font-weight: 800; letter-spacing: .05em; text-transform: uppercase; color: #93c5fd; }
  .lv-understand { color: #6ee7b7; }
  .lv-apply { color: #fcd34d; }
  .lv-analyze { color: #fda4af; }
  .opts { display: flex; flex-wrap: wrap; gap: 6px; margin: 7px 0 0 34px; }
  .opt { border: 1px solid #26374f; border-radius: 7px; padding: 2px 8px; font-size: 12px; color: #c7d3e3; }
  .opt.correct { border-color: #1f6b45; background: rgba(52, 211, 153, .14); color: #a7f3d0; }
  .tokens { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 0 34px; }
  .tok { border: 1px dashed #2f4463; border-radius: 7px; padding: 2px 8px; font-size: 12px; color: #c7d3e3; }
  .pairs { display: grid; gap: 5px; margin: 8px 0 0 34px; }
  .pair { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding-bottom: 4px; border-bottom: 1px dashed #1e293b; font-size: 12px; color: #c7d3e3; }
  .pair-slot { border: 1px dashed #2f4463; border-radius: 6px; padding: 1px 12px; color: #64748b; }
  .drill-item .ex-ans { margin-left: 34px; }
  .drill-item.open .ex-ans { display: block; }
  .tr { border: 1px solid #1e293b; border-radius: 12px; overflow: hidden; }
  .tr-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 14px; border-bottom: 1px solid #1e293b; }
  .tr-head p { margin: 0; font-size: 11px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; color: #34d399; }
  .tr-src { font-size: 11px; color: #64748b; }
  .tr-body { max-height: 48vh; overflow-y: auto; padding: 10px 14px; display: grid; gap: 5px; }
  .tr-h { margin: 6px 0 0; font-size: 11px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: #7c8ba1; }
  .tr-line { margin: 0; font-size: 13px; line-height: 1.6; color: #c7d3e3; }
  .tr-line strong { margin-right: 8px; color: #6ee7b7; }
  .sm { position: fixed; inset: 0; z-index: 50; display: flex; flex-direction: column; background: #0b1120; }
  .sm[hidden] { display: none; }
  .sm-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 20px; border-bottom: 1px solid #1e293b; }
  .sm-head strong { display: block; font-size: 14px; }
  .sm-head span { display: block; font-size: 11px; color: #94a3b8; margin-top: 2px; }
  .sm-audio { padding: 10px 20px; border-bottom: 1px solid #1e293b; }
  .sm-audio audio { width: 100%; }
  .sm-body { flex: 1; min-height: 0; overflow-y: auto; padding: 20px clamp(16px, 4vw, 48px); }
  .sm-lines { max-width: 900px; margin: 0 auto; display: grid; gap: 6px; }
  .sm-line { display: block; width: 100%; text-align: left; border: 1px solid transparent; background: transparent; border-radius: 12px; padding: 10px 14px; font-size: clamp(17px, 1.7vw, 25px); line-height: 1.5; }
  .sm-line:hover { background: #12233a; }
  .sm-line.on { border-color: #1f6b45; background: rgba(52, 211, 153, .08); }
  .sm-line b { display: inline-block; margin-right: 10px; font-size: 12px; text-transform: uppercase; color: #6ee7b7; }
  .sm-line .w { color: #7c8ba1; }
  .sm-line .w.on { color: #6ee7b7; }
  .sm-h { margin: 14px 0 2px; font-size: 11px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: #7c8ba1; }
  .sm-foot { border-top: 1px solid #1e293b; padding: 8px; text-align: center; font-size: 11px; color: #94a3b8; }
  .audio { display: flex; flex-direction: column; gap: 8px; margin-top: 22px; }
  .audio p { margin: 0; font-size: 11px; font-weight: 700; color: #94a3b8; letter-spacing: .06em; text-transform: uppercase; }
  .track-label { margin: 0 0 4px; font-size: 12px; font-weight: 600; color: #c7d3e3; }
  audio { width: 100%; height: 34px; }
  .page-label { margin-top: 20px; font-size: 11px; color: #64748b; text-align: center; }
  .notes { display: none; margin-top: 18px; border-left: 3px solid #34d399; background: #0f1c2e; padding: 12px 14px; font-size: 13px; line-height: 1.6; color: #b6c4d6; border-radius: 0 8px 8px 0; }
  .notes.open { display: block; }
  footer { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 24px; border-top: 1px solid #1e293b; }
  .dots { display: flex; gap: 6px; flex-wrap: wrap; }
  .dot { width: 8px; height: 8px; border-radius: 50%; background: #334155; }
  .dot.on { background: #34d399; }
  .count { font-size: 12px; color: #94a3b8; }
  @media (max-width: 640px) { .cards-four { grid-template-columns: 1fr; } }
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
      <button type="button" id="scriptBtn" title="Recording script (S)" style="display: none">Script</button>
      <button type="button" id="answersBtn" title="Show all answers (A)">Answers</button>
      <button type="button" id="notesBtn" title="Show teacher notes (N)">Notes</button>
      <button type="button" id="fullBtn" title="Fullscreen (F)">Fullscreen</button>
    </div>
  </header>
  <main id="stage"><div id="slide"></div></main>
  <footer>
    <button type="button" id="prev">← Back</button>
    <div class="dots" id="dots"></div>
    <span class="count" id="count"></span>
    <button type="button" id="next">Next →</button>
  </footer>
</div>
<div class="sm" id="scriptModal" hidden role="dialog" aria-modal="true" aria-label="Recording script">
  <div class="sm-head">
    <div>
      <strong>Recording script</strong>
      <span id="smMeta"></span>
    </div>
    <button type="button" id="smClose">Close</button>
  </div>
  <div class="sm-audio"><audio id="smAudio" controls preload="metadata"></audio></div>
  <div class="sm-body"><div class="sm-lines" id="smLines"></div></div>
  <div class="sm-foot">Click any line to jump the audio there · Space play/pause · Esc close</div>
</div>
<script>
const data = ${json};
let index = 0;
let notesOpen = false;
let answersOpen = false;

const titleEl = document.getElementById('lessonTitle');
const metaEl = document.getElementById('lessonMeta');
const slideEl = document.getElementById('slide');
const stageEl = document.getElementById('stage');
const dotsEl = document.getElementById('dots');
const countEl = document.getElementById('count');

titleEl.textContent = data.title;
metaEl.textContent = [data.subtitle, data.source, 'Pages ' + data.pages, data.level].filter(Boolean).join(' · ');

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function bulletList(items, className) {
  const list = el('ul', className || 'blist');
  items.forEach(function (item) { list.appendChild(el('li', '', item)); });
  return list;
}

function placedAudio(slide) {
  let placed = [];
  (slide.blocks || []).forEach(function (block) {
    if (block.kind === 'audio') placed = placed.concat(block.trackIds || []);
    else if (block.kind === 'exercise') placed = placed.concat(block.audioTrackIds || []);
  });
  return placed;
}

function transcriptBlocks(slide) {
  return (slide.blocks || []).filter(function (block) { return block.kind === 'transcript'; });
}

function scriptContext(slide) {
  const placed = placedAudio(slide);
  let track = null;
  (slide.audio || []).forEach(function (item) {
    if (!track && placed.indexOf(item.id) !== -1) track = item;
  });
  if (!track) track = (slide.audio || [])[0];
  if (!track) return null;

  let transcripts = transcriptBlocks(slide);
  if (!transcripts.length) {
    // Exercised replays often reuse the file scripted on an earlier slide.
    data.slides.some(function (other) {
      if (other === slide) return false;
      const sameFile = (other.audio || []).some(function (item) { return item.src === track.src; });
      if (!sameFile) return false;
      const found = transcriptBlocks(other);
      if (!found.length) return false;
      transcripts = found;
      return true;
    });
  }
  if (!transcripts.length) return null;
  return { transcripts: transcripts, track: track };
}

function audioBox(ids, tracks, caption) {
  const box = el('div', 'aud');
  box.appendChild(el('p', '', 'Audio'));
  (ids || []).forEach(function (id) {
    const track = (tracks || []).find(function (item) { return item.id === id; });
    if (!track) return;
    box.appendChild(el('div', 'track-label', track.label));
    const audio = el('audio');
    audio.controls = true;
    audio.preload = 'none';
    audio.src = track.src;
    audio.addEventListener('play', function () {
      document.querySelectorAll('audio').forEach(function (other) {
        if (other !== audio) other.pause();
      });
    });
    box.appendChild(audio);
  });
  if (caption) box.appendChild(el('span', 'caption', caption));
  return box;
}

function blockNode(block, tracks) {
  if (block.kind === 'bullets') return bulletList(block.items);

  if (block.kind === 'cards') {
    const grid = el('div', 'cards' + (block.items.length === 4 ? ' cards-four' : ''));
    block.items.forEach(function (item) {
      const card = el('div', 'card');
      card.appendChild(el('strong', '', item.title));
      if (item.body) card.appendChild(el('span', '', item.body));
      grid.appendChild(card);
    });
    return grid;
  }

  if (block.kind === 'table') {
    const box = el('div');
    const wrap = el('div', 'tbl-wrap');
    const table = el('table', 'tbl');
    const head = el('thead');
    const headRow = el('tr');
    block.headers.forEach(function (header) {
      const th = el('th');
      th.scope = 'col';
      th.textContent = header;
      headRow.appendChild(th);
    });
    head.appendChild(headRow);
    table.appendChild(head);
    const body = el('tbody');
    block.rows.forEach(function (row) {
      const tr = el('tr');
      row.forEach(function (cell) {
        tr.appendChild(el('td', '', cell));
      });
      body.appendChild(tr);
    });
    table.appendChild(body);
    wrap.appendChild(table);
    box.appendChild(wrap);
    if (block.caption) box.appendChild(el('p', 'caption', block.caption));
    return box;
  }

  if (block.kind === 'split') {
    const grid = el('div', 'split');
    [block.left, block.right].forEach(function (panel) {
      const box = el('div', 'panel');
      box.appendChild(el('h3', '', panel.title));
      box.appendChild(bulletList(panel.items));
      grid.appendChild(box);
    });
    return grid;
  }

  if (block.kind === 'callout') {
    if (block.tone === 'goal') {
      const box = el('div', 'goal');
      box.appendChild(el('strong', '', block.title || 'Today’s goal'));
      box.appendChild(el('p', '', block.body));
      return box;
    }
    const box = el('div', 'callout ' + block.tone);
    if (block.title) box.appendChild(el('strong', '', block.title));
    box.appendChild(el('p', '', block.body));
    return box;
  }

  if (block.kind === 'audio') return audioBox(block.trackIds, tracks, block.caption);

  if (block.kind === 'exercise') {
    const box = el('div', 'ex');
    if (block.title) box.appendChild(el('p', 'ex-title', block.title));
    if (block.instructions) box.appendChild(el('p', 'ex-instr', block.instructions));
    if (block.note) box.appendChild(el('p', 'ex-note', block.note));
    // The recording sits under the rubric, so the class can start it without
    // scrolling past the questions.
    if (block.audioTrackIds && block.audioTrackIds.length) {
      box.appendChild(audioBox(block.audioTrackIds, tracks));
    }
    const list = el('ol', 'ex-list');
    block.questions.forEach(function (question) {
      const li = el('li');
      const button = el('button', 'ex-item' + (answersOpen ? ' open' : ''));
      button.type = 'button';
      const head = el('span', 'ex-head');
      head.appendChild(el('span', 'ex-num', question.id));
      head.appendChild(el('span', 'ex-prompt', question.prompt));
      button.appendChild(head);
      const answer = el('span', 'ex-ans');
      answer.appendChild(el('span', 'ex-badge', 'Answer: ' + question.answer));
      if (question.explanation) answer.appendChild(el('span', 'ex-why', question.explanation));
      button.appendChild(answer);
      button.addEventListener('click', function () { button.classList.toggle('open'); });
      li.appendChild(button);
      list.appendChild(li);
    });
    box.appendChild(list);
    return box;
  }

  if (block.kind === 'drill') {
    const box = el('div', 'drill');
    if (block.title) box.appendChild(el('p', 'ex-title', block.title));
    if (block.instructions) box.appendChild(el('p', 'ex-instr', block.instructions));
    const bank = block.questions || [];
    const perSet = Math.max(1, Math.min(block.size || 10, 10));
    const setCount = Math.max(1, Math.ceil(bank.length / perSet));
    const tierLabel =
      block.tier === 'basic' ? 'Cơ bản' : block.tier === 'advanced' ? 'Nâng cao' : '';
    box.appendChild(
      el(
        'p',
        'drill-meta',
        (tierLabel ? tierLabel + ' · ' : '') +
          bank.length + ' câu · ' + setCount + ' bộ × ' + perSet +
          ' câu — trên ứng dụng, mỗi bộ hiện từng câu và được xáo lại mỗi lượt.',
      ),
    );

    const labels = {
      remember: 'Nhận biết',
      understand: 'Thông hiểu',
      apply: 'Vận dụng',
      analyze: 'Vận dụng cao',
    };

    // The printed deck keeps the authored order, chunked into the same sets the
    // app serves; the app itself reshuffles both the sets and the items.
    for (let setIndex = 0; setIndex < setCount; setIndex += 1) {
      const slice = bank.slice(setIndex * perSet, (setIndex + 1) * perSet);
      if (slice.length === 0) continue;
      box.appendChild(el('p', 'drill-set', 'Bộ ' + (setIndex + 1) + ' · ' + slice.length + ' câu'));
      const list = el('ol', 'drill-list');
      slice.forEach(function (question, questionIndex) {
        const li = el('li');
        const button = el('button', 'drill-item' + (answersOpen ? ' open' : ''));
        button.type = 'button';
        const head = el('span', 'drill-head');
        head.appendChild(el('span', 'ex-num', String(questionIndex + 1)));
        head.appendChild(el('span', 'lv lv-' + question.level, labels[question.level] || question.level));
        head.appendChild(el('span', 'ex-prompt', question.prompt));
        button.appendChild(head);

        if (question.tokens && question.tokens.length) {
          const tokens = el('span', 'tokens');
          question.tokens.forEach(function (token) {
            tokens.appendChild(el('span', 'tok', token));
          });
          button.appendChild(tokens);
        }

        if (question.pairs && question.pairs.length) {
          const pairs = el('span', 'pairs');
          question.pairs.forEach(function (pair) {
            const row = el('span', 'pair');
            row.appendChild(el('span', '', pair.left));
            row.appendChild(el('span', 'pair-slot', '…………'));
            pairs.appendChild(row);
          });
          button.appendChild(pairs);
        }

        if (question.options && question.options.length) {
          const opts = el('span', 'opts');
          question.options.forEach(function (option) {
            const correct = answersOpen && option === question.answer;
            opts.appendChild(el('span', 'opt' + (correct ? ' correct' : ''), option));
          });
          button.appendChild(opts);
        }

        const answer = el('span', 'ex-ans');
        if (question.pairs && question.pairs.length) {
          question.pairs.forEach(function (pair) {
            answer.appendChild(el('span', 'ex-why', pair.left + ' → ' + pair.right));
          });
        } else {
          answer.appendChild(el('span', 'ex-badge', 'Đáp án: ' + question.answer));
        }
        if (question.explanation) answer.appendChild(el('span', 'ex-why', question.explanation));
        button.appendChild(answer);
        button.addEventListener('click', function () { button.classList.toggle('open'); });
        li.appendChild(button);
        list.appendChild(li);
      });
      box.appendChild(list);
    }
    return box;
  }

  // The script lives in the full-screen modal, never inline.
  if (block.kind === 'transcript') return null;

  const list = el('ol', 'steps');
  block.items.forEach(function (item) {
    const li = el('li');
    li.appendChild(el('strong', '', item.title));
    if (item.body) li.appendChild(el('span', '', item.body));
    list.appendChild(li);
  });
  return list;
}

function render() {
  const slide = data.slides[index];
  slideEl.innerHTML = '';
  const wrap = el('div', 'slide');

  if (slide.kicker) wrap.appendChild(el('p', 'kicker', slide.kicker));
  wrap.appendChild(el('h1', '', slide.title));
  if (slide.lead) wrap.appendChild(el('p', 'lead', slide.lead));

  if (slide.blocks && slide.blocks.length) {
    const blocks = el('div', 'blocks');
    slide.blocks.forEach(function (block) {
      const node = blockNode(block, slide.audio);
      if (node) blocks.appendChild(node);
    });
    wrap.appendChild(blocks);
  }

  const placed = placedAudio(slide);
  const looseTracks = (slide.audio || []).filter(function (track) {
    return placed.indexOf(track.id) === -1;
  });

  if (looseTracks.length) {
    const box = el('div', 'audio');
    box.appendChild(el('p', '', 'Audio'));
    looseTracks.forEach(function (track) {
      const row = el('div');
      row.appendChild(el('div', 'track-label', track.label));
      const audio = el('audio');
      audio.controls = true;
      audio.preload = 'none';
      audio.src = track.src;
      audio.addEventListener('play', function () {
        document.querySelectorAll('audio').forEach(function (other) {
          if (other !== audio) other.pause();
        });
      });
      row.appendChild(audio);
      box.appendChild(row);
    });
    wrap.appendChild(box);
  }

  if (slide.pageLabel) wrap.appendChild(el('p', 'page-label', slide.pageLabel));

  if (slide.notes) {
    wrap.appendChild(el('div', 'notes' + (notesOpen ? ' open' : ''), slide.notes));
  }

  slideEl.appendChild(wrap);

  dotsEl.innerHTML = '';
  data.slides.forEach(function (_, i) {
    dotsEl.appendChild(el('span', 'dot' + (i === index ? ' on' : '')));
  });
  countEl.textContent = 'Slide ' + (index + 1) + ' / ' + data.slides.length;
  const hasExercise = (slide.blocks || []).some(function (block) {
    return block.kind === 'exercise' || block.kind === 'drill';
  });
  document.getElementById('answersBtn').style.display = hasExercise ? '' : 'none';
  document.getElementById('scriptBtn').style.display = scriptContext(slide) ? '' : 'none';
  stageEl.scrollTop = 0;
}

// ── Recording script modal ──────────────────────────────────────────────────
// The book ships no per-line timestamps, so each line's window is estimated
// from its length across the track's real duration. Clicking a line seeks
// there, which keeps the estimate honest and lets the modal be driven live.

let scriptOpen = false;
let smDuration = 0;
let smItems = [];
let smActive = -1;
const smEl = document.getElementById('scriptModal');
const smAudio = document.getElementById('smAudio');
const smLines = document.getElementById('smLines');
const smMeta = document.getElementById('smMeta');

function openScript() {
  const ctx = scriptContext(data.slides[index]);
  if (!ctx) return;
  document.querySelectorAll('audio').forEach(function (other) { other.pause(); });
  scriptOpen = true;
  smEl.hidden = false;
  smAudio.src = ctx.track.src;
  smMeta.textContent = ctx.track.label + (ctx.transcripts[0].source ? ' · ' + ctx.transcripts[0].source : '');
  smDuration = 0;
  smActive = -1;
  smItems = [];
  smLines.innerHTML = '';

  const lines = [];
  ctx.transcripts.forEach(function (block) {
    block.lines.forEach(function (line) { lines.push(line); });
  });
  let total = 0;
  lines.forEach(function (line) { if (line.text) total += line.text.length; });

  let consumed = 0;
  lines.forEach(function (line) {
    if (line.heading) smLines.appendChild(el('p', 'sm-h', line.heading));
    if (!line.text) return;
    const fraction = total ? consumed / total : 0;
    consumed += line.text.length;

    const button = el('button', 'sm-line');
    button.type = 'button';
    if (line.speaker) button.appendChild(el('b', '', line.speaker));
    const text = el('span', 'sm-text');
    const words = line.text.split(' ');
    const wordRefs = [];
    words.forEach(function (word, wordIndex) {
      const wordEl = el('span', 'w', word);
      wordRefs.push(wordEl);
      text.appendChild(wordEl);
      if (wordIndex < words.length - 1) text.appendChild(document.createTextNode(' '));
    });
    button.appendChild(text);
    button.addEventListener('click', function () { seekScript(fraction); });
    smLines.appendChild(button);
    smItems.push({ btn: button, words: wordRefs, fraction: fraction });
  });

  smAudio.currentTime = 0;
  smAudio.play().catch(function () {});
}

function closeScript() {
  if (!scriptOpen) return;
  scriptOpen = false;
  smEl.hidden = true;
  smAudio.pause();
}

function seekScript(fraction) {
  if (!smDuration) return;
  smAudio.currentTime = Math.max(0, Math.min(fraction * smDuration, smDuration));
  smAudio.play().catch(function () {});
  paintScript();
}

function paintScript() {
  if (!smItems.length) return;
  const current = smAudio.currentTime || 0;
  const starts = smItems.map(function (item) { return item.fraction * smDuration; });
  let active = 0;
  starts.forEach(function (start, itemIndex) {
    if (smDuration && current >= start) active = itemIndex;
  });

  smItems.forEach(function (item, itemIndex) {
    const on = itemIndex === active;
    item.btn.classList.toggle('on', on);
    if (!on) {
      item.words.forEach(function (word) { word.classList.remove('on'); });
      return;
    }
    const start = starts[itemIndex];
    const end = itemIndex + 1 < smItems.length ? starts[itemIndex + 1] : (smDuration || start);
    const ratio = end > start ? Math.min(1, Math.max(0, (current - start) / (end - start))) : 1;
    const spoken = Math.floor(ratio * item.words.length);
    item.words.forEach(function (word, wordIndex) { word.classList.toggle('on', wordIndex < spoken); });
  });

  if (active !== smActive) {
    smActive = active;
    smItems[active].btn.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
}

smAudio.addEventListener('loadedmetadata', function () {
  smDuration = smAudio.duration || 0;
  paintScript();
});
smAudio.addEventListener('timeupdate', paintScript);
document.getElementById('smClose').addEventListener('click', closeScript);
document.getElementById('scriptBtn').addEventListener('click', openScript);

function go(step) {
  closeScript();
  index = Math.max(0, Math.min(data.slides.length - 1, index + step));
  render();
}

document.getElementById('prev').addEventListener('click', function () { go(-1); });
document.getElementById('next').addEventListener('click', function () { go(1); });
document.getElementById('notesBtn').addEventListener('click', function () {
  notesOpen = !notesOpen;
  render();
});
document.getElementById('answersBtn').addEventListener('click', function () {
  answersOpen = !answersOpen;
  render();
});
document.getElementById('fullBtn').addEventListener('click', function () {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(function () {});
});
document.addEventListener('keydown', function (event) {
  if (scriptOpen) {
    if (event.key === 'Escape') closeScript();
    else if (event.key === ' ') {
      event.preventDefault();
      if (smAudio.paused) smAudio.play().catch(function () {});
      else smAudio.pause();
    }
    return;
  }
  if (event.key === 'ArrowRight' || event.key === 'PageDown' || event.key === ' ') { event.preventDefault(); go(1); }
  else if (event.key === 'ArrowLeft' || event.key === 'PageUp') { event.preventDefault(); go(-1); }
  else if (event.key === 'n' || event.key === 'N') { notesOpen = !notesOpen; render(); }
  else if (event.key === 'a' || event.key === 'A') { answersOpen = !answersOpen; render(); }
  else if (event.key === 's' || event.key === 'S') { if (scriptContext(data.slides[index])) openScript(); }
  else if (event.key === 'f' || event.key === 'F') { document.getElementById('fullBtn').click(); }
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
