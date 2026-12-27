// Runs the learner's Python away from the page, so an endless loop can never freeze it.
// The page stops a runaway program by ending this worker and starting a new one.
import { loadPyodide } from '../vendor/pyodide/pyodide.mjs';

const RUNNER = `
import sys, io, json, traceback, builtins

class _NeedInput(BaseException):
    pass

class _TooMuch(BaseException):
    pass

class _Out(io.TextIOBase):
    def __init__(self):
        self.parts, self.size = [], 0
    def writable(self):
        return True
    def write(self, s):
        self.parts.append(s)
        self.size += len(s)
        if self.size > 20000:
            raise _TooMuch()
        return len(s)
    def text(self):
        return ''.join(self.parts)

def _run(code, inputs_json, after):
    """Run code from the top. input() reads the answers given so far; when they
    run out we stop and ask the page for one more, then run again."""
    answers = iter(json.loads(inputs_json))
    out = _Out()
    res = {'out': '', 'error': None, 'needInput': False, 'after': None}

    def ask(prompt=''):
        out.write(str(prompt))
        try:
            value = next(answers)
        except StopIteration:
            raise _NeedInput()
        out.write(value + '\\n')
        return value

    space = {'__name__': '__main__', 'input': ask}
    old = sys.stdout
    sys.stdout = out
    try:
        exec(compile(code, 'main.py', 'exec'), space)
        if after:
            res['out'] = out.text()
            out.parts = []
            exec(compile(after, 'check.py', 'exec'), space)
            res['after'] = out.text()
    except _NeedInput:
        res['needInput'] = True
    except _TooMuch:
        res['error'] = {'type': 'TooMuchOutput', 'msg': '', 'line': None}
    except SystemExit:
        pass
    except BaseException as e:
        te = traceback.TracebackException(type(e), e, e.__traceback__)
        last = list(te.format_exception_only())[-1].strip()
        name = type(e).__name__
        msg = last[len(name) + 2:] if last.startswith(name + ':') else str(e)
        if isinstance(e, SyntaxError):
            line = e.lineno
            msg = e.msg
        else:
            lines = [f.lineno for f in te.stack if f.filename == 'main.py']
            line = lines[-1] if lines else None
        res['error'] = {'type': name, 'msg': msg, 'line': line}
    finally:
        sys.stdout = old
    if res['after'] is None:
        res['out'] = out.text()
    return json.dumps(res)
`;

// The page fetches Python's standard library and sends its address in the first message
let begin;
const library = new Promise((ok) => { begin = ok; });

const ready = (async () => {
  const py = await loadPyodide({ indexURL: new URL('../vendor/pyodide/', import.meta.url).href, stdLibURL: await library });
  py.runPython(RUNNER);
  return py.globals.get('_run');
})();

ready.then(
  () => postMessage({ ready: true }),
  (e) => postMessage({ failed: String(e) }),
);

onmessage = async ({ data }) => {
  if (data.library) return begin(data.library);
  const run = await ready;
  postMessage({ id: data.id, started: true });
  postMessage({ id: data.id, result: JSON.parse(run(data.code, JSON.stringify(data.inputs || []), data.after || '')) });
};
