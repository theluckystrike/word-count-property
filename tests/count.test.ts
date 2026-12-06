import { describe, expect, it } from 'vitest';
import vectors from './vectors/word-count-property.json';
import { deriveStats, formatReadingPreview, formatTrackedSummary, type CountMode } from '../src/count';

describe('golden vectors (packages/spec/vectors/word-count-property.json)', () => {
	for (const c of vectors.cases) {
		it(c.name, () => {
			const [markdown, mode, includeCode, wpm, cpm] = c.args as [string, CountMode, boolean, number, number];
			expect(deriveStats(markdown, mode, includeCode, wpm, cpm)).toEqual(c.expected);
		});
	}
});

describe('source counting rules', () => {
	it.each([
		{ name: 'accepts the YAML close marker', text: '---\na: 1\n...\nVisible words', words: 2 },
		{ name: 'ignores a full closed frontmatter block', text: '---\ntitle: Three hidden words\n---\nBody', words: 1 },
		{ name: 'counts an unclosed frontmatter fence as ordinary text', text: '---\nkey: value\nBody words', words: 4 },
		{ name: 'normalizes CRLF lines', text: 'one\r\ntwo', words: 2 },
		{ name: 'returns zero for spaces and newlines', text: '  \n \t\n', words: 0 },
		{ name: 'counts headings and list numbers', text: '## Heading\n- bullet 12', words: 3 },
		{ name: 'counts source comments', text: 'alpha %% hidden phrase %% omega', words: 4 },
		{ name: 'counts both names in a wikilink', text: '[[Project|Shown]]', words: 2 },
		{ name: 'counts inline code text', text: 'Use `--flag` now', words: 3 },
		{ name: 'counts CJK and Latin together', text: 'Hello 世界', words: 3 },
		{ name: 'does not count emoji as a word', text: '🙂 ready', words: 1 },
		{ name: 'counts hyphenated terms as one word', text: 'word-count ready', words: 2 },
	] as const)('$name', ({ text, words }) => {
		expect(deriveStats(text, 'source').wordCount).toBe(words);
	});
});

describe('rendered counting rules', () => {
	it.each([
		{ name: 'keeps wikilink alias text only', text: '[[Target|Visible Name]]', words: 2 },
		{ name: 'drops embedded files', text: '![[diagram.png]] visible', words: 1 },
		{ name: 'keeps HTML element text but drops its tags', text: '<span>visible</span>', words: 1 },
		{ name: 'drops HTML comments', text: 'visible <!-- hidden words -->', words: 1 },
		{ name: 'drops inline code by default', text: 'visible `hidden words`', words: 1 },
	] as const)('$name', ({ text, words }) => {
		expect(deriveStats(text, 'rendered').wordCount).toBe(words);
	});
});

describe('reading-time boundaries', () => {
	it('uses the default speed when the words-per-minute value is zero', () => {
		expect(deriveStats(Array.from({ length: 200 }, () => 'word').join(' '), 'source', false, 0).readingTimeSeconds).toBe(60);
	});

	it('uses the default speed for non-finite values', () => {
		expect(deriveStats('one two', 'source', false, Number.POSITIVE_INFINITY).readingTimeSeconds).toBe(1);
	});

	it('rounds any positive count up to at least one second and minute', () => {
		expect(deriveStats('one', 'source')).toMatchObject({ readingTimeSeconds: 1, readingTimeMinutes: 1 });
	});

	it('rounds a reading estimate up at the next minute', () => {
		expect(deriveStats(Array.from({ length: 201 }, () => 'word').join(' ')).readingTimeSeconds).toBe(61);
		expect(deriveStats(Array.from({ length: 201 }, () => 'word').join(' ')).readingTimeMinutes).toBe(2);
	});

	it('uses CJK characters per minute for CJK reading time', () => {
		expect(deriveStats('你好世界', 'source', false, 200, 60)).toMatchObject({ wordCount: 4, readingTimeSeconds: 4 });
	});

	it('keeps zero-length notes at zero minutes', () => {
		expect(deriveStats('', 'source')).toEqual({ wordCount: 0, readingTimeMinutes: 0, readingTimeSeconds: 0 });
	});

	it('strips UTF-8 BOM before frontmatter and handles CR/CRLF line endings', () => {
		expect(deriveStats('\uFEFF---\r\ntitle: Hidden\r\n---\r\nOne\rtwo\r\nthree', 'source').wordCount).toBe(3);
		expect(deriveStats('\uFEFF---\r\ntitle: Hidden\r\n---\r\nOne **two**', 'rendered').wordCount).toBe(2);
		expect(deriveStats(null as unknown as string, 'source')).toEqual({ wordCount: 0, readingTimeMinutes: 0, readingTimeSeconds: 0 });
		expect(deriveStats('one two', 'source', false, Number.NaN, -5).readingTimeSeconds).toBe(1);
	});

	it('formats local reading previews with singular/plural words and sub-minute durations', () => {
		expect(formatReadingPreview({ wordCount: 0, readingTimeMinutes: 0, readingTimeSeconds: 0 })).toContain('0 words, 0 min read');
		expect(formatReadingPreview({ wordCount: 1, readingTimeMinutes: 1, readingTimeSeconds: 1 })).toContain('1 word, <1 min read');
		expect(formatReadingPreview({ wordCount: 400, readingTimeMinutes: 2, readingTimeSeconds: 120 })).toContain('400 words, 2 min read');
	});

	it('formats vault tracked-note refresh summaries with singular/plural labels and conflict counts', () => {
		expect(formatTrackedSummary({ trackedCount: 0, updatedCount: 0, conflictCount: 0, totalWords: 0, totalMinutes: 0 }))
			.toBe('No tracked notes found in this vault.');
		expect(formatTrackedSummary({ trackedCount: 1, updatedCount: 1, conflictCount: 0, totalWords: 1, totalMinutes: 1 }))
			.toBe('Checked 1 tracked note (1 updated): 1 word, 1 min total.');
		expect(formatTrackedSummary({ trackedCount: 3, updatedCount: 2, conflictCount: 1, totalWords: 450, totalMinutes: 3 }))
			.toBe('Checked 3 tracked notes (2 updated, 1 skipped due to conflict): 450 words, 3 min total.');
	});
});
