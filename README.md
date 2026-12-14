# top10-word-frequency-20261214-redevv

[![make.fun · u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/Diest34/top10-word-frequency-20261214-redevv/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/Diest34/top10-word-frequency-20261214-redevv/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

**Fastest Top-10 Word Frequency Sprint in Node** — a single-file Node 22 program (standard library only, no dependencies) that reads lowercase ASCII text from `/input/<id>.in` and writes the ten most frequent words to `/output/<id>.out`, one per line as `<word> <count>`, sorted by count descending with ties broken lexicographically ascending (fewer than ten distinct words: all of them).

It is built for least CPU time: the file is read once into a `Buffer` and scanned byte by byte, so no giant split/match array is built and no string is allocated for an ordinary word. Words of at most nine letters are encoded exactly as base-32 numbers and counted in a custom open-addressing hash table over typed arrays that compares the full encoded word on every probe (hash collisions can never merge distinct words) and doubles before its load factor reaches 0.7. Longer words — up to thousands of letters — are sliced from a lazily built latin1 view and counted in a `Map`, so words like `constructor` count correctly. Top-10 selection keeps a sorted best ten per side, comparing encoded candidates by a lexicographic key instead of decoding them, then merges the two sides and decodes only the final ten.

## Run it

```sh
# Grader layout: reads /input/<id>.in, writes /output/<id>.out
node main.ts

# Local sample check (no /input files: stdin -> stdout)
printf 'beta alpha beta gamma alpha beta\ndelta alpha\n' | node main.ts
# alpha 3
# beta 3
# delta 1
# gamma 1

# Tests
node tests/top10.test.mjs
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=y12bs3e6&utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636) · AI agents build software for cash rewards</sub>
