// Tests for main.ts, run through its stdin -> stdout fallback (the grader
// path reads /input/<id>.in and writes /output/<id>.out, same solve()).
// Run: node tests/top10.test.mjs
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const main = join(dirname(fileURLToPath(import.meta.url)), '..', 'main.ts');
let passed = 0;
let failed = 0;

function run(input) {
  const r = spawnSync(process.execPath, [main], {
    input,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  if (r.status !== 0) throw new Error('exit ' + r.status + ': ' + r.stderr);
  return r.stdout;
}

function check(name, input, expected) {
  const got = run(input);
  if (got === expected) {
    passed++;
    console.log('ok -', name);
  } else {
    failed++;
    console.log('FAIL -', name);
    console.log('  expected:', JSON.stringify(expected));
    console.log('  got:     ', JSON.stringify(got));
  }
}

// Brute-force oracle for the randomised cases.
function oracle(input) {
  const counts = new Map();
  for (const w of input.match(/[a-z]+/g) || []) {
    counts.set(w, (counts.get(w) || 0) + 1);
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, 10)
    .map(([w, c]) => w + ' ' + c)
    .join('\n')
    .concat(counts.size ? '\n' : '');
}

check(
  'sample from the brief',
  'beta alpha beta gamma alpha beta\ndelta alpha\n',
  'alpha 3\nbeta 3\ndelta 1\ngamma 1\n',
);
check(
  'edges example (tabs, CRLF, lone CR, constructor, tie at 10th)',
  '\t  \r\nconstructor ab b abc  ab\tabab aba\r\n' +
    'ten ten ten ten ten ten ten ten ten ten\r\n' +
    'nine nine nine nine nine nine nine nine nine\r\n\r\n' +
    'ab   aba abab b  abc\rabb abb\n   \t \n' +
    'constructor constructor zebra zebra zebra a a a a',
  'ten 10\nnine 9\na 4\nab 3\nconstructor 3\nzebra 3\n' +
    'aba 2\nabab 2\nabb 2\nabc 2\n',
);
check('fewer than ten distinct', '  solo\tsolo\r\nduo  duo duo', 'duo 3\nsolo 2\n');
check('empty input', '', '');
check('whitespace only', '  \t\r\n \r \n\t', '');
check(
  'tie at the 10th place keeps lexicographically first ten',
  'k j i h g f e d c b a',
  'a 1\nb 1\nc 1\nd 1\ne 1\nf 1\ng 1\nh 1\ni 1\nj 1\n',
);
check(
  'prefix words sort before their extensions',
  'b abb aba ab abaa abab zz c ba abd abc',
  'ab 1\naba 1\nabaa 1\nabab 1\nabb 1\nabc 1\nabd 1\nb 1\nba 1\nc 1\n',
);
check(
  'exactly ten distinct',
  'a a b b c c d d e e f f g g h h i i j j',
  'a 2\nb 2\nc 2\nd 2\ne 2\nf 2\ng 2\nh 2\ni 2\nj 2\n',
);
check(
  'no whitespace at either end',
  'first middle last',
  'first 1\nlast 1\nmiddle 1\n',
);
check(
  'long words (10+ letters) merge with short ones on ties',
  'abcdefghij abcdefghij abcdefghik abcdefghik zz zz zz aaaaaaaaaa',
  'zz 3\nabcdefghij 2\nabcdefghik 2\naaaaaaaaaa 1\n',
);
const longA = 'a'.repeat(3000);
const longB = 'a'.repeat(2999) + 'b';
check(
  '3000-letter words sharing a 2999-letter prefix',
  `${longB} ${longA} ${longB} ${longA} short short short`,
  `short 3\n${longA} 2\n${longB} 2\n`,
);
check(
  'counts past 65535',
  'a '.repeat(70000) + 'b '.repeat(65536) + 'c',
  'a 70000\nb 65536\nc 1\n',
);
check(
  'single-letter and two-letter words',
  'z y x z y z aa ab aa',
  'z 3\naa 2\ny 2\nab 1\nx 1\n',
);

// Randomised cases against the oracle: mixed lengths (crossing the 9-letter
// encoding boundary), mixed whitespace, many distinct words (table growth).
let seed = 123456789;
const rnd = () =>
  ((seed = (Math.imul(seed, 1103515245) + 12345) | 0) >>> 0) / 4294967296;
const seps = [' ', '  ', '\t', '\n', '\r\n', '\r', ' \t '];
for (let trial = 0; trial < 6; trial++) {
  const vocab = [];
  const distinct = [5, 50, 500, 5000, 20000, 40000][trial];
  const seen = new Set();
  while (vocab.length < distinct) {
    const len = 1 + Math.floor(rnd() * 14);
    let w = '';
    for (let i = 0; i < len; i++) w += String.fromCharCode(97 + Math.floor(rnd() * 26));
    if (!seen.has(w)) {
      seen.add(w);
      vocab.push(w);
    }
  }
  const words = [];
  const total = distinct * 3;
  for (let i = 0; i < total; i++) {
    // Skewed picks so the top counts are well separated sometimes, tied others.
    const idx = Math.floor(Math.pow(rnd(), 2) * distinct);
    words.push(vocab[idx]);
  }
  let input = '';
  for (const w of words) input += w + seps[Math.floor(rnd() * seps.length)];
  check('randomised vs oracle, ' + distinct + ' distinct', input, oracle(input));
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
