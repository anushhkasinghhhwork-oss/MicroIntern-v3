// Project rating: Gemini through the server, or a simple rule-based check without it
import { CATEGORY_LABELS } from './seed-data.js';
import { esc, getCurrentUser } from './auth.js';

const KEY = 'microintern_ratings';
const WANTED = {
  design: ['poster', 'logo', 'menu', 'banner', 'brand', 'flyer'],
  data: ['excel', 'sheet', 'inventory', 'clean', 'records', 'invoice'],
  content: ['caption', 'blog', 'product', 'description', 'copy', 'post'],
  marketing: ['instagram', 'campaign', 'audience', 'calendar', 'whatsapp', 'offer'],
  dev: ['website', 'landing', 'responsive', 'form', 'html', 'mobile'],
  video: ['reel', 'edit', 'caption', 'short', 'promo', 'thumbnail'],
  research: ['survey', 'competitor', 'market', 'price', 'report', 'source'],
};
const $ = (id) => document.getElementById(id);

const readHistory = () => {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
};

const basicRating = (category, text) => {
  const lower = text.toLowerCase();
  const hits = WANTED[category].filter((w) => lower.includes(w));
  const words = lower.split(/\s+/).filter(Boolean).length;
  const goal = /client|business|shop|cafe|customer/.test(lower);
  const result = /result|increase|saved|improve|sales/.test(lower);
  const score = Math.min(100, 25 + hits.length * 10 + Math.min(25, Math.floor(words / 4)) + (goal ? 10 : 0) + (result ? 10 : 0));
  const strengths = hits.length ? [`Mentions work businesses ask for: ${hits.join(', ')}`] : [];
  const improvements = [];
  if (hits.length < 3) improvements.push(`Where true, describe work such as: ${WANTED[category].join(', ')}`);
  if (words < 80) improvements.push('Explain your process and what you delivered in more detail');
  if (!goal) improvements.push('Say which business or customer it is for');
  if (!result) improvements.push('Add the result or benefit for the business');
  return { score, strengths, improvements };
};

const toBase64 = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(',')[1]);
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

const list = (title, items) =>
  items?.length ? `<p><strong>${title}</strong></p><ul style="padding-left:1.2rem;">${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : '';

const showHistory = () => {
  const me = getCurrentUser()?.email || 'guest';
  const mine = readHistory().filter((r) => r.user === me).slice(0, 5);
  $('r-history').innerHTML = list('Your recent ratings', mine.map((r) => `${r.title}: ${r.score}/100 (${r.source})`));
};

$('r-cat').innerHTML = Object.entries(CATEGORY_LABELS).map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
showHistory();

$('rate-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const file = $('r-file').files[0];
  const out = $('r-result');
  if (file.size > 3 * 1024 * 1024) { out.textContent = 'This file is over 3 MB. Upload a smaller one.'; return; }
  const btn = e.target.querySelector('button');
  btn.disabled = true;
  out.textContent = 'Rating your project…';

  const title = $('r-title').value.trim();
  const category = $('r-cat').value;
  const desc = $('r-desc').value.trim();
  const isText = !/\.(png|jpe?g|webp|pdf)$/i.test(file.name);
  let rating;
  let source = 'AI';
  try {
    const res = await fetch('/api/rate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, category, desc, fileName: file.name, mimeType: isText ? 'text/plain' : file.type, data: await toBase64(file) }),
    });
    if (!res.ok) throw new Error('AI unavailable');
    rating = await res.json();
    if (typeof rating.score !== 'number') throw new Error('Bad reply');
  } catch {
    source = 'Basic check';
    rating = basicRating(category, `${title} ${desc} ${isText ? await file.text() : ''}`);
  }

  out.innerHTML = `<h2>${esc(rating.score)}/100</h2>
    <p class="form-note">${source === 'AI' ? 'Rated by Gemini AI' : `Basic keyword check, not AI${isText ? '' : '. Your image or PDF was not examined'}`}</p>
    ${list('Strengths', rating.strengths)}${list('To improve', rating.improvements)}`;
  try {
    const entry = { user: getCurrentUser()?.email || 'guest', title, category, score: rating.score, source };
    localStorage.setItem(KEY, JSON.stringify([entry, ...readHistory()].slice(0, 30)));
  } catch { /* storage full or blocked */ }
  showHistory();
  btn.disabled = false;
});
