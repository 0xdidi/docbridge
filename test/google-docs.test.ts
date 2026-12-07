import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDocsBatchUpdate, renderMarkdownForDocs } from '../src/connectors/google-docs.ts';

test('renderMarkdownForDocs converts headings outside fenced code blocks', () => {
  const md = [
    '# Title',
    '',
    '## Section A',
    '',
    '```sh',
    '# comment inside bash block',
    'echo hi',
    '```',
  ].join('\n');

  const { text, headings } = renderMarkdownForDocs(md);
  assert.ok(text.startsWith('Title\n\nSection A\n'));
  assert.ok(text.includes('# comment inside bash block'));
  assert.equal(headings.length, 2);
  assert.deepEqual(headings[0], { start: 1, end: 6, namedStyleType: 'HEADING_1' });
  assert.deepEqual(headings[1], { start: 8, end: 17, namedStyleType: 'HEADING_2' });
});

test('buildDocsBatchUpdate skips deleteContentRange on empty document (endIndex <= 2)', () => {
  const reqs = buildDocsBatchUpdate('# Hello\n\nWorld', 2);
  assert.equal(reqs.some((r) => Boolean(r.deleteContentRange)), false);
  assert.deepEqual(reqs[0].insertText, {
    location: { index: 1 },
    text: 'Hello\n\nWorld',
  });
  assert.equal(reqs[1].updateParagraphStyle?.paragraphStyle.namedStyleType, 'NORMAL_TEXT');
  assert.equal(reqs[2].updateParagraphStyle?.paragraphStyle.namedStyleType, 'HEADING_1');
});

test('buildDocsBatchUpdate deletes up to endIndex - 1 when document has existing text', () => {
  const reqs = buildDocsBatchUpdate('# Updated', 45);
  assert.deepEqual(reqs[0].deleteContentRange, {
    range: { startIndex: 1, endIndex: 44 },
  });
  assert.deepEqual(reqs[1].insertText, {
    location: { index: 1 },
    text: 'Updated',
  });
});
