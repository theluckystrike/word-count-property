import { countWords, readableText, scanLines } from './core/index';

export type CountMode = 'source' | 'rendered';

export interface WordCountStats {
	wordCount: number;
	readingTimeMinutes: number;
	readingTimeSeconds: number;
}

export interface TrackedVaultSummary {
	trackedCount: number;
	updatedCount: number;
	conflictCount: number;
	totalWords: number;
	totalMinutes: number;
}

/** Counts a note body and estimates its reading time with the same text rules. */
export function deriveStats(
	markdown: string,
	mode: CountMode = 'source',
	includeCodeBlocks = false,
	wordsPerMinute = 200,
	cjkCharsPerMinute = 500,
): WordCountStats {
	const normalized = (typeof markdown === 'string' ? markdown : '')
		.replace(/^\uFEFF/, '')
		.replace(/\r\n?/g, '\n');
	const text = mode === 'rendered'
		? readableText(normalized, includeCodeBlocks)
		: scanLines(normalized).filter((line) => !line.inFrontmatter).map((line) => line.text).join('\n');
	const { words, cjkChars } = countWords(text);
	const wpm = positive(wordsPerMinute, 200);
	const cpm = positive(cjkCharsPerMinute, 500);
	const exactSeconds = (words / wpm + cjkChars / cpm) * 60;
	const readingTimeSeconds = Math.ceil(Math.round(exactSeconds * 1e6) / 1e6);
	return {
		wordCount: words + cjkChars,
		readingTimeMinutes: readingTimeSeconds === 0 ? 0 : Math.ceil(readingTimeSeconds / 60),
		readingTimeSeconds,
	};
}

function positive(value: number, fallback: number): number {
	return Number.isFinite(value) && value > 0 ? value : fallback;
}

/** Formats a local reading preview summary with singular/plural word count and sub-minute clarity. */
export function formatReadingPreview(stats: WordCountStats): string {
	const words = stats.wordCount === 1 ? '1 word' : `${stats.wordCount} words`;
	const time = stats.wordCount === 0
		? '0 min read'
		: stats.readingTimeSeconds < 60
			? '<1 min read'
			: `${stats.readingTimeMinutes} min read`;
	return `Local preview: ${words}, ${time}. Stored properties use source counting.`;
}

/** Formats a vault-wide tracked notes refresh summary with singular/plural labels. */
export function formatTrackedSummary(summary: TrackedVaultSummary): string {
	if (summary.trackedCount === 0) return 'No tracked notes found in this vault.';
	const noteWord = summary.trackedCount === 1 ? 'note' : 'notes';
	const wordLabel = summary.totalWords === 1 ? '1 word' : `${summary.totalWords} words`;
	const details = [`${summary.updatedCount} updated`];
	if (summary.conflictCount > 0) details.push(`${summary.conflictCount} skipped due to conflict`);
	return `Checked ${summary.trackedCount} tracked ${noteWord} (${details.join(', ')}): ${wordLabel}, ${summary.totalMinutes} min total.`;
}
