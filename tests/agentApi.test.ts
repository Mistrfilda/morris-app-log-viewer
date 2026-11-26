import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { createApp, createRouter, defineEventHandler, toWebHandler } from 'h3'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { clearAgentIncidentCache } from '../server/services/agentIncidentService'

vi.stubGlobal('defineEventHandler', defineEventHandler)

const { default: incidentsHandler } = await import('../server/api/agent/incidents.get')
const { default: tracyDetailHandler } = await import('../server/api/agent/tracy/[file].get')
const { default: logDetailHandler } = await import('../server/api/agent/logs/[file].get')
const { default: llmsTxtHandler } = await import('../server/routes/llms.txt.get')

afterAll(() => {
	vi.unstubAllGlobals()
	vi.unstubAllEnvs()
})

beforeEach(() => {
	clearAgentIncidentCache()
})

function createAgentTestApp() {
	const app = createApp()
	const router = createRouter()

	router.get('/llms.txt', llmsTxtHandler)
	router.get('/api/agent/incidents', incidentsHandler)
	router.get('/api/agent/tracy/:file', tracyDetailHandler)
	router.get('/api/agent/logs/:file', logDetailHandler)
	app.use(router)

	return toWebHandler(app)
}

describe('Agent HTTP API', () => {
	it('serves /llms.txt with markdown instructions, relative agent endpoints, and security headers', async () => {
		const fetchApp = createAgentTestApp()
		const response = await fetchApp(new Request('http://localhost/llms.txt'))

		expect(response.status).toBe(200)
		expect(response.headers.get('content-type')).toBe('text/markdown; charset=utf-8')
		expect(response.headers.get('x-content-type-options')).toBe('nosniff')
		expect(response.headers.get('referrer-policy')).toBe('no-referrer')
		expect(response.headers.get('content-security-policy')).toBe("sandbox; default-src 'none'")

		const body = await response.text()
		expect(body).toContain('/api/agent/incidents')
		expect(body).toContain('/api/agent/tracy/:file')
		expect(body).toContain('/api/agent/logs/:file')
		expect(body).toContain('format=json')
		expect(body).toContain('maxLines')
		expect(body).toContain('full=1')
	})
	it('serves /api/agent/incidents in Markdown by default and JSON via format or Accept header', async () => {
		const directory = await mkdtemp(join(tmpdir(), 'morris-agent-api-'))

		try {
			await writeFile(
				join(directory, 'exception--2026-07-23--14-27--aaa.html'),
				'<title>TypeError</title>',
			)
			await writeFile(
				join(directory, 'exception--2026-07-23--14-27--aaa.md'),
				[
					'# TypeError: Harvest failed with $harvestAccessToken = 50',
					'',
					'in /Users/filip/Sites/my-portfolio-tracker/src/Cash/HarvestTimeDownloader.php:28',
					'',
					'## Environment',
					'',
					'| Key | Value |',
					'|-----|-------|',
					'| Source | CLI: bin/console sync |',
				].join('\n'),
			)
			await writeFile(
				join(directory, 'app-log-2026-07-23.log'),
				'[2026-07-23T14:27:00+00:00] app.ERROR: Broker sync failed for /var/src/Broker/Sync.php {"apiKey":"sk-secret-123","requestId":"req-77"} {"file":"/var/src/Broker/Sync.php","line":19}\n',
			)

			vi.stubEnv('LOG_DIRECTORY', directory)
			vi.stubEnv('APP_PATH_PREFIXES', '/var,/Users/filip/Sites/my-portfolio-tracker')

			const fetchApp = createAgentTestApp()

			const mdResponse = await fetchApp(new Request('http://localhost/api/agent/incidents'))
			expect(mdResponse.status).toBe(200)
			expect(mdResponse.headers.get('content-type')).toBe('text/markdown; charset=utf-8')
			expect(mdResponse.headers.get('x-content-type-options')).toBe('nosniff')
			expect(mdResponse.headers.get('referrer-policy')).toBe('no-referrer')
			expect(mdResponse.headers.get('content-security-policy')).toBe("sandbox; default-src 'none'")

			const mdText = await mdResponse.text()
			expect(mdText).toContain('# Morris Incidents Summary')
			expect(mdText).toContain('src/Cash/HarvestTimeDownloader.php:28')
			expect(mdText).toContain('src/Broker/Sync.php:19')
			expect(mdText).toContain('/api/agent/tracy/exception--2026-07-23--14-27--aaa.html')
			expect(mdText).toContain('/api/agent/logs/app-log-2026-07-23.log')
			expect(mdText).toContain('$harvestAccessToken = [REDACTED]')
			expect(mdText).not.toContain('sk-secret-123')

			const jsonQueryResponse = await fetchApp(new Request('http://localhost/api/agent/incidents?format=json&source=tracy'))
			expect(jsonQueryResponse.status).toBe(200)
			expect(jsonQueryResponse.headers.get('content-type')).toContain('application/json')
			const jsonPayload = await jsonQueryResponse.json()
			expect(jsonPayload.window.scannedTracyFiles).toBe(1)
			expect(jsonPayload.window.scannedLogFiles).toBe(0)
			expect(jsonPayload.incidents).toHaveLength(1)

			const acceptJsonResponse = await fetchApp(
				new Request('http://localhost/api/agent/incidents', {
					headers: { accept: 'application/json' },
				}),
			)
			expect(acceptJsonResponse.status).toBe(200)
			expect(acceptJsonResponse.headers.get('content-type')).toContain('application/json')

			// Explicit ?format=markdown overrides Accept: application/json
			const overrideResponse = await fetchApp(
				new Request('http://localhost/api/agent/incidents?format=markdown', {
					headers: { accept: 'application/json' },
				}),
			)
			expect(overrideResponse.status).toBe(200)
			expect(overrideResponse.headers.get('content-type')).toBe('text/markdown; charset=utf-8')
		} finally {
			vi.unstubAllEnvs()
			await rm(directory, { recursive: true, force: true })
		}
	})

	it('validates /api/agent/incidents query parameters and handles empty directories cleanly', async () => {
		const directory = await mkdtemp(join(tmpdir(), 'morris-agent-empty-'))

		try {
			vi.stubEnv('LOG_DIRECTORY', directory)
			const fetchApp = createAgentTestApp()

			const emptyResponse = await fetchApp(new Request('http://localhost/api/agent/incidents'))
			expect(emptyResponse.status).toBe(200)
			expect(await emptyResponse.text()).toContain('No matching incidents found')

			for (const invalidQuery of ['days=0', 'days=abc', 'limit=-5', 'source=unknown', 'format=xml']) {
				const res = await fetchApp(new Request(`http://localhost/api/agent/incidents?${invalidQuery}`))
				expect(res.status, `Expected 400 for ${invalidQuery}`).toBe(400)
			}
		} finally {
			vi.unstubAllEnvs()
			await rm(directory, { recursive: true, force: true })
		}
	})

	it('serves sanitized Tracy details with .md alias, maxLines truncation, full=1, and HTML metadata fallback', async () => {
		const directory = await mkdtemp(join(tmpdir(), 'morris-agent-tracy-'))

		try {
			const longMarkdown = [
				'# RuntimeException: Sync failed',
				'',
				'in /var/src/Cash/SyncService.php:12',
				'',
				"   'apiKey' => 'super-secret-key-999'",
				'Authorization: Bearer secret-jwt-token',
				...Array.from({ length: 40 }, (_, index) => `Stack line ${index + 1} in /var/src/Cash/Step${index + 1}.php:10`),
				'',
				'## Environment',
				'',
				'| Key | Value |',
				'|-----|-------|',
				'| PHP | 8.5.8 |',
			].join('\n')

			await writeFile(join(directory, 'exception--test.html'), '<title>RuntimeException: Sync failed</title>')
			await writeFile(join(directory, 'exception--test.md'), longMarkdown)
			await writeFile(
				join(directory, 'exception--only-html.html'),
				'<!doctype html><title>ErrorException: Secret token=abc123 in /var/src/App.php</title>',
			)

			vi.stubEnv('LOG_DIRECTORY', directory)
			const fetchApp = createAgentTestApp()

			// Truncated response via .md alias
			const truncatedRes = await fetchApp(new Request('http://localhost/api/agent/tracy/exception--test.md?maxLines=12'))
			expect(truncatedRes.status).toBe(200)
			expect(truncatedRes.headers.get('content-type')).toBe('text/markdown; charset=utf-8')
			expect(truncatedRes.headers.get('content-security-policy')).toBe("sandbox; default-src 'none'")
			const truncatedText = await truncatedRes.text()
			expect(truncatedText).toContain('Truncated: showing 12 of')
			expect(truncatedText).toContain('/api/agent/tracy/exception--test.html?full=1')
			expect(truncatedText).toContain("in src/Cash/SyncService.php:12")
			expect(truncatedText).toContain("'apiKey' => '[REDACTED]'")
			expect(truncatedText).toContain('Authorization: Bearer [REDACTED]')
			expect(truncatedText).not.toContain('super-secret-key-999')
			expect(truncatedText).not.toContain('secret-jwt-token')

			// Full response via .html name and JSON
			const fullJsonRes = await fetchApp(
				new Request('http://localhost/api/agent/tracy/exception--test.html?full=1&format=json'),
			)
			expect(fullJsonRes.status).toBe(200)
			const fullData = await fullJsonRes.json()
			expect(fullData.truncated).toBe(false)
			expect(fullData.returnedLines).toBe(fullData.totalLines)
			expect(fullData.location).toEqual({ file: 'src/Cash/SyncService.php', line: 12 })
			expect(fullData.content).toContain('Stack line 40 in src/Cash/Step40.php:10')

			// HTML without companion .md returns 200 metadata fallback
			const fallbackRes = await fetchApp(
				new Request('http://localhost/api/agent/tracy/exception--only-html.html?format=json'),
			)
			expect(fallbackRes.status).toBe(200)
			const fallbackData = await fallbackRes.json()
			expect(fallbackData.hasMarkdown).toBe(false)
			expect(fallbackData.tracyTitle).toContain('token=[REDACTED]')
			expect(fallbackData.tracyTitle).toContain('src/App.php')
			expect(fallbackData.tracyTitle).not.toContain('abc123')

			// Missing file -> 404; traversal / disallowed extension -> 400
			expect((await fetchApp(new Request('http://localhost/api/agent/tracy/exception--missing.html'))).status).toBe(404)
			expect((await fetchApp(new Request('http://localhost/api/agent/tracy/..%2FREADME.md'))).status).toBe(400)
			expect((await fetchApp(new Request('http://localhost/api/agent/tracy/sub%2Fexception.html'))).status).toBe(400)
			expect((await fetchApp(new Request('http://localhost/api/agent/tracy/secrets.env'))).status).toBe(400)
		} finally {
			vi.unstubAllEnvs()
			await rm(directory, { recursive: true, force: true })
		}
	})

	it('serves filtered and sanitized log entries via /api/agent/logs/:file', async () => {
		const directory = await mkdtemp(join(tmpdir(), 'morris-agent-logs-'))

		try {
			await writeFile(join(directory, 'exception--linked.html'), '<title>Linked</title>')
			await writeFile(join(directory, 'exception--linked.md'), '# Linked')
			await writeFile(
				join(directory, 'app-log-2026-07-23.log'),
				[
					'[2026-07-23T10:00:00+00:00] app.INFO: Started job {"requestId":"req-1"} []',
					'[2026-07-23T10:05:00+00:00] app.ERROR: Failed calling /var/src/Api/Client.php (exception--linked.html) {"apiKey":"secret-xyz","password":"pw1","requestId":"req-2","file":"/var/src/Api/Client.php"} {"file":"/var/src/Api/Client.php","line":88}',
				].join('\n') + '\n',
			)

			vi.stubEnv('LOG_DIRECTORY', directory)
			const fetchApp = createAgentTestApp()

			const mdRes = await fetchApp(new Request('http://localhost/api/agent/logs/app-log-2026-07-23.log?level=ERROR'))
			expect(mdRes.status).toBe(200)
			expect(mdRes.headers.get('content-type')).toBe('text/markdown; charset=utf-8')
			expect(mdRes.headers.get('content-security-policy')).toBe("sandbox; default-src 'none'")
			const mdBody = await mdRes.text()
			expect(mdBody).toContain('src/Api/Client.php:88')
			expect(mdBody).toContain('[REDACTED]')
			expect(mdBody).toContain('/api/agent/tracy/exception--linked.html')
			expect(mdBody).not.toContain('secret-xyz')
			expect(mdBody).not.toContain('pw1')

			const jsonRes = await fetchApp(
				new Request(
					'http://localhost/api/agent/logs/app-log-2026-07-23.log?format=json&from=2026-07-23T10:01:00Z&to=2026-07-23T10:10:00Z',
				),
			)
			expect(jsonRes.status).toBe(200)
			const jsonData = await jsonRes.json()
			expect(jsonData.totalMatched).toBe(1)
			expect(jsonData.entries[0].location).toEqual({ file: 'src/Api/Client.php', line: 88 })
			expect(jsonData.entries[0].context).toEqual({
				apiKey: '[REDACTED]',
				password: '[REDACTED]',
				requestId: 'req-2',
				file: 'src/Api/Client.php',
			})
			expect(jsonData.entries[0].tracyRefs[0]).toMatchObject({
				file: 'exception--linked.html',
				hasMarkdown: true,
			})

			// Validation & safety edge cases
			expect(
				(await fetchApp(new Request('http://localhost/api/agent/logs/app-log-2026-07-23.log?from=2026-07-24T00:00:00Z&to=2026-07-23T00:00:00Z'))).status,
			).toBe(400)
			expect(
				(await fetchApp(new Request('http://localhost/api/agent/logs/app-log-2026-07-23.log?from=not-a-date'))).status,
			).toBe(400)
			expect(
				(await fetchApp(new Request('http://localhost/api/agent/logs/app-log-2026-07-23.log?limit=-1'))).status,
			).toBe(400)
			expect((await fetchApp(new Request('http://localhost/api/agent/logs/missing.log'))).status).toBe(404)
			expect((await fetchApp(new Request('http://localhost/api/agent/logs/..%2FREADME.md'))).status).toBe(400)
			expect((await fetchApp(new Request('http://localhost/api/agent/logs/app.ts'))).status).toBe(400)
		} finally {
			vi.unstubAllEnvs()
			await rm(directory, { recursive: true, force: true })
		}
	})
})
