import { LESSONS } from './lessons.js';
import { explain, bnNum } from './errors.js';
import { runPython, warmUp } from './python.js';
import { makeEditor, esc } from './editor.js';

const $ = (s, el = document) => el.querySelector(s);

/* ---------- Saved in this browser only: language, finished lessons, code, mistakes ---------- */
const KEY = 'kodpath.v1';
const saved = { lang: 'bn', done: {}, code: {}, mistakes: {} };
try { Object.assign(saved, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* private mode: start fresh */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* still works, just not remembered */ } };
const asked = new URLSearchParams(location.search).get('lang');
if (asked === 'en' || asked === 'bn') saved.lang = asked;

const t = (pair) => (Array.isArray(pair) ? pair[saved.lang === 'bn' ? 0 : 1] : pair);
const num = (n) => (saved.lang === 'bn' ? bnNum(n) : String(n));

const UI = {
  run: ['চালাও', 'Run'], check: ['মিলিয়ে দেখো', 'Check answer'], reset: ['শুরুর কোড', 'Reset code'],
  out: ['পর্দায় যা এল', 'Output'], nothing: ['কিছু ছাপা হয়নি। দেখতে চাইলে print লাগবে।', 'Nothing was printed. Use print to show something.'],
  send: ['দাও', 'Enter'], answer: ['তোমার উত্তর', 'Your answer'], editor: ['কোড লেখার জায়গা। বের হতে Escape, তারপর Tab।', 'Code editor. Press Escape, then Tab, to leave.'],
  loading: ['Python আসছে, প্রথমবার একটু সময় লাগে', 'Getting Python, the first time takes a moment'], running: ['চলছে', 'Running'],
  failed: ['Python আনা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করো।', 'Python could not be loaded. Check your internet and try again.'],
  how: ['কী করবে', 'What to do'], apply: ['লাইনটা ঠিক করে দাও', 'Fix this line for me'], raw: ['Python আসলে যা বলেছে', 'What Python actually said'],
  yours: ['তোমার ফল', 'Your output'], want: ['যা আসার কথা', 'Expected'],
};

/* ---------- Pieces used on several pages ---------- */
function noteHTML(e, withButton) {
  const where = e.lineNo ? (saved.lang === 'bn' ? `${num(e.lineNo)} নম্বর লাইনে: ` : `Line ${e.lineNo}: `) : '';
  return `<section class="note"><h3>${esc(where + t(e.title))}</h3><p>${esc(t(e.why))}</p><p><b>${t(UI.how)}:</b> ${esc(t(e.fix))}</p>
    ${e.after ? `<div class="fix"><div><del>${esc(e.before)}</del></div><div><ins>${esc(e.after)}</ins></div></div>` : ''}
    ${e.after && withButton ? `<button class="btn apply">${t(UI.apply)}</button>` : ''}
    <details><summary>${t(UI.raw)}</summary><code lang="en">${esc(e.raw)}</code></details></section>`;
}

/** An editor with its buttons and results. `lesson` adds answer checking. */
function makePad(box, { code, key, lesson, remember = true, onPass }) {
  box.classList.add('pad');
  box.innerHTML = `<div class="slot"></div><div class="bar"><button class="btn main run">${t(UI.run)}</button>
    ${lesson ? `<button class="btn check">${t(UI.check)}</button>` : ''}<button class="btn reset">${t(UI.reset)}</button><span class="state" role="status"></span></div><div class="result" aria-live="polite"></div>`;
  const result = $('.result', box), state = $('.state', box), buttons = box.querySelectorAll('.bar .btn');
  const ed = makeEditor($('.slot', box), {
    code: (key && saved.code[key]) ?? code, label: t(UI.editor), lang: saved.lang,
    onChange: (v) => { if (key) { saved.code[key] = v; save(); } },
    onRun: () => run(),
  });

  async function python(inputs, after) {
    buttons.forEach((b) => (b.disabled = true));
    state.textContent = t(UI[pyState === 'ready' ? 'running' : 'loading']);
    try { return await runPython(ed.value, inputs, after); }
    catch { result.innerHTML = `<div class="out">${t(UI.failed)}</div>`; return null; }
    finally { buttons.forEach((b) => (b.disabled = false)); state.textContent = ''; }
  }
  function showError(error, out = '') {
    const e = explain(error, ed.value);
    if (remember) {
      const m = (saved.mistakes[e.id] ||= { count: 0 });
      Object.assign(m, { count: m.count + 1, error, line: e.before });
      save();
    }
    ed.mark(e.lineNo);
    result.innerHTML = (out ? `<div class="out"><h4>${t(UI.out)}</h4><pre>${esc(out)}</pre></div>` : '') + noteHTML(e, true);
    const fix = $('.apply', result);
    if (fix) fix.onclick = () => { ed.fixLine(e.lineNo, e.after); run(); };
  }
  async function run(inputs = []) {
    ed.mark(null);
    const r = await python(inputs);
    if (!r) return;
    if (r.error) return showError(r.error, r.out);
    result.innerHTML = `<div class="out"><h4>${t(UI.out)}</h4><pre>${r.out || r.needInput ? esc(r.out) : t(UI.nothing)}</pre>
      ${r.needInput ? `<form><input id="ask" aria-label="${t(UI.answer)}" placeholder="${t(UI.answer)}" autocomplete="off"><button class="btn main">${t(UI.send)}</button></form>` : ''}</div>`;
    const form = $('form', result);
    if (form) {
      form.onsubmit = (e) => { e.preventDefault(); run([...inputs, form.elements[0].value]); };
      form.elements[0].focus({ preventScroll: true });
    }
  }
  async function check() {
    ed.mark(null);
    const tidy = (s) => (s || '').split('\n').map((l) => l.trimEnd()).join('\n').trim();
    const fail = (html) => { result.innerHTML = `<section class="note">${html}</section>`; };
    for (const c of lesson.cases) {
      const r = await python(c.inputs || [], c.after);
      if (!r) return;
      if (r.error) return showError(r.error, r.out);
      if (r.needInput) return fail(`<h3>${t(['কোড বেশিবার উত্তর চাইছে', 'The code asks for too many answers'])}</h3><p>${t([`এই কাজে ${num((c.inputs || []).length)} বার input লাগবে।`, `This task needs input ${(c.inputs || []).length} time(s).`])}</p>`);
      const pairs = [];
      if (c.out) pairs.push([tidy(r.out), c.out]);
      if (c.last) pairs.push([tidy(r.out).split('\n').pop(), c.last]);
      if (c.afterOut) pairs.push([tidy(r.after), c.afterOut]);
      const miss = pairs.find(([got, want]) => got !== want);
      if (miss) {
        const used = c.inputs ? `<p>${t(['এই উত্তর দিয়ে দেখেছি', 'We tried it with'])}: <b>${esc(c.inputs.join(', '))}</b></p>` : c.afterOut === miss[1] ? `<p>${t(['এটা চালিয়ে দেখেছি', 'We ran this'])}: <code>${esc(c.after)}</code></p>` : '';
        return fail(`<h3>${t(['কোড চলেছে, কিন্তু ফল মেলেনি', 'The code runs, but the result is different'])}</h3>${used}
          <div class="cmp"><div><h4>${t(UI.yours)}</h4><pre class="fix"><div>${esc(miss[0]) || '&nbsp;'}</div></pre></div><div><h4>${t(UI.want)}</h4><pre class="fix"><div>${esc(miss[1])}</div></pre></div></div>`);
      }
    }
    const plain = ed.value.replace(/#.*/g, '');
    const rule = (lesson.must || []).find(([re]) => !re.test(plain));
    if (rule) return fail(`<h3>${t(['ফল ঠিক, আর একটু বাকি', 'Right result, one thing left'])}</h3><p>${esc(t(rule[1]))}</p>`);
    onPass(result);
  }

  $('.run', box).onclick = () => run();
  if (lesson) $('.check', box).onclick = check;
  $('.reset', box).onclick = () => { ed.value = code; result.innerHTML = ''; };
  return { ed, run, showError };
}

let pyState = 'loading';
const startPython = () => warmUp((s) => {
  pyState = s;
  // Once Python has loaded, keep a copy so that lessons work without internet
  if (s === 'ready' && 'caches' in self && navigator.serviceWorker?.controller) caches.open('kodpath-1').then(async (c) => {
    for (const f of ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']) {
      const url = new URL('vendor/pyodide/' + f, document.baseURI).href;
      if (!(await c.match(url))) await c.add(url);
    }
  }).catch(() => {});
});

/* ---------- Pages ---------- */
const DEMOS = [
  { name: ['বাঁকা উদ্ধৃতি', 'Curly quotes'], code: 'print(“হ্যালো, বন্ধু”)', error: { type: 'SyntaxError', msg: "invalid character '“' (U+201C)", line: 1 } },
  { name: ['বাংলা সংখ্যা', 'Bangla digits'], code: 'dam = ৫০\nprint(dam * 2)' },
  { name: ['ভুলে যাওয়া :', 'Missing colon'], code: 'if 10 > 3\n    print("বড়")' },
  { name: ['বড় হাতের P', 'Capital P'], code: 'Print("চা খাব")' },
];

function home(main) {
  const done = LESSONS.filter((_, i) => saved.done[i + 1]).length;
  const next = LESSONS.findIndex((_, i) => !saved.done[i + 1]) + 1 || 1;
  main.innerHTML = `
  <section class="hero"><div class="wrap">
    <div><h1>${t(['ভুল করো, বাংলায় বোঝো, Python শেখো', 'Make mistakes. Understand them in Bangla. Learn Python.'])}</h1>
      <p>${t(['কোডে ভুল হলে Python কঠিন ইংরেজিতে বকা দেয়। কোডপাঠ সেটা সহজ বাংলায় বুঝিয়ে দেয়, আর ঠিক লাইনটা পাশে লিখে দেখায়।', 'When code goes wrong, Python complains in difficult English. Kodpath explains it in plain Bangla and shows what the line should look like.'])}</p>
      <div class="acts"><a class="btn main" href="#lesson-${next}">${done ? t([`${num(next)} নম্বর পাঠে যাও`, `Go to lesson ${next}`]) : t(['প্রথম পাঠ শুরু করো', 'Start the first lesson'])}</a><a class="btn" href="#practice">${t(['খোলা পাতা', 'Blank page'])}</a></div></div>
    <div><div class="tries"><span>${t(['একটা ভুল বেছে দেখো:', 'Try a mistake:'])}</span>${DEMOS.map((d, i) => `<button data-i="${i}" aria-pressed="${!i}">${t(d.name)}</button>`).join('')}</div><div id="demo"></div></div>
  </div></section>
  <section class="toc"><div class="wrap"><header><h2>${t(['সূচিপত্র', 'Contents'])}</h2><div><span>${t([`${num(LESSONS.length)}টা পাঠের ${num(done)}টা শেষ`, `${done} of ${LESSONS.length} lessons done`])}</span><div class="meter"><i style="width:${(done / LESSONS.length) * 100}%"></i></div></div></header>
    <ol>${LESSONS.map((l, i) => `<li><a href="#lesson-${i + 1}"><span class="no">${num(i + 1)}</span><span><h3>${t(l.title)}</h3><small>${t(l.about)}</small></span>${saved.done[i + 1] ? `<span class="tick">${t(['শেষ', 'Done'])}</span>` : ''}</a></li>`).join('')}</ol></div></section>
  <section class="facts"><div class="wrap">
    <div><h3>${t(['ফোনেই চলে', 'Works on a phone'])}</h3><p>${t(['কম্পিউটার বা কিছু ইনস্টল করা লাগে না। কোডের চিহ্নগুলো লেখার জায়গার নিচেই আছে।', 'No computer and nothing to install. The signs that code needs sit right under the editor.'])}</p></div>
    <div><h3>${t(['অ্যাকাউন্ট নেই', 'No account'])}</h3><p>${t(['তোমার কোড আর অগ্রগতি শুধু এই ব্রাউজারে থাকে। কোথাও পাঠানো হয় না।', 'Your code and progress stay in this browser. Nothing is sent anywhere.'])}</p></div>
    <div><h3>${t(['আসল Python', 'Real Python'])}</h3><p>${t(['এখানে যা শিখবে, পরে কম্পিউটারেও ঠিক সেভাবেই চলবে।', 'What you learn here works the same way on a computer later.'])}</p></div>
  </div></section>`;
  const pads = $('#demo');
  let pad = makePad(pads, { code: DEMOS[0].code, remember: false });
  pad.showError(DEMOS[0].error);
  main.querySelectorAll('.tries button').forEach((b) => (b.onclick = () => {
    main.querySelectorAll('.tries button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    pad = makePad(pads, { code: DEMOS[b.dataset.i].code, remember: false });
    startPython();
    pad.run();
  }));
}

function lesson(main, n) {
  const l = LESSONS[n - 1];
  startPython();
  main.innerHTML = `
  <section class="lhead"><div class="wrap"><span class="no">${num(n)}</span><div><h1>${t(l.title)}</h1><p>${t(l.about)}</p></div></div></section>
  <section class="part"><div class="wrap"><div><h2>${t(['পড়ো', 'Read'])}</h2>${l.read.map((p) => `<p>${t(p)}</p>`).join('')}</div><div id="example"></div></div></section>
  <section class="part"><div class="wrap"><div><h2>${t(['ভাবো', 'Think'])}</h2><p>${t(l.quiz.q)}</p></div><div><div class="opts">${l.quiz.options.map((o, i) => `<button data-i="${i}">${esc(t(o))}</button>`).join('')}</div><p class="why" role="status"></p></div></div></section>
  <section class="part"><div class="wrap"><div><h2>${t(['নিজে লেখো', 'Write it yourself'])}</h2><p>${t(l.task)}</p><details class="hint"><summary>${t(['একটু ইশারা দাও', 'Give me a hint'])}</summary><p>${esc(t(l.hint))}</p></details></div><div id="task"></div></div></section>
  <div class="pager"><div class="wrap">${n > 1 ? `<a class="btn" href="#lesson-${n - 1}">${t(['আগের পাঠ', 'Previous lesson'])}</a>` : '<span></span>'}${n < LESSONS.length ? `<a class="btn" href="#lesson-${n + 1}">${t(['পরের পাঠ', 'Next lesson'])}</a>` : `<a class="btn" href="#home">${t(['সূচিপত্র', 'Contents'])}</a>`}</div></div>`;
  makePad($('#example'), { code: l.example });
  makePad($('#task'), { code: l.start, key: n, lesson: l, onPass(result) {
    saved.done[n] = true; save();
    const all = LESSONS.every((_, i) => saved.done[i + 1]);
    result.innerHTML = `<section class="good"><h3>${all ? t(['সব পাঠ শেষ! তুমি এখন Python লিখতে পারো।', 'All lessons done! You can write Python now.']) : t(['একদম ঠিক!', 'Exactly right!'])}</h3><p>${t([`${num(n)} নম্বর পাঠ শেষ হলো।`, `Lesson ${n} is done.`])}</p>
      <a class="btn" href="${n < LESSONS.length ? `#lesson-${n + 1}` : '#practice'}">${n < LESSONS.length ? t(['পরের পাঠ', 'Next lesson']) : t(['খোলা পাতায় নিজে কিছু বানাও', 'Build something on the blank page'])}</a></section>`;
  } });
  main.querySelectorAll('.opts button').forEach((b) => (b.onclick = () => {
    const right = +b.dataset.i === l.quiz.answer;
    b.classList.add(right ? 'right' : 'wrong');
    if (right) main.querySelectorAll('.opts button').forEach((x) => (x.disabled = true)); else b.disabled = true;
    $('.why', main).innerHTML = right ? `<b>${t(['ঠিক।', 'Right.'])}</b> ${esc(t(l.quiz.why))}` : t(['এটা না। আরেকটা দেখো।', 'Not this one. Try another.']);
  }));
}

function mistakes(main) {
  const list = Object.values(saved.mistakes).sort((a, b) => b.count - a.count);
  main.innerHTML = `<section class="page"><div class="wrap"><header><h1>${t(['ভুলের খাতা', 'My mistakes'])}</h1><p>${list.length
    ? t(['যে ভুল তুমি বেশি করো, সেটা সবার আগে। পাঠে ফেরার আগে একবার চোখ বুলিয়ে নাও।', 'The mistake you make most comes first. Look through them before the next lesson.'])
    : t(['এখনো কোনো ভুল জমা হয়নি। পাঠে কোড চালাও, ভুল হলে ব্যাখ্যাসহ এখানে থেকে যাবে।', 'No mistakes yet. Run some code in a lesson, and any mistake will be kept here with its explanation.'])}</p></header>
    ${list.length ? `<div class="errs">${list.map((m) => {
      const e = explain(m.error, m.line, m.line);
      return `<article>${noteHTML({ ...e, lineNo: null })}<p class="count">${t([`${num(m.count)} বার হয়েছে`, `Happened ${m.count} time${m.count > 1 ? 's' : ''}`])}</p></article>`;
    }).join('')}</div><div class="acts" style="margin-top:26px"><button class="btn" id="wipe">${t(['খাতা মুছে নতুন করে শুরু', 'Clear the notebook'])}</button></div>` : `<a class="btn main" href="#lesson-1">${t(['প্রথম পাঠ শুরু করো', 'Start the first lesson'])}</a>`}</div></section>`;
  const wipe = $('#wipe');
  if (wipe) wipe.onclick = () => { saved.mistakes = {}; save(); mistakes(main); };
}

function practice(main) {
  startPython();
  main.innerHTML = `<section class="page"><div class="wrap"><header><h1>${t(['খোলা পাতা', 'Blank page'])}</h1><p>${t(['যা ইচ্ছা লেখো আর চালাও। তোমার লেখা এই ব্রাউজারে থেকে যাবে।', 'Write and run anything you like. It stays in this browser.'])}</p></header><div id="free"></div></div></section>`;
  makePad($('#free'), { key: 'free', code: 'import random\n\nnaam = input("তোমার নাম? ")\nkhabar = ["ভুনা খিচুড়ি", "ফুচকা", "পান্তা-ইলিশ"]\nprint(naam, "আজ খাবে", random.choice(khabar))\n' });
}

/* ---------- Frame: header, footer, which page to show ---------- */
function show() {
  const hash = location.hash.slice(1) || 'home';
  if (hash === 'main') return;
  const n = +(hash.match(/^lesson-(\d+)$/) || [])[1];
  document.documentElement.lang = saved.lang;
  const link = (id, pair) => `<a href="#${id}"${hash === id ? ' aria-current="page"' : ''}>${t(pair)}</a>`;
  $('#top').innerHTML = `<div class="wrap"><a class="logo" href="#home"><img src="icon.svg" alt="">${t(['কোডপাঠ', 'Kodpath'])}</a>
    <nav>${link('home', ['পাঠ', 'Lessons'])}${link('mistakes', ['ভুলের খাতা', 'My mistakes'])}${link('practice', ['খোলা পাতা', 'Blank page'])}</nav>
    <button id="lang" lang="${saved.lang === 'bn' ? 'en' : 'bn'}">${saved.lang === 'bn' ? 'English' : 'বাংলা'}</button></div>`;
  $('#lang').onclick = () => { saved.lang = saved.lang === 'bn' ? 'en' : 'bn'; save(); show(); };
  $('#foot').innerHTML = `<div class="wrap"><span>${t(['কোডপাঠ, বাংলাভাষী নতুনদের জন্য', 'Kodpath, for Bangla-speaking beginners'])}</span><span>${t(['ব্রাউজারে Python চালায় Pyodide', 'Python in the browser by Pyodide'])}</span></div>`;
  const main = $('#main');
  if (n >= 1 && n <= LESSONS.length) lesson(main, n);
  else ({ mistakes, practice }[hash] || home)(main);
  const h1 = $('h1', main).textContent;
  document.title = hash === 'home' || (!n && !['mistakes', 'practice'].includes(hash)) ? t(['কোডপাঠ: বাংলায় Python', 'Kodpath: Python in Bangla']) : `${h1} | ${t(['কোডপাঠ', 'Kodpath'])}`;
}
addEventListener('hashchange', () => { show(); scrollTo(0, 0); $('#main').focus({ preventScroll: true }); });
show();

if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
