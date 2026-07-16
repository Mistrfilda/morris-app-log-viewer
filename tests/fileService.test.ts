import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { LogViewerConfig } from '../server/config'
import { listFiles } from '../server/services/fileService'

describe('file service summaries', () => {
	it('caches summaries by file signature and marks available Tracy links', async () => {
		const directory = await mkdtemp(join(tmpdir(), 'morris-file-service-'))
		const logPath = join(directory, 'app.log')
		const tracyPath = join(directory, 'report.html')
		const config: LogViewerConfig = {
			logDirectory: directory,
			logFilePattern: '*.log',
			tracyFilePattern: '*.html',
			maxLogEntries: 500,
		}

		try {
			await writeFile(logPath, '[2026-05-22T15:00:00+02:00] default.ERROR: First error @@ report.html [] {}')
			await writeFile(tracyPath, '<!doctype html><html><head><title>Report &amp; detail</title></head><body></body></html>')

			const firstResult = await listFiles('all', config)
			const firstLog = firstResult.find((file) => file.kind === 'log')
			const tracy = firstResult.find((file) => file.kind === 'tracyHtml')

			expect(firstLog).toMatchObject({ entryCount: 1, levelCounts: { ERROR: 1 } })
			expect(firstLog?.latestError?.tracyLinks[0]).toMatchObject({ file: 'report.html', available: true })
			expect(tracy?.tracyTitle).toBe('Report & detail')

			await writeFile(logPath, [
				'[2026-05-22T15:00:00+02:00] default.ERROR: First error @@ report.html [] {}',
				'[2026-05-22T16:00:00+02:00] default.INFO: Appended entry [] {}',
			].join('\n'))

			const secondResult = await listFiles('all', config)
			const secondLog = secondResult.find((file) => file.kind === 'log')

			expect(secondLog).toMatchObject({ entryCount: 2, levelCounts: { ERROR: 1, INFO: 1 }, latestEntryAt: '2026-05-22T16:00:00+02:00' })
		} finally {
			await rm(directory, { recursive: true, force: true })
		}
	})
})
