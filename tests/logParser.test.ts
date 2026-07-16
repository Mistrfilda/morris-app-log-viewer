import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { parseLogFile, parseLogLine, summarizeLogFile } from '../server/services/logParser'

describe('log parser', () => {
	it('returns matching log entries from newest to oldest before pagination', async () => {
		const directory = await mkdtemp(join(tmpdir(), 'morris-log-parser-'))
		const filePath = join(directory, 'app.log')

		try {
			await writeFile(filePath, [
				'[2026-05-02T17:59:15.861353+02:00] default.INFO: Older entry [] {"memory_peak_usage":"36.5 MB"}',
				'[2026-05-02T18:01:15.861353+02:00] default.ERROR: Newest entry [] {"memory_peak_usage":"37.5 MB"}',
				'[2026-05-02T18:00:15.861353+02:00] default.WARNING: Middle entry [] {"memory_peak_usage":"37 MB"}',
			].join('\n'))

			const firstPage = await parseLogFile(filePath, { limit: 2, offset: 0 })
			const secondPage = await parseLogFile(filePath, { limit: 2, offset: 2 })

			expect(firstPage.totalMatched).toBe(3)
			expect(firstPage.entries.map((entry) => entry.message)).toEqual(['Newest entry', 'Middle entry'])
			expect(secondPage.entries.map((entry) => entry.message)).toEqual(['Older entry'])
		} finally {
			await rm(directory, { recursive: true, force: true })
		}
	})

	it('parses Monolog-like lines with context and extra metadata', () => {
		const entry = parseLogLine('[2026-05-02T17:59:15.861353+02:00] default.ERROR: Doctrine error {"exception":"detail"} {"memory_peak_usage":"38.5 MB","file":"/app/file.php","line":13,"class":"App\\\\Service","function":"run"}', 1)

		expect(entry.timestamp).toBe('2026-05-02T17:59:15.861353+02:00')
		expect(entry.channel).toBe('default')
		expect(entry.level).toBe('ERROR')
		expect(entry.message).toBe('Doctrine error')
		expect(entry.context).toEqual({ exception: 'detail' })
		expect(entry.contextDisplay?.summary[0]).toMatchObject({ key: 'exception', kind: 'error', value: 'detail' })
		expect(entry.extra?.memory_peak_usage).toBe('38.5 MB')
		expect(entry.extra?.line).toBe(13)
	})

	it('builds context display for Gemini invalid JSON context', () => {
		const entry = parseLogLine('[2026-05-22T16:47:07.334724+02:00] default.ERROR: Gemini response is not a valid JSON object. {"fileName":"portfolio-009-01e54ed5-9b2f-4392-8f10-9fcc3a162e29.json","jsonError":"Syntax error"} {"memory_peak_usage":"38.5 MB","file":"/var/src/Stock/AiAnalysis/StockAiAnalysisGeminiProcessorFacade.php","line":255,"class":"App\\\\Stock\\\\AiAnalysis\\\\StockAiAnalysisGeminiProcessorFacade","callType":"->","function":"decodeJsonObject"}', 294)

		expect(entry.context).toEqual({
			fileName: 'portfolio-009-01e54ed5-9b2f-4392-8f10-9fcc3a162e29.json',
			jsonError: 'Syntax error',
		})
		expect(entry.contextDisplay?.summary).toEqual([
			expect.objectContaining({ key: 'fileName', kind: 'file' }),
			expect.objectContaining({ key: 'jsonError', kind: 'error' }),
		])
	})

	it('builds collapsed context display for Gemini response context', () => {
		const response = '{"analysis":"' + 'This generated response is intentionally long. '.repeat(8) + '"}'
		const entry = parseLogLine(`[2026-05-22T16:47:07.652506+02:00] default.DEBUG: Gemini response {"fileName":"portfolio-009-01e54ed5-9b2f-4392-8f10-9fcc3a162e29.json","response":${JSON.stringify(response)}} {"memory_peak_usage":"38.5 MB","file":"/var/src/Stock/AiAnalysis/StockAiAnalysisGeminiProcessorFacade.php","line":256,"class":"App\\\\Stock\\\\AiAnalysis\\\\StockAiAnalysisGeminiProcessorFacade","callType":"->","function":"decodeJsonObject"}`, 295)

		const responseField = entry.contextDisplay?.details.find((field) => field.key === 'response')

		expect(entry.contextDisplay?.summary[0]).toMatchObject({ key: 'fileName', kind: 'file' })
		expect(responseField).toMatchObject({ key: 'response', kind: 'json', language: 'json', collapsed: true, truncated: true })
		expect(responseField?.value).toContain('\n')
	})

	it('keeps JSON messages separate from context and extra', () => {
		const entry = parseLogLine('[2026-05-02T19:09:56.682054+02:00] default.INFO: {"requestId":"stock_ai_analysis_gemini_process-1777741654"} [] {"memory_peak_usage":"36.5 MB"}', 2)

		expect(entry.message).toBe('{"requestId":"stock_ai_analysis_gemini_process-1777741654"}')
		expect(entry.context).toEqual([])
		expect(entry.contextDisplay).toBeUndefined()
		expect(entry.extra?.memory_peak_usage).toBe('36.5 MB')
	})

	it('falls back to a raw entry for unparseable lines', () => {
		const entry = parseLogLine('not a monolog line', 3)

		expect(entry.message).toBe('not a monolog line')
		expect(entry.raw).toBe('not a monolog line')
		expect(entry.level).toBeUndefined()
	})

	it('extracts nested correlation values from JSON messages and context', () => {
		const entry = parseLogLine('[2026-05-22T16:47:07.334724+02:00] default.INFO: {"requestId":"job-123","additionalData":{"runId":"run-456"}} {"jobRequestType":"stock_process"} {"traceId":"trace-789"}', 10)

		expect(entry.correlations).toEqual([
			{ key: 'requestId', value: 'job-123' },
			{ key: 'runId', value: 'run-456' },
			{ key: 'jobRequestType', value: 'stock_process' },
			{ key: 'traceId', value: 'trace-789' },
		])
	})

	it('compares time filters by instant instead of timestamp text', async () => {
		const directory = await mkdtemp(join(tmpdir(), 'morris-log-time-filter-'))
		const filePath = join(directory, 'app.log')

		try {
			await writeFile(filePath, [
				'[2026-05-22T16:00:00+02:00] default.INFO: Before threshold [] {}',
				'[2026-05-22T18:00:00+02:00] default.INFO: After threshold [] {}',
			].join('\n'))

			const result = await parseLogFile(filePath, {
				from: Date.parse('2026-05-22T15:00:00Z'),
				limit: 20,
				offset: 0,
			})

			expect(result.entries.map((entry) => entry.message)).toEqual(['After threshold'])
		} finally {
			await rm(directory, { recursive: true, force: true })
		}
	})

	it('builds a file summary with the latest error and level counts', async () => {
		const directory = await mkdtemp(join(tmpdir(), 'morris-log-summary-'))
		const filePath = join(directory, 'app.log')

		try {
			await writeFile(filePath, [
				'[2026-05-22T15:00:00+02:00] default.ERROR: Older error [] {}',
				'[2026-05-22T16:00:00+02:00] default.INFO: Latest entry [] {}',
				'[2026-05-22T15:30:00+02:00] default.CRITICAL: Latest error @@ report.html [] {}',
			].join('\n'))

			const summary = await summarizeLogFile(filePath)

			expect(summary).toMatchObject({
				entryCount: 3,
				levelCounts: { ERROR: 1, INFO: 1, CRITICAL: 1 },
				latestEntryAt: '2026-05-22T16:00:00+02:00',
				latestError: {
					lineNumber: 3,
					message: 'Latest error @@ report.html',
				},
			})
			expect(summary.latestError?.tracyLinks).toEqual([{ file: 'report.html', source: 'explicit', available: false }])
		} finally {
			await rm(directory, { recursive: true, force: true })
		}
	})
})
