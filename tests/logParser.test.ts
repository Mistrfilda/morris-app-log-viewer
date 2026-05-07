import { describe, expect, it } from 'vitest'

import { parseLogLine } from '../server/services/logParser'

describe('log parser', () => {
	it('parses Monolog-like lines with context and extra metadata', () => {
		const entry = parseLogLine('[2026-05-02T17:59:15.861353+02:00] default.ERROR: Doctrine error {"exception":"detail"} {"memory_peak_usage":"38.5 MB","file":"/app/file.php","line":13,"class":"App\\\\Service","function":"run"}', 1)

		expect(entry.timestamp).toBe('2026-05-02T17:59:15.861353+02:00')
		expect(entry.channel).toBe('default')
		expect(entry.level).toBe('ERROR')
		expect(entry.message).toBe('Doctrine error')
		expect(entry.context).toEqual({ exception: 'detail' })
		expect(entry.extra?.memory_peak_usage).toBe('38.5 MB')
		expect(entry.extra?.line).toBe(13)
	})

	it('keeps JSON messages separate from context and extra', () => {
		const entry = parseLogLine('[2026-05-02T19:09:56.682054+02:00] default.INFO: {"requestId":"stock_ai_analysis_gemini_process-1777741654"} [] {"memory_peak_usage":"36.5 MB"}', 2)

		expect(entry.message).toBe('{"requestId":"stock_ai_analysis_gemini_process-1777741654"}')
		expect(entry.context).toEqual([])
		expect(entry.extra?.memory_peak_usage).toBe('36.5 MB')
	})

	it('falls back to a raw entry for unparseable lines', () => {
		const entry = parseLogLine('not a monolog line', 3)

		expect(entry.message).toBe('not a monolog line')
		expect(entry.raw).toBe('not a monolog line')
		expect(entry.level).toBeUndefined()
	})
})