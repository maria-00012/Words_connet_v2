import test from 'node:test';
import assert from 'node:assert/strict';
import { ACADEMIC_TRANSFER_SOURCE, REMIX_FALLBACK_SOURCE } from '../src/data/remixSources.js';
import { previewInsights } from '../src/data/previewInsights.js';

test('Remix Studio uses the exact fixed fallback and Academic Transfer sentences in the UI and Preview sample', () => {
  assert.equal(REMIX_FALLBACK_SOURCE, 'Your kindness makes our class a more welcoming place, and your positive attitude encourages everyone.');
  assert.equal(ACADEMIC_TRANSFER_SOURCE, 'Education opens the door to endless opportunities.');
  assert.equal(previewInsights.results.find((result) => result.exercise === 'academic-transfer' && result.submissionId)?.sourceText, ACADEMIC_TRANSFER_SOURCE);
});
