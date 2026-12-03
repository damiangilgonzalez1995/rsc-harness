import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Adapted from upstream ericrisco/rsc-harness: the answer used to sit at the bottom of the reply,
// lists ran long, and replies pointed at "the second commit" after a /compact had erased it.
const orient = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'skills', 'orient', 'SKILL.md'), 'utf8');
const habits = orient.slice(orient.indexOf('## How you write'), orient.indexOf('## The one rule'));

test('the answer goes in the first line', () => {
  assert.match(habits, /\*\*The answer goes first\.\*\* The first line is the answer/);
});

test('visible lists stop at five', () => {
  assert.match(habits, /\*\*Five visible items at most\.\*\*/);
});

test('a check before sending keeps the brújula as the close', () => {
  assert.match(habits, /\*\*Check before you send\.\*\*/);
  assert.match(habits, /the brújula is the close/);
});

test('every answer stands alone, even after a compact', () => {
  assert.match(habits, /\*\*Every answer stands alone\.\*\*/);
  assert.match(habits, /\/compact/);
});

test('the brújula is shorter at L1/L2 and speaks the person language', () => {
  assert.match(orient, /\| L1 — breve \| `📍` \+ `➡️`; `✅` and `🧭` only when/);
  assert.match(orient, /write them in the person's language/);
});
