import test from 'node:test';
import assert from 'node:assert/strict';
import { generateRoomCode, normalizeRoomCode } from './peerManager';

test('generateRoomCode creates 6-char codes excluding ambiguous 0, O, 1, I', () => {
  for (let i = 0; i < 60; i++) {
    const code = generateRoomCode();
    assert.equal(code.length, 6);
    assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/);
    assert.ok(!/[0O1I]/.test(code));
  }
});

test('normalizeRoomCode converts full-width chars and strips symbols', () => {
  assert.equal(normalizeRoomCode('ｋ８ｍ-４ｘ２!'), 'K8M4X2');
  assert.equal(normalizeRoomCode('ab23cd99'), 'AB23CD');
});
