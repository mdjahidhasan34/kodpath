// Turns a Python error into an explanation a beginner can act on, in Bangla and English.
// Every text is a pair: [Bangla, English]. `id` groups the same kind of mistake in the notebook.

export const bnNum = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);

const TYPES = {
  int: ['পূর্ণসংখ্যা', 'whole number'], str: ['লেখা', 'text'], float: ['দশমিক সংখ্যা', 'decimal number'],
  list: ['তালিকা', 'list'], NoneType: ['কিছুই না (None)', 'nothing (None)'], bool: ['True/False', 'True/False'],
  dict: ['অভিধান', 'dictionary'], function: ['ফাংশন', 'function'],
};
const kind = (t) => { const k = TYPES[t] || [t, t]; return [`${k[0]} (${t})`, `${k[1]} (${t})`]; };

const SWAPS = {
  '“': '"', '”': '"', '„': '"', '‘': "'", '’': "'", '×': '*', '÷': '/', '−': '-', '–': '-', '—': '-',
  '，': ',', '；': ';', '：': ':', '（': '(', '）': ')', '।': '',
};
const digitsToEnglish = (s) => s.replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d));
const KEYWORDS = 'False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'.split(' ');

// Each rule: [error type or null, pattern on Python's message, (match, line, code, error) => explanation or null]
const RULES = [
  ['EndlessLoop', /^/, () => ({
    id: 'endless',
    title: ['প্রোগ্রাম থামছিল না', 'The program never stopped'],
    why: ['৫ সেকেন্ড পরেও কোড চলছিল, তাই আমরা থামিয়ে দিয়েছি। সাধারণত while-এর শর্ত কখনো মিথ্যা না হলে এমন হয়।', 'It was still running after 5 seconds, so we stopped it. This usually means a while condition never becomes false.'],
    fix: ['লুপের ভেতরে এমন একটা লাইন রাখো যা শর্তটা বদলায়, যেমন n = n + 1।', 'Inside the loop, add a line that changes the condition, such as n = n + 1.'],
  })],
  ['TooMuchOutput', /^/, () => ({
    id: 'endless',
    title: ['অনেক বেশি লেখা ছাপা হচ্ছিল', 'It was printing far too much'],
    why: ['লুপটা থামছিল না এবং বারবার print করছিল।', 'The loop did not stop and kept on printing.'],
    fix: ['লুপের ভেতরে শর্ত বদলানোর লাইন আছে কিনা দেখো, যেমন n = n + 1।', 'Check that something inside the loop changes the condition, such as n = n + 1.'],
  })],

  // Characters Python cannot read: the ones a Bangla keyboard or a phone produces
  ['SyntaxError', /invalid character '([০-৯])'/, (m, line) => ({
    id: 'bangla-digit',
    title: ['কোডে বাংলা সংখ্যা আছে', 'There is a Bangla digit in the code'],
    why: [`Python কোডে সংখ্যা ইংরেজিতে লিখতে হয়। এখানে "${m[1]}" আছে।`, `Numbers in Python code must use English digits. Here there is "${m[1]}".`],
    fix: ['ইংরেজি কিবোর্ডে সংখ্যাটা লেখো। উদ্ধৃতির ভেতরে বাংলা সংখ্যা চলবে।', 'Type the number with an English keyboard. Bangla digits are fine inside quotes.'],
    line: digitsToEnglish(line),
  })],
  ['SyntaxError', /invalid character '([“”„‘’])'/, (m, line) => ({
    id: 'smart-quote',
    title: ['উদ্ধৃতি চিহ্নটা বাঁকা', 'The quotation mark is curly'],
    why: [`ফোনের কিবোর্ড অনেক সময় সোজা " এর বদলে বাঁকা ${m[1]} বসায়। Python শুধু সোজাটা চেনে।`, `Phone keyboards often insert a curly ${m[1]} in place of a straight ". Python only knows the straight one.`],
    fix: ['চিহ্নটা মুছে সোজা " বসাও। ফোনে লেখার জায়গার নিচে এই বোতাম আছে।', 'Delete it and type a straight ". On a phone, use the key under the editor.'],
    line: line.replace(/[“”„]/g, '"').replace(/[‘’]/g, "'"),
  })],
  ['SyntaxError', /invalid character '।'/, (m, line) => ({
    id: 'danda',
    title: ['কোডে দাঁড়ি (।) আছে', 'There is a Bangla full stop (।) in the code'],
    why: ['Python-এ লাইনের শেষে দাঁড়ি লাগে না। নতুন লাইনে গেলেই আগের কথা শেষ।', 'Python does not end a line with a full stop. A new line is enough.'],
    fix: ['দাঁড়িটা মুছে দাও।', 'Delete it.'],
    line: line.replaceAll('।', ''),
  })],
  ['SyntaxError', /invalid character '([×÷−–—])'/, (m, line) => ({
    id: 'math-sign',
    title: [`Python "${m[1]}" চিহ্ন চেনে না`, `Python does not know the sign "${m[1]}"`],
    why: ['কোডে গুণ লিখতে *, ভাগ লিখতে / আর বিয়োগ লিখতে - ব্যবহার হয়।', 'In code, multiply is *, divide is / and minus is -.'],
    fix: [`"${m[1]}" এর জায়গায় ${SWAPS[m[1]]} লেখো।`, `Write ${SWAPS[m[1]]} in place of "${m[1]}".`],
    line: line.replace(/[×÷−–—]/g, (c) => SWAPS[c]),
  })],
  ['SyntaxError', /invalid (?:character|non-printable character) (.+)/, (m) => ({
    id: 'odd-character',
    title: ['এমন একটা চিহ্ন আছে যা Python চেনে না', 'There is a character Python does not know'],
    why: [`সমস্যা এই চিহ্নে: ${m[1]}`, `The problem is this character: ${m[1]}`],
    fix: ['চিহ্নটা মুছে ইংরেজি কিবোর্ডে আবার লেখো।', 'Delete it and type it again with an English keyboard.'],
  })],

  ['SyntaxError', /unterminated (?:triple-quoted )?(?:f-)?string/, () => ({
    id: 'open-quote',
    title: ['উদ্ধৃতি চিহ্ন বন্ধ হয়নি', 'A quotation mark was never closed'],
    why: ['লেখা শুরু হলে " দিয়ে শুরু, শেষ হলেও " দিয়ে শেষ করতে হয়। শেষেরটা পাওয়া যায়নি।', 'Text starts with a " and must end with one too. The closing one is missing.'],
    fix: ['লেখাটা যেখানে শেষ, সেখানে " বসাও। ভেতরে it\'s এর মতো \' থাকলে বাইরে " ব্যবহার করো।', 'Put a " where the text ends. If the text has a \' inside, as in it\'s, use " around it.'],
  })],
  ['SyntaxError', /'([([{])' was never closed/, (m) => {
    const close = { '(': ')', '[': ']', '{': '}' }[m[1]];
    return {
      id: 'open-bracket',
      title: [`${m[1]} খোলা আছে, বন্ধ হয়নি`, `A ${m[1]} was opened but never closed`],
      why: [`যত ${m[1]} খোলা হয়, ঠিক তত ${close} লাগে।`, `Every ${m[1]} needs its own ${close}.`],
      fix: [`যেখানে শেষ হওয়ার কথা সেখানে ${close} বসাও।`, `Add ${close} where it should end.`],
    };
  }],
  ['SyntaxError', /unmatched '(.)'/, (m) => ({
    id: 'extra-bracket',
    title: [`একটা ${m[1]} বেশি আছে`, `There is one ${m[1]} too many`],
    why: ['এর কোনো জোড়া পাওয়া যায়নি।', 'Nothing before it was opened to match it.'],
    fix: [`বাড়তি ${m[1]} মুছে দাও।`, `Delete the extra ${m[1]}.`],
  })],
  ['SyntaxError', /expected ':'/, (m, line) => (/^\s*else\s+if\b/.test(line) ? {
    id: 'else-if',
    title: ['Python-এ else if একসাথে elif', 'In Python, else if is one word: elif'],
    why: ['অন্য অনেক ভাষায় else if লেখে, Python-এ শব্দটা elif।', 'Many languages write else if. Python uses elif.'],
    fix: ['else if মুছে elif লেখো।', 'Replace else if with elif.'],
    line: line.replace(/else\s+if/, 'elif'),
  } : {
    id: 'missing-colon',
    title: ['লাইনের শেষে : নেই', 'The : at the end of the line is missing'],
    why: ['if, else, for, while আর def এর লাইন সব সময় : দিয়ে শেষ হয়। এটা বলে, "এর ভেতরের কাজ নিচে আছে।"', 'Lines with if, else, for, while and def always end with a colon. It says "what belongs to me comes below".'],
    fix: ['লাইনের শেষে : বসাও।', 'Add : at the end of the line.'],
    line: /[:{]\s*$/.test(line) || line.includes('#') ? null : line.trimEnd() + ':',
  })],
  ['SyntaxError', /Maybe you meant '==' (?:or ':=' )?instead of '='/, (m, line) => (/^\s*(if|elif|while)\b/.test(line) ? {
    id: 'single-equals',
    title: ['তুলনা করতে == লাগে', 'Comparing needs =='],
    why: ['= মানে "রাখো", == মানে "সমান কিনা?"। এখানে তুমি প্রশ্ন করছ, তাই দুইটা।', '= means "store this". == asks "are these equal?". Here you are asking, so use two.'],
    fix: ['= এর জায়গায় == লেখো।', 'Write == in place of =.'],
    line: line.replace(/([^=!<>])=(?!=)/, '$1=='),
  } : {
    id: 'assign-literal',
    title: ['= এর বাঁ পাশে নাম থাকতে হবে', 'The left side of = must be a name'],
    why: ['Python ডান পাশের মান বাঁ পাশের নামে রাখে। কোনো সংখ্যা বা লেখার ভেতরে কিছু রাখা যায় না।', 'Python stores the right side in the name on the left. Nothing can be stored inside a number or a piece of text.'],
    fix: ['উল্টে লেখো, যেমন x = 5।', 'Turn it round, as in x = 5.'],
  })],
  ['SyntaxError', /Missing parentheses in call to 'print'/, (m, line) => ({
    id: 'print-brackets',
    title: ['print এর পরে ( ) লাগবে', 'print needs ( ) after it'],
    why: ['print একটা ফাংশন। যা ছাপাতে চাও তা বন্ধনীর ভেতরে দিতে হয়।', 'print is a function. What you want to show goes inside the brackets.'],
    fix: ['print("...") এভাবে লেখো।', 'Write it as print("...").'],
    line: line.replace(/print\s+(.+?)\s*$/, 'print($1)'),
  })],
  ['SyntaxError', /forgot a comma/, () => ({
    id: 'missing-comma',
    title: ['মাঝখানে একটা কমা বাদ পড়েছে', 'A comma is missing'],
    why: ['একাধিক জিনিস পাশাপাশি লিখলে মাঝে কমা দিতে হয়।', 'When you write several things side by side, separate them with commas.'],
    fix: ['দুইটা জিনিসের মাঝে , বসাও।', 'Put a , between the two items.'],
  })],
  ['SyntaxError', /invalid decimal literal/, () => ({
    id: 'bad-name',
    title: ['নাম সংখ্যা দিয়ে শুরু করা যায় না', 'A name cannot start with a number'],
    why: ['2x বা 1st এর মতো নাম Python বুঝতে পারে না।', 'Python cannot read names such as 2x or 1st.'],
    fix: ['অক্ষর দিয়ে শুরু করো, যেমন x2।', 'Start with a letter, as in x2.'],
  })],
  ['SyntaxError', /'return' outside function/, () => ({
    id: 'return-outside',
    title: ['return ফাংশনের বাইরে আছে', 'return is outside a function'],
    why: ['return শুধু def এর ভেতরে কাজ করে।', 'return only works inside a def.'],
    fix: ['লাইনটার আগে ৪টা ফাঁকা জায়গা দিয়ে def এর ভেতরে আনো।', 'Indent the line by 4 spaces so that it sits inside the def.'],
  })],
  ['SyntaxError', /outside loop|not properly in loop/, () => ({
    id: 'break-outside',
    title: ['break লুপের বাইরে আছে', 'break is outside a loop'],
    why: ['break শুধু for বা while এর ভেতরে কাজ করে।', 'break only works inside a for or while.'],
    fix: ['লাইনটা লুপের ভেতরে আনো।', 'Move the line inside the loop.'],
  })],
  ['SyntaxError', /invalid syntax/, (m, line) => {
    const word = (line.match(/^\s*([A-Za-z]+)\s*=(?!=)/) || [])[1];
    if (KEYWORDS.includes(word)) return {
      id: 'keyword-name',
      title: [`"${word}" Python-এর নিজের শব্দ`, `"${word}" is a word Python keeps for itself`],
      why: ['এই শব্দের আলাদা কাজ আছে, তাই নাম হিসেবে ব্যবহার করা যায় না।', 'It has a special job, so it cannot be used as a name.'],
      fix: ['অন্য একটা নাম দাও।', 'Choose another name.'],
    };
    if (/=>|=</.test(line)) return {
      id: 'compare-order',
      title: ['তুলনার চিহ্নটা উল্টো হয়েছে', 'The comparison sign is back to front'],
      why: ['Python-এ = সব সময় পরে বসে: >= আর <=।', 'In Python the = always comes second: >= and <=.'],
      fix: ['=> এর জায়গায় >= লেখো।', 'Write >= in place of =>.'],
      line: line.replace('=>', '>=').replace('=<', '<='),
    };
    if (/^\s*[^\W\d]\w*\s+[^\W\d]\w*(\s+\w+)*\s*=(?!=)/u.test(line)) return {
      id: 'bad-name',
      title: ['নামের মাঝে ফাঁকা জায়গা চলে না', 'A name cannot contain a space'],
      why: ['Python দুইটা আলাদা শব্দ দেখছে।', 'Python sees two separate words.'],
      fix: ['ফাঁকার জায়গায় _ দাও, যেমন my_name।', 'Use _ in place of the space, as in my_name.'],
      line: line.replace(/^(\s*)(.+?)(\s*=)/, (_, a, b, c) => a + b.trim().replace(/\s+/g, '_') + c),
    };
    if (/\+\+|--/.test(line)) return {
      id: 'plus-plus',
      title: ['Python-এ ++ বা -- নেই', 'Python has no ++ or --'],
      why: ['অন্য ভাষায় x++ লেখে, Python-এ লিখতে হয় x += 1।', 'Other languages write x++. Python writes x += 1.'],
      fix: ['x += 1 এভাবে লেখো।', 'Write it as x += 1.'],
      line: line.replace(/(\w+)\+\+/, '$1 += 1').replace(/(\w+)--/, '$1 -= 1'),
    };
    if (/^\s*(else|elif)\b/.test(line)) return {
      id: 'lonely-else',
      title: ['else বা elif এর আগে মিলে যাওয়া if নেই', 'This else or elif has no matching if'],
      why: ['else একা বসতে পারে না। তাকে if এর ঠিক সমান জায়গা থেকে শুরু হতে হয়।', 'An else cannot stand alone. It must start in the same column as its if.'],
      fix: ['উপরে if আছে কিনা আর দুইটা একই জায়গা থেকে শুরু কিনা দেখো।', 'Check that there is an if above and that both start in the same column.'],
    };
    return {
      id: 'syntax',
      title: ['লাইনটার গঠন ঠিক নেই', 'This line is not put together correctly'],
      why: ['Python লাইনটা পড়তে গিয়ে আটকে গেছে। কোনো চিহ্ন বাদ পড়েছে বা বেশি হয়েছে।', 'Python got stuck reading it. A sign is missing or there is one too many.'],
      fix: ['উদাহরণের পাশে রেখে লাইনটা অক্ষরে অক্ষরে মিলিয়ে দেখো।', 'Compare the line with the example, character by character.'],
    };
  }],

  ['IndentationError', /expected an indented block after (.+?) on line (\d+)/, (m, line, code, error) => (error.line === +m[2] + 1 && line.trim() ? {
    id: 'needs-indent',
    title: ['ভেতরের লাইনটা সরানো হয়নি', 'The inner line is not indented'],
    why: ['আগের লাইন : দিয়ে শেষ হয়েছে, তাই এই লাইনটা তার ভেতরে থাকার কথা।', 'The line before ends with a colon, so this line has to sit inside it.'],
    fix: ['লাইনের শুরুতে ৪টা ফাঁকা জায়গা দাও (Tab বোতাম)।', 'Put 4 spaces at the start of the line (the Tab key).'],
    line: '    ' + line,
  } : {
    id: 'empty-block',
    title: [`${bnNum(m[2])} নম্বর লাইনের ভেতরে কিছু লেখা হয়নি`, `Nothing is written inside line ${m[2]}`],
    why: ['লাইনটা : দিয়ে শেষ হয়েছে, তাই নিচে অন্তত একটা কাজ থাকতে হবে, সামনে ৪টা ফাঁকা জায়গাসহ।', 'It ends with a colon, so at least one line must follow inside it, starting with 4 spaces.'],
    fix: ['ওই লাইনের ঠিক নিচে ৪টা ফাঁকা জায়গা দিয়ে কাজটা লেখো।', 'Right below it, type 4 spaces and then the work it should do.'],
    at: +m[2],
  })],
  ['IndentationError', /unexpected indent/, (m, line) => ({
    id: 'extra-indent',
    title: ['লাইনের শুরুতে বাড়তি ফাঁকা জায়গা', 'Extra space at the start of the line'],
    why: ['Python-এ শুরুর ফাঁকা জায়গার অর্থ আছে। এই লাইনটা কারও ভেতরে নেই, তাই ফাঁকাও থাকার কথা না।', 'In Python, space at the start of a line has meaning. This line is not inside anything, so it should not have any.'],
    fix: ['শুরুর ফাঁকা জায়গা মুছে উপরের লাইনের সমান করো।', 'Remove the space so that it lines up with the line above.'],
    line: line.trimStart(),
  })],
  ['IndentationError', /unindent/, () => ({
    id: 'uneven-indent',
    title: ['ফাঁকা জায়গা উপরের লাইনগুলোর সাথে মিলছে না', 'The space does not match the lines above'],
    why: ['একই ভেতরের সব লাইন ঠিক একই জায়গা থেকে শুরু হতে হয়।', 'All lines in one block must start in exactly the same column.'],
    fix: ['প্রতি ধাপে ঠিক ৪টা ফাঁকা জায়গা দাও।', 'Use exactly 4 spaces for each step.'],
  })],
  ['TabError', /^/, () => ({
    id: 'uneven-indent',
    title: ['Tab আর Space মিশে গেছে', 'Tabs and spaces are mixed'],
    why: ['দেখতে এক হলেও Python এদের আলাদা ধরে।', 'They may look the same, but Python treats them differently.'],
    fix: ['শুরুর ফাঁকা মুছে সব জায়গায় ৪টা space দাও।', 'Delete the space at the start and use 4 spaces everywhere.'],
  })],

  ['UnboundLocalError', /variable '(.+?)'/, (m) => ({
    id: 'used-too-early',
    title: [`"${m[1]}" মান পাওয়ার আগেই ব্যবহার হয়েছে`, `"${m[1]}" is used before it has a value`],
    why: ['ফাংশনের ভেতরে এই নামে মান রাখার লাইনটা পরে আছে।', 'Inside the function, the line that gives it a value comes later.'],
    fix: ['আগে মান দাও, তারপর ব্যবহার করো।', 'Give it a value first, then use it.'],
  })],
  ['NameError', /name '(.+?)' is not defined(?:.*Did you mean: '(.+?)')?/, (m, line, code) => {
    const [, name, near] = m;
    if (near) return {
      id: 'misspelled',
      title: [`"${name}" নামে কিছু নেই, "${near}" আছে`, `There is no "${name}", but there is "${near}"`],
      why: ['বানান একটু আলাদা হয়েছে। Python বড় হাতের আর ছোট হাতের অক্ষরকেও আলাদা ধরে।', 'The spelling is slightly different. Python also treats capital and small letters as different.'],
      fix: [`"${near}" লেখো।`, `Write "${near}".`],
      line: line.replace(new RegExp(`(?<![\\w])${name}(?![\\w])`, 'u'), near),
    };
    const names = [...code.matchAll(/^\s*([^\W\d]\w*)\s*=(?!=)/gmu)].map((x) => x[1]);
    const close = names.find((n) => n !== name && similar(n, name));
    if (close) return {
      id: 'misspelled',
      title: [`"${name}" নামে কিছু নেই, "${close}" আছে`, `There is no "${name}", but there is "${close}"`],
      why: ['নামটা দুই জায়গায় দুই বানানে লেখা হয়েছে।', 'The name is spelled two different ways.'],
      fix: ['দুই জায়গায় একই বানান রাখো।', 'Use the same spelling in both places.'],
      line: line.replace(name, close),
    };
    return {
      id: 'unknown-name',
      title: [`Python "${name}" কে চেনে না`, `Python does not know "${name}"`],
      why: ['উদ্ধৃতি ছাড়া শব্দকে Python একটা নাম ভাবে, আর এই নামে আগে কিছু রাখা হয়নি।', 'Python takes a word without quotes as a name, and nothing has been stored under this one.'],
      fix: [`এটা লেখা হলে উদ্ধৃতি দাও: "${name}"। নাম হলে আগে মান দাও: ${name} = ...`, `If it is text, add quotes: "${name}". If it is a name, give it a value first: ${name} = ...`],
    };
  }],

  ['TypeError', /can only concatenate str \(not "(.+?)"\) to str/, (m) => ({
    id: 'text-plus-number',
    title: ['লেখার সাথে সংখ্যা + দিয়ে জোড়া যায় না', 'Text and a number cannot be joined with +'],
    why: [`বাঁ পাশে লেখা, ডান পাশে ${kind(m[1])[0]}। Python বুঝতে পারছে না যোগ করবে নাকি পাশাপাশি বসাবে।`, `The left side is text and the right side is a ${kind(m[1])[1]}. Python cannot tell whether to add or to join.`],
    fix: ['কমা দাও: print("বয়স", 20), অথবা সংখ্যাকে লেখা বানাও: str(20)।', 'Use a comma: print("Age", 20), or turn the number into text: str(20).'],
  })],
  ['TypeError', /unsupported operand type\(s\) for (.+?): '(.+?)' and '(.+?)'/, (m) => ({
    id: m[2] === 'NoneType' || m[3] === 'NoneType' ? 'none-value' : 'text-plus-number',
    title: [`${m[1]} দিয়ে এই দুইটা মেলানো যায় না`, `${m[1]} does not work on these two`],
    why: [`এক পাশে ${kind(m[2])[0]}, অন্য পাশে ${kind(m[3])[0]}।`, `One side is ${kind(m[2])[1]}, the other is ${kind(m[3])[1]}.`],
    fix: m[2] === 'NoneType' || m[3] === 'NoneType'
      ? ['None মানে কোনো মান নেই। ফাংশনে return লিখতে ভুলে গেছ কিনা দেখো।', 'None means there is no value. Check whether a function is missing its return.']
      : ['লেখাকে সংখ্যা বানাতে int(...) ব্যবহার করো। input() সব সময় লেখা দেয়।', 'Use int(...) to turn text into a number. input() always gives text.'],
  })],
  ['TypeError', /'(.+?)' not supported between instances of '(.+?)' and '(.+?)'/, (m) => ({
    id: 'text-vs-number',
    title: ['লেখা আর সংখ্যার তুলনা হচ্ছে', 'Text is being compared with a number'],
    why: [`এক পাশে ${kind(m[2])[0]}, অন্য পাশে ${kind(m[3])[0]}। কে বড় তা বলা যায় না।`, `One side is ${kind(m[2])[1]}, the other is ${kind(m[3])[1]}. Neither is bigger.`],
    fix: ['input() থেকে এলে int(input()) লেখো।', 'If it came from input(), write int(input()).'],
  })],
  ['TypeError', /(\w+)\(\) missing (\d+) required positional arguments?: (.+)/, (m) => ({
    id: 'missing-argument',
    title: [`${m[1]}() কে সব মান দেওয়া হয়নি`, `${m[1]}() did not get everything it needs`],
    why: [`বাদ পড়েছে: ${m[3].replace(' and ', ', ')}`, `Missing: ${m[3]}`],
    fix: ['ডাকার সময় বন্ধনীর ভেতরে মানটা দাও।', 'Put the value inside the brackets when you call it.'],
  })],
  ['TypeError', /(\w+)\(\) takes (.+?) positional arguments? but (\d+)/, (m) => ({
    id: 'extra-argument',
    title: [`${m[1]}() কে বেশি মান দেওয়া হয়েছে`, `${m[1]}() got too many values`],
    why: [`দেওয়া হয়েছে ${bnNum(m[3])}টা, কিন্তু def এ জায়গা আছে ${bnNum(m[2].replace('from ', '').replace(' to ', '-'))}টার।`, `It got ${m[3]}, but its def has room for ${m[2]}.`],
    fix: ['def লাইনের সাথে মিলিয়ে মান দাও।', 'Match the number of values to the def line.'],
  })],
  ['TypeError', /'(.+?)' object is not callable/, (m) => ({
    id: 'not-callable',
    title: ['এটা ফাংশন না, তাই ( ) দেওয়া যাবে না', 'This is not a function, so it cannot take ( )'],
    why: [`এটা আসলে ${kind(m[1])[0]}। কোনো ফাংশনের নামে মান রেখে দিলেও এমন হয়, যেমন print = 5।`, `It is really a ${kind(m[1])[1]}. This also happens if you store a value under a function's name, such as print = 5.`],
    fix: ['বন্ধনী মুছে দাও বা নামটা বদলাও।', 'Remove the brackets or rename the variable.'],
  })],
  ['TypeError', /'(.+?)' object is not iterable/, (m) => ({
    id: 'not-iterable',
    title: ['এটার উপর for চালানো যায় না', 'for cannot go through this'],
    why: [`for একটা একটা করে জিনিস নেয়, কিন্তু এখানে আছে ${kind(m[1])[0]}।`, `for takes items one by one, but this is a ${kind(m[1])[1]}.`],
    fix: ['গোনার জন্য range() ব্যবহার করো: for i in range(5):', 'To count, use range(): for i in range(5):'],
  })],
  ['TypeError', /'(.+?)' object cannot be interpreted as an integer/, () => ({
    id: 'text-vs-number',
    title: ['এখানে পূর্ণসংখ্যা লাগবে', 'A whole number is needed here'],
    why: ['লেখা বা দশমিক সংখ্যা দিয়ে গোনা যায় না।', 'You cannot count with text or a decimal number.'],
    fix: ['int(...) দিয়ে পূর্ণসংখ্যা বানিয়ে নাও।', 'Turn it into a whole number with int(...).'],
  })],
  ['TypeError', /indices must be integers/, () => ({
    id: 'bad-index',
    title: ['তালিকার ভেতরে নম্বর দিতে হয়', 'A list is opened with a number'],
    why: ['[ ] এর ভেতরে অবস্থান লাগে: 0, 1, 2 ...', 'Inside [ ] goes a position: 0, 1, 2 ...'],
    fix: ['লেখার বদলে নম্বর দাও, যেমন a[0]।', 'Use a number, as in a[0].'],
  })],
  ['TypeError', /has no len\(\)/, () => ({
    id: 'no-len',
    title: ['এটার দৈর্ঘ্য মাপা যায় না', 'This has no length'],
    why: ['len() লেখা বা তালিকার জন্য, একটা সংখ্যার জন্য না।', 'len() is for text and lists, not for a single number.'],
    fix: ['তালিকা বা লেখা দাও, যেমন len([1, 2])।', 'Give it a list or text, as in len([1, 2]).'],
  })],

  ['ValueError', /invalid literal for int\(\).*: '(.*)'/, (m) => (m[1].trim() === '' ? {
    id: 'empty-number',
    title: ['কিছু না লিখেই সংখ্যা চাওয়া হয়েছে', 'A number was expected but nothing was typed'],
    why: ['int() একটা ফাঁকা লেখা পেয়েছে।', 'int() was given empty text.'],
    fix: ['আবার চালিয়ে একটা সংখ্যা লেখো।', 'Run it again and type a number.'],
  } : {
    id: 'not-a-number',
    title: [`"${m[1]}" কে পূর্ণসংখ্যা বানানো যায় না`, `"${m[1]}" cannot become a whole number`],
    why: ['int() শুধু 25 এর মতো লেখা বোঝে। অক্ষর বা দশমিক থাকলে পারে না।', 'int() only understands text such as 25. Letters or a decimal point stop it.'],
    fix: ['দশমিক হলে float(...) ব্যবহার করো, না হলে শুধু সংখ্যা লেখো।', 'For decimals use float(...). Otherwise type digits only.'],
  })],
  ['ValueError', /could not convert string to float: '(.*)'/, (m) => ({
    id: 'not-a-number',
    title: [`"${m[1]}" কে সংখ্যা বানানো যায় না`, `"${m[1]}" cannot become a number`],
    why: ['float() শুধু 3.5 এর মতো লেখা বোঝে।', 'float() only understands text such as 3.5.'],
    fix: ['শুধু সংখ্যা আর একটা দশমিক বিন্দু লেখো।', 'Type only digits and one decimal point.'],
  })],
  ['IndexError', /out of range/, () => ({
    id: 'out-of-range',
    title: ['তালিকায় এত নম্বর জায়গা নেই', 'The list is not that long'],
    why: ['গোনা শুরু হয় 0 থেকে। ৩টা জিনিস থাকলে শেষেরটা [2]।', 'Counting starts at 0. With 3 items, the last one is [2].'],
    fix: ['ছোট নম্বর দাও। শেষ জিনিসটা পেতে [-1] লেখা যায়।', 'Use a smaller number. [-1] always gives the last item.'],
  })],
  ['KeyError', /(.+)/, (m) => ({
    id: 'no-key',
    title: [`${m[1]} নামে কিছু এই অভিধানে নেই`, `There is no ${m[1]} in this dictionary`],
    why: ['বানান আলাদা, অথবা জিনিসটা রাখাই হয়নি।', 'The spelling differs, or it was never added.'],
    fix: ['ঠিক যে নামে রেখেছিলে সেই নামে খোঁজো।', 'Look it up under exactly the name you stored.'],
  })],
  ['ZeroDivisionError', /^/, () => ({
    id: 'divide-zero',
    title: ['শূন্য দিয়ে ভাগ করা যায় না', 'You cannot divide by zero'],
    why: ['গণিতেও এর উত্তর নেই, তাই Python থেমে গেছে।', 'It has no answer in maths either, so Python stopped.'],
    fix: ['ভাগের আগে if দিয়ে দেখে নাও সংখ্যাটা 0 কিনা।', 'Before dividing, use an if to check that the number is not 0.'],
  })],
  ['AttributeError', /has no attribute '(.+?)'(?:.*Did you mean: '(.+?)')?/, (m, line) => ({
    id: 'no-attribute',
    title: [`এখানে .${m[1]} নেই`, `This has no .${m[1]}`],
    why: ['ডটের পরে যা লিখেছ, এই ধরনের জিনিস সেটা পারে না।', 'This kind of value cannot do what you wrote after the dot.'],
    fix: m[2] ? [`.${m[2]} লেখো।`, `Write .${m[2]}.`] : ['বানান দেখো। তালিকায় যোগ করতে .append(...) লাগে।', 'Check the spelling. To add to a list, use .append(...).'],
    line: m[2] ? line.replace('.' + m[1], '.' + m[2]) : null,
  })],
  ['ModuleNotFoundError', /No module named '(.+?)'/, (m) => ({
    id: 'no-module',
    title: [`"${m[1]}" নামে কিছু import করা যাচ্ছে না`, `"${m[1]}" cannot be imported`],
    why: ['বানান ভুল, অথবা এটা এখানে নেই।', 'It is misspelled, or it is not available here.'],
    fix: ['math বা random এর মতো Python-এর নিজের জিনিস ব্যবহার করো।', 'Use one that comes with Python, such as math or random.'],
  })],
  ['RecursionError', /^/, () => ({
    id: 'recursion',
    title: ['ফাংশনটা নিজেকেই ডেকে চলেছে', 'The function keeps calling itself'],
    why: ['থামার কোনো শর্ত নেই, তাই Python থামিয়ে দিয়েছে।', 'Nothing tells it to stop, so Python stopped it.'],
    fix: ['ফাংশনের শুরুতে একটা if দাও যেখানে সে থেমে return করবে।', 'Start the function with an if where it stops and returns.'],
  })],
];

// Two names that differ by at most two letters (Levenshtein distance).
function similar(a, b) {
  if (Math.min(a.length, b.length) < 3 || Math.abs(a.length - b.length) > 2) return false;
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    row = next;
  }
  return row[b.length] <= 2;
}

/** @returns {{id, title, why, fix, lineNo, before, after, raw}} */
export function explain(error, code, line = error.line ? code.split('\n')[error.line - 1] ?? '' : '') {
  const raw = error.msg ? `${error.type}: ${error.msg}` : error.type;
  for (const [type, pattern, make] of RULES) {
    if (type !== error.type) continue;
    const m = error.msg.match(pattern);
    const found = m && make(m, line, code, error);
    if (found) return { ...found, lineNo: found.at ?? error.line, before: line, after: found.line && found.line !== line ? found.line : null, raw };
  }
  return {
    id: 'other-' + error.type, lineNo: error.line, before: line, after: null, raw,
    title: ['এই ভুলটার বাংলা ব্যাখ্যা এখনো নেই', 'We have no explanation for this error yet'],
    why: [`Python বলছে: ${raw}`, `Python says: ${raw}`],
    fix: ['যে লাইনটা দেখানো হয়েছে সেটা উদাহরণের সাথে মিলিয়ে দেখো।', 'Compare the marked line with the example.'],
  };
}
