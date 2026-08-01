import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { createApp, createRouter, defineEventHandler, toWebHandler } from 'h3'
import { afterAll, describe, expect, it, vi } from 'vitest'

vi.stubGlobal('defineEventHandler', defineEventHandler)

const { default: markdownHandler } = await import('../server/api/tracy/[file]/markdown.get')

afterAll(() => {
	vi.unstubAllGlobals()
	vi.unstubAllEnvs()
})

describe('Tracy Markdown API', () => {
	it('serves a matching companion inline or as a download with safe headers', async () => {
		const directory = await mkdtemp(join(tmpdir(), 'morris-tracy-markdown-api-'))
		const markdown = '# Test exception\n\nSafe diagnostic content.'

		try {
			await writeFile(join(directory, 'exception--test.html'), '<!doctype html><title>Test</title>')
			await writeFile(join(directory, 'exception--test.md'), markdown)
			vi.stubEnv('LOG_DIRECTORY', directory)

			const fetchApp = createTestApp()
			const inlineResponse = await fetchApp(new Request('http://localhost/api/tracy/exception--test.html/markdown'))

			expect(inlineResponse.status).toBe(200)
			expect(inlineResponse.headers.get('content-type')).toBe('text/markdown; charset=utf-8')
			expect(inlineResponse.headers.get('content-disposition')).toBe("inline; filename*=UTF-8''exception--test.md")
			expect(inlineResponse.headers.get('content-security-policy')).toBe("sandbox; default-src 'none'")
			expect(await inlineResponse.text()).toBe(markdown)

			const downloadResponse = await fetchApp(new Request('http://localhost/api/tracy/exception--test.html/markdown?download=1'))

			expect(downloadResponse.status).toBe(200)
			expect(downloadResponse.headers.get('content-disposition')).toBe("attachment; filename*=UTF-8''exception--test.md")
		} finally {
			vi.unstubAllEnvs()
			await rm(directory, { recursive: true, force: true })
		}
	})

	it('returns 404 for a missing companion and 400 for an invalid source extension', async () => {
		const directory = await mkdtemp(join(tmpdir(), 'morris-tracy-markdown-api-'))

		try {
			await writeFile(join(directory, 'exception--test.html'), '<!doctype html><title>Test</title>')
			vi.stubEnv('LOG_DIRECTORY', directory)

			const fetchApp = createTestApp()
			const missingResponse = await fetchApp(new Request('http://localhost/api/tracy/exception--test.html/markdown'))
			const invalidResponse = await fetchApp(new Request('http://localhost/api/tracy/exception--test.md/markdown'))

			expect(missingResponse.status).toBe(404)
			expect(invalidResponse.status).toBe(400)
		} finally {
			vi.unstubAllEnvs()
			await rm(directory, { recursive: true, force: true })
		}
	})
})

function createTestApp() {
	const app = createApp()
	const router = createRouter()

	router.get('/api/tracy/:file/markdown', markdownHandler)
	app.use(router)

	return toWebHandler(app)
}
