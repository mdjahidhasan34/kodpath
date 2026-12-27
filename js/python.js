// Page side of the Python worker: start it, send code, and stop code that never ends.
const LIMIT_MS = 5000;
let library; // address of the downloaded standard library, kept so a restart is quick
const getLibrary = () => (library ||= fetch(new URL('../vendor/pyodide/python_stdlib.zip', import.meta.url))
  .then((r) => { if (!r.ok) throw new Error('standard library: ' + r.status); return r.blob(); })
  .then((b) => URL.createObjectURL(b))
  .catch((e) => { library = null; throw e; }));
let worker, readyPromise, waiting = new Map(), nextId = 1, onStatus = () => {};

function start() {
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  readyPromise = new Promise((ok, bad) => {
    getLibrary().then((url) => worker?.postMessage({ library: url }), bad);
    worker.onerror = (e) => bad(new Error(e.message || 'worker failed'));
    worker.onmessage = ({ data }) => {
      if (data.ready) { onStatus('ready'); return ok(); }
      if (data.failed) return bad(new Error(data.failed));
      const job = waiting.get(data.id);
      if (!job) return;
      if (data.started) {
        job.timer = setTimeout(() => {
          worker.terminate();
          waiting.clear();
          start();
          job.done({ out: '', needInput: false, after: null, error: { type: 'EndlessLoop', msg: '', line: null } });
        }, LIMIT_MS);
        return;
      }
      clearTimeout(job.timer);
      waiting.delete(data.id);
      job.done(data.result);
    };
  });
  readyPromise.catch(() => { onStatus('failed'); worker = null; });
}

export function warmUp(status) {
  if (status) onStatus = status;
  if (!worker) { onStatus('loading'); start(); }
}

export async function runPython(code, inputs = [], after = '') {
  warmUp();
  await readyPromise;
  return new Promise((done) => {
    const id = nextId++;
    waiting.set(id, { done });
    worker.postMessage({ id, code, inputs, after });
  });
}
