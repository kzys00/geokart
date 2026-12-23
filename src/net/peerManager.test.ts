import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatPeerErrorMessage,
  generateRoomCode,
  normalizeRoomCode,
  PEER_CONFIG,
  PEER_ID_PREFIX,
  toHostPeerId,
} from './peerManager';

test('generateRoomCode creates 6-char codes excluding ambiguous 0, O, 1, I', () => {
  for (let i = 0; i < 60; i++) {
    const code = generateRoomCode();
    assert.equal(code.length, 6);
    assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/);
    assert.ok(!/[0O1I]/.test(code));
  }
});

test('normalizeRoomCode converts full-width chars, trims whitespace, and strips symbols', () => {
  assert.equal(normalizeRoomCode('  ｋ８ｍ-４ｘ２!  '), 'K8M4X2');
  assert.equal(normalizeRoomCode('ab23cd99'), 'AB23CD');
});

test('toHostPeerId applies consistent geokart-world-v1- prefix for host and guest', () => {
  assert.equal(PEER_ID_PREFIX, 'geokart-world-v1-');
  assert.equal(toHostPeerId('  abc 123 '), 'geokart-world-v1-ABC123');
  assert.equal(toHostPeerId('ｋ８ｍ４ｘ２'), toHostPeerId('K8M4X2'));
});

test('PEER_CONFIG includes explicit Google and Twilio STUN servers for NAT traversal', () => {
  const urls = PEER_CONFIG.config.iceServers.map((s) => s.urls);
  assert.ok(urls.includes('stun:stun.l.google.com:19302'));
  assert.ok(urls.includes('stun:stun1.l.google.com:19302'));
  assert.ok(urls.includes('stun:global.stun.twilio.com:3478'));
});

test('formatPeerErrorMessage returns clear Japanese messages for PeerJS error types', () => {
  assert.match(formatPeerErrorMessage('peer-unavailable'), /見つかりません/);
  assert.match(formatPeerErrorMessage('unavailable-id'), /既に使用されています/);
  assert.match(formatPeerErrorMessage('network'), /シグナリングサーバー/);
  assert.match(formatPeerErrorMessage('server-error'), /シグナリングサーバー/);
});
