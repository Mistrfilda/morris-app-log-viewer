import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { findTracyMarkdownFile } from '../server/services/tracyService'
import { UnsafePathError } from '../server/utils/pathSafety'

describe('Tracy Markdown companions', () => {
	it('finds a Markdown file with the same basename as a Tracy HTML file', async () => {
		const directory = await mkdtemp(join(tmpdir(), 'morris-tracy-markdown-'))

		try {
			await writeFile(join(directory, 'exception--test.html'), '<!doctype html><title>Test</title>')
			await writeFile(join(directory, 'exception--test.md'), '# Test exception')

			await expect(findTracyMarkdownFile(directory, 'exception--test.html')).resolves.toMatchObject({
				name: 'exception--test.md',
				sizeBytes: 16,
			})
		} finally {
			await rm(directory, { recursive: true, force: true })
		}
	})

	it('does not match a Markdown file with a different basename', async () => {
		const directory = await mkdtemp(join(tmpdir(), 'morris-tracy-markdown-'))

		try {
			await writeFile(join(directory, 'exception--test.html'), '<!doctype html><title>Test</title>')
			await writeFile(join(directory, 'another-exception.md'), '# Another exception')

			await expect(findTracyMarkdownFile(directory, 'exception--test.html')).resolves.toBeUndefined()
		} finally {
			await rm(directory, { recursive: true, force: true })
		}
	})

	it('rejects traversal and unexpected source extensions', async () => {
		await expect(findTracyMarkdownFile('/tmp/logs', '../exception.html')).rejects.toThrow(UnsafePathError)
		await expect(findTracyMarkdownFile('/tmp/logs', 'exception.md')).rejects.toThrow(UnsafePathError)
	})
})
