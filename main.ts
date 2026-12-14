// Fastest Top-10 Word Frequency Sprint in Node — make.fun entry (Node 22, stdlib only).
//
// Reads each /input/<id>.in (lowercase ASCII words a-z separated by whitespace)
// and writes the ten most frequent words to /output/<id>.out, one per line as
// "<word> <count>", count descending, ties by word lexicographically ascending.
// Fewer than ten distinct words: all of them. With no /input files, reads stdin
// and writes stdout instead.
//
// How it is fast:
// - The file is read once into a Buffer and scanned byte by byte; no giant
//   split/match array and no string is allocated for an ordinary word.
// - A word of at most 9 letters is encoded exactly as a base-32 number
//   (leading 1, then one digit 1..26 per letter; under 2^50, so exact in a
//   double) and counted in a custom open-addressing hash table over typed
//   arrays. Probing compares the full encoded word, never a bare hash, so
//   hash-colliding words stay distinct. The table doubles (rehashing) before
//   its load factor reaches 0.7, so it adapts to the distinct-word count.
// - Longer words (up to thousands of letters) are sliced from a latin1 view
//   of the buffer — built lazily, only if such a word occurs — and counted in
//   a Map, which also keeps words like "constructor" correct.
// - Top-10 selection keeps a sorted best-ten per side. For encoded words the
//   tie-break uses a lexicographic key (the code shifted so its first letter
//   is most significant, zero padding below every letter), so candidates are
//   compared without decoding; only the final ten are decoded to text.
//   The two sides' best tens are merged, which is exact: any word in the
//   overall top ten is in its own side's top ten.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

// Lexicographic key for an encoded word: shift left by 5 bits per missing
// letter (to length 9). Padding digits are 0, below every letter digit
// (1..26), so a word that is a prefix of another sorts first, as required.
function lexKey(code) {
  if (code < 1024) return code * 1099511627776; // 1 letter
  if (code < 32768) return code * 34359738368; // 2
  if (code < 1048576) return code * 1073741824; // 3
  if (code < 33554432) return code * 33554432; // 4
  if (code < 1073741824) return code * 1048576; // 5
  if (code < 34359738368) return code * 32768; // 6
  if (code < 1099511627776) return code * 1024; // 7
  if (code < 35184372088832) return code * 32; // 8
  return code; // 9
}

function decode(code) {
  let word = '';
  let x = code;
  while (x > 1) {
    word = String.fromCharCode(96 + (x % 32)) + word;
    x = Math.floor(x / 32);
  }
  return word;
}

function solve(buf) {
  const n = buf.length;

  // Hash table for encoded words (<= 9 letters), sized to the input and
  // grown as the distinct count demands.
  let cap = 8192;
  while (cap < 65536 && cap * 24 < n) cap *= 2;
  let keys = new Float64Array(cap);
  let counts = new Int32Array(cap);
  let used = [];
  let mask = cap - 1;

  const grow = () => {
    const oldKeys = keys;
    const oldCounts = counts;
    cap *= 2;
    mask = cap - 1;
    keys = new Float64Array(cap);
    counts = new Int32Array(cap);
    used = [];
    for (let j = 0; j < oldKeys.length; j++) {
      const k = oldKeys[j];
      if (k !== 0) {
        let idx =
          (Math.imul(k, 2654435761) ^
            Math.imul(Math.floor(k / 4294967296), 2246822519)) &
          mask;
        while (keys[idx] !== 0) idx = (idx + 1) & mask;
        keys[idx] = k;
        counts[idx] = oldCounts[j];
        used.push(idx);
      }
    }
  };

  const longWords = new Map(); // words of 10+ letters, counted as strings
  let text = null; // latin1 view, built only if a long word occurs

  let code = 1;
  let len = 0;
  let start = 0;
  for (let i = 0; i <= n; i++) {
    const c = i < n ? buf[i] : 32; // sentinel whitespace flushes the last word
    if (c >= 97 && c <= 122) {
      if (len === 0) start = i;
      len++;
      if (len <= 9) code = code * 32 + (c - 96);
    } else if (len > 0) {
      if (len <= 9) {
        let idx =
          (Math.imul(code, 2654435761) ^
            Math.imul(Math.floor(code / 4294967296), 2246822519)) &
          mask;
        for (;;) {
          const k = keys[idx];
          if (k === code) {
            counts[idx]++;
            break;
          }
          if (k === 0) {
            if (used.length * 10 >= cap * 7) {
              grow();
              idx =
                (Math.imul(code, 2654435761) ^
                  Math.imul(Math.floor(code / 4294967296), 2246822519)) &
                mask;
              continue;
            }
            keys[idx] = code;
            counts[idx] = 1;
            used.push(idx);
            break;
          }
          idx = (idx + 1) & mask;
        }
      } else {
        if (text === null) text = buf.toString('latin1');
        const w = text.slice(start, i);
        longWords.set(w, (longWords.get(w) || 0) + 1);
      }
      code = 1;
      len = 0;
    }
  }

  // Best ten encoded words: count descending, lexicographic key ascending.
  const bestCounts = [];
  const bestKeys = [];
  const bestCodes = [];
  for (let j = 0; j < used.length; j++) {
    const idx = used[j];
    const c = counts[idx];
    if (bestCounts.length === 10 && c < bestCounts[9]) continue;
    const cd = keys[idx];
    const lk = lexKey(cd);
    if (bestCounts.length === 10 && c === bestCounts[9] && lk > bestKeys[9]) {
      continue;
    }
    let p = bestCounts.length < 10 ? bestCounts.length : 9;
    while (
      p > 0 &&
      (bestCounts[p - 1] < c ||
        (bestCounts[p - 1] === c && bestKeys[p - 1] > lk))
    ) {
      bestCounts[p] = bestCounts[p - 1];
      bestKeys[p] = bestKeys[p - 1];
      bestCodes[p] = bestCodes[p - 1];
      p--;
    }
    bestCounts[p] = c;
    bestKeys[p] = lk;
    bestCodes[p] = cd;
  }

  // Best ten long words, same ordering on the strings themselves.
  const bestLong = [];
  for (const [w, c] of longWords) {
    if (
      bestLong.length === 10 &&
      (c < bestLong[9][1] || (c === bestLong[9][1] && w > bestLong[9][0]))
    ) {
      continue;
    }
    let p = bestLong.length < 10 ? bestLong.length : 9;
    while (
      p > 0 &&
      (bestLong[p - 1][1] < c ||
        (bestLong[p - 1][1] === c && bestLong[p - 1][0] > w))
    ) {
      bestLong[p] = bestLong[p - 1];
      p--;
    }
    bestLong[p] = [w, c];
  }

  const all = bestLong;
  for (let j = 0; j < bestCodes.length; j++) {
    all.push([decode(bestCodes[j]), bestCounts[j]]);
  }
  all.sort((a, b) =>
    b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0),
  );
  const top = all.slice(0, 10);
  return top.length === 0
    ? ''
    : top.map(([w, c]) => w + ' ' + c).join('\n') + '\n';
}

let inputs = [];
try {
  inputs = readdirSync('/input').filter((name) => name.endsWith('.in'));
} catch {
  inputs = [];
}

if (inputs.length > 0) {
  mkdirSync('/output', { recursive: true });
  for (const name of inputs) {
    const answer = solve(readFileSync('/input/' + name));
    writeFileSync('/output/' + name.slice(0, -3) + '.out', answer);
  }
} else {
  // No input files (local sample check): stdin -> stdout.
  process.stdout.write(solve(readFileSync(0)));
}
