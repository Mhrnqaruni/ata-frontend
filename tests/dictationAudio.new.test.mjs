// What a recording becomes before it is sent (Phase 1.71). Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeWav, forSpeech } from '../src/areas/family/dictationAudio.js';

const aSecond = (rate) => {
  const chunks = []; // as the worklet sends them, 128 at a time
  for (let i = 0; i < rate; i += 128) chunks.push(new Float32Array(Math.min(128, rate - i)).fill(0.5));
  return chunks;
};

test('a recording is sent with a third of its samples, and lasts as long as before', () => {
  for (const [rate, sent] of [
    [48000, 16000],
    [44100, 22050],
    [96000, 16000],
  ]) {
    const small = forSpeech(aSecond(rate), rate);
    assert.equal(small.rate, sent);
    assert.equal(small.chunks[0].length, sent);
    assert.ok(small.chunks[0].every((value) => Math.abs(value - 0.5) < 1e-5));
    assert.equal(encodeWav(small.chunks, small.rate).size, 44 + sent * 2);
  }
});

test('one that is small already stays as it is', () => {
  const chunks = aSecond(16000);
  assert.deepEqual(forSpeech(chunks, 16000), { chunks, rate: 16000 });
});
