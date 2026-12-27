// A small code editor: a transparent textarea over coloured text, on ruled paper.
import { bnNum } from './errors.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const TOKEN = /(#.*)|((?:\bf)?(?:"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?))|(\b\d+(?:\.\d+)?\b)|(\b(?:False|None|True|and|as|break|class|continue|def|elif|else|except|for|from|if|import|in|is|not|or|pass|return|try|while|print|input|int|float|str|len|range|sum|max|min)\b)/g;
const colour = (line) => {
  let html = '', at = 0;
  for (const m of line.matchAll(TOKEN)) {
    const cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'n' : 'k';
    html += esc(line.slice(at, m.index)) + `<span class="${cls}">${esc(m[0])}</span>`;
    at = m.index + m[0].length;
  }
  return html + esc(line.slice(at));
};

const KEYS = ['Tab', '"', '(', ')', ':', '=', '+', '-', '*', '/', '>', '<', '[', ']', ',', '_', '#'];

export function makeEditor(box, { code, label, lang, onChange = () => {}, onRun = () => {} }) {
  box.innerHTML = `<div class="ed"><div class="sheet"><div class="nums" aria-hidden="true"></div><div class="text"><pre aria-hidden="true"></pre>
    <textarea aria-label="${esc(label)}" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off"></textarea></div></div></div>
    <div class="keys">${KEYS.map((k) => `<button type="button" tabindex="-1" data-k="${esc(k)}">${esc(k)}</button>`).join('')}</div>`;
  const area = box.querySelector('textarea'), pre = box.querySelector('pre'), nums = box.querySelector('.nums');
  let bad = null;

  const draw = () => {
    const lines = area.value.split('\n');
    pre.innerHTML = lines.map((l, i) => `<span class="row${i + 1 === bad ? ' bad' : ''}">${colour(l) || ' '}</span>`).join('');
    nums.innerHTML = lines.map((_, i) => `<i class="${i + 1 === bad ? 'bad' : ''}">${lang === 'bn' ? bnNum(i + 1) : i + 1}</i>`).join('');
  };
  // execCommand keeps the browser's own undo working
  const type = (text) => { area.focus(); if (!document.execCommand('insertText', false, text)) { area.setRangeText(text, area.selectionStart, area.selectionEnd, 'end'); changed(); } };
  const changed = () => { bad = null; draw(); onChange(area.value); };

  let leaving = false; // Escape, then Tab, moves out of the editor
  area.addEventListener('input', changed);
  area.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); return onRun(); }
    if (e.key === 'Tab' && !leaving && !e.shiftKey) { e.preventDefault(); return type('    '); }
    if (e.key === 'Enter' && !e.isComposing) {
      const line = area.value.slice(0, area.selectionStart).split('\n').pop();
      const pad = line.match(/^ */)[0] + (/:\s*$/.test(line) ? '    ' : '');
      if (pad) { e.preventDefault(); type('\n' + pad); }
    }
    leaving = e.key === 'Escape';
  });
  box.querySelector('.keys').addEventListener('pointerdown', (e) => e.preventDefault()); // keep the phone keyboard open
  box.querySelector('.keys').addEventListener('click', (e) => { const k = e.target.dataset.k; if (k) type(k === 'Tab' ? '    ' : k); });

  area.value = code;
  draw();
  return {
    get value() { return area.value; },
    set value(v) { area.value = v; changed(); },
    mark(n) { bad = n; draw(); },
    fixLine(n, text) { const l = area.value.split('\n'); l[n - 1] = text; area.value = l.join('\n'); changed(); },
  };
}
