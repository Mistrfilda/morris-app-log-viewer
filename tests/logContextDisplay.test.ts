import { describe, expect, it } from 'vitest'

import { buildLogContextDisplay } from '../server/services/logContextDisplay'

describe('log context display builder', () => {
	it('builds generic fields for object context', () => {
		const display = buildLogContextDisplay({ userId: 123, active: true })

		expect(display?.summary).toEqual([])
		expect(display?.details).toEqual([
			expect.objectContaining({ key: 'userId', label: 'User Id', kind: 'number', value: 123 }),
			expect.objectContaining({ key: 'active', label: 'Active', kind: 'boolean', value: true }),
		])
	})

	it('collapses long response strings', () => {
		const display = buildLogContextDisplay({ response: 'not-json '.repeat(40) })
		const field = display?.details[0]

		expect(field).toMatchObject({ key: 'response', kind: 'code', collapsed: true, truncated: true })
		expect(field?.preview?.endsWith('…')).toBe(true)
	})

	it('pretty prints valid JSON-like strings', () => {
		const display = buildLogContextDisplay({ payload: '{"status":"ok","items":[1,2]}' })
		const field = display?.details[0]

		expect(field).toMatchObject({ key: 'payload', kind: 'json', language: 'json' })
		expect(field?.value).toBe(JSON.stringify({ status: 'ok', items: [1, 2] }, null, 2))
	})

	it('keeps invalid JSON-like strings as text/code fallback', () => {
		const display = buildLogContextDisplay({ response: '{"status":"ok"' })
		const field = display?.details[0]

		expect(field).toMatchObject({ key: 'response', kind: 'code', value: '{"status":"ok"' })
		expect(field?.language).toBeUndefined()
	})

	it('does not build display for empty context arrays', () => {
		expect(buildLogContextDisplay([])).toBeUndefined()
	})

	it('applies optional Morris context hints from extra metadata', () => {
		const display = buildLogContextDisplay(
			{
				fileName: 'portfolio.json',
				response: '{"ok":true}',
			},
			{
				morris: {
					version: 1,
					context: {
						summary: ['response'],
						fields: {
							response: {
								label: 'Gemini response',
								kind: 'json',
								language: 'json',
								collapsed: true,
							},
						},
					},
				},
			},
		)

		expect(display?.summary).toEqual([
			expect.objectContaining({ key: 'response', label: 'Gemini response', kind: 'json', language: 'json', collapsed: true }),
		])
		expect(display?.details).toEqual([
			expect.objectContaining({ key: 'fileName', kind: 'file' }),
		])
	})
})