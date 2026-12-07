import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDocsBatchUpdate, renderMarkdownForDocs } from '../src/connectors/google-docs.ts';

test('renderMarkdownForDocs converts H1-H6 headings and document page breaks outside fenced code blocks', () => {
  const md = [
    '# Title',
    '',
    '## Section A',
    '##### Deep Heading',
    '###### Deepest Heading',
    '',
    '=== BEGIN DOCUMENT 1 OF 2: README.md ===',
    '',
    '```sh',
    '# comment inside bash block',
    '=== BEGIN DOCUMENT 9 OF 9: ignored.md ===',
    'echo hi',
    '```',
  ].join('\n');

  const { text, headings, pageBreaks } = renderMarkdownForDocs(md);
  assert.ok(text.startsWith('Title\n\nSection A\n'));
  assert.ok(text.includes('# comment inside bash block'));
  assert.equal(headings.length, 4);
  assert.deepEqual(headings[0], { start: 1, end: 6, namedStyleType: 'HEADING_1' });
  assert.deepEqual(headings[1], { start: 8, end: 17, namedStyleType: 'HEADING_2' });
  assert.equal(headings[2].namedStyleType, 'HEADING_5');
  assert.equal(headings[3].namedStyleType, 'HEADING_6');

  assert.equal(pageBreaks.length, 1);
  assert.equal(
    text.slice(pageBreaks[0].start - 1, pageBreaks[0].end - 1),
    '=== BEGIN DOCUMENT 1 OF 2: README.md ===',
  );
});

test('buildDocsBatchUpdate resets pageBreakBefore and applies document boundary page breaks', () => {
  const reqs = buildDocsBatchUpdate(
    '# Bundle\n\n=== BEGIN DOCUMENT 1 OF 1: a.md ===\n\n# Document 1 of 1: a.md',
    45,
  );
  assert.deepEqual(reqs[0].deleteContentRange, {
    range: { startIndex: 1, endIndex: 44 },
  });
  assert.deepEqual(reqs[2].updateParagraphStyle?.paragraphStyle, {
    namedStyleType: 'NORMAL_TEXT',
    pageBreakBefore: false,
  });
  assert.equal(reqs[2].updateParagraphStyle?.fields, 'namedStyleType,pageBreakBefore');

  const pageBreakReq = reqs.find((r) => r.updateParagraphStyle?.fields === 'pageBreakBefore');
  assert.ok(pageBreakReq);
  assert.equal(pageBreakReq.updateParagraphStyle?.paragraphStyle.pageBreakBefore, true);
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
