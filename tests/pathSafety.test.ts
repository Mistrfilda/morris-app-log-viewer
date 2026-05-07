import { describe, expect, it } from 'vitest'

import { isPathInsideRoot, resolveSafeFilePath, UnsafePathError } from '../server/utils/pathSafety'

describe('path safety', () => {
	it('allows files inside the configured root', () => {
		const resolvedPath = resolveSafeFilePath('/tmp/logs', 'app.log', ['.log'])

		expect(resolvedPath).toBe('/tmp/logs/app.log')
	})

	it('rejects path traversal outside the root', () => {
		expect(() => resolveSafeFilePath('/tmp/logs', '../README.md', ['.md'])).toThrow(UnsafePathError)
	})

	it('rejects nested paths for file endpoints', () => {
		expect(() => resolveSafeFilePath('/tmp/logs', 'nested/app.log', ['.log'])).toThrow(UnsafePathError)
	})

	it('rejects unexpected extensions', () => {
		expect(() => resolveSafeFilePath('/tmp/logs', 'app.txt', ['.log'])).toThrow(UnsafePathError)
	})

	it('detects whether a path is inside the root', () => {
		expect(isPathInsideRoot('/tmp/logs', '/tmp/logs/app.log')).toBe(true)
		expect(isPathInsideRoot('/tmp/logs', '/tmp/app.log')).toBe(false)
	})
})