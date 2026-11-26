import { describe, expect, it } from 'vitest'

import {
	normalizeAppPaths,
	redactSensitiveText,
	redactSensitiveValue,
	sanitizeAgentText,
} from '../server/services/agentSanitizer'

describe('agentSanitizer path normalization', () => {
	it('strips default /var prefix and custom configured prefixes', () => {
		expect(normalizeAppPaths('in /var/src/Cash/Service.php:42')).toBe('in src/Cash/Service.php:42')
		expect(
			normalizeAppPaths(
				'called in /Users/filip/Sites/my-portfolio-tracker/src/App.php:10',
				['/var', '/Users/filip/Sites/my-portfolio-tracker'],
			),
		).toBe('called in src/App.php:10')
	})

	it('falls back to known repository root directories for arbitrary Unix paths', () => {
		expect(
			normalizeAppPaths(
				'in /Users/filip/Sites/my-portfolio-tracker/src/Cash/HarvestTimeDownloader.php:28',
				['/var'],
			),
		).toBe('in src/Cash/HarvestTimeDownloader.php:28')

		expect(
			normalizeAppPaths(
				'in /Users/filip/Sites/my-portfolio-tracker/vendor/nette/di/src/DI/Container.php:224',
				['/var'],
			),
		).toBe('in vendor/nette/di/src/DI/Container.php:224')

		expect(
			normalizeAppPaths(
				'in /srv/deployments/app/bin/console:29',
				['/var'],
			),
		).toBe('in bin/console:29')
	})

	it('normalizes JSON-escaped paths without corrupting URLs', () => {
		expect(
			normalizeAppPaths('{"file":"\\/var\\/src\\/Stock\\/PriceService.php","url":"https://example.com/src/app.js"}'),
		).toBe('{"file":"src/Stock/PriceService.php","url":"https://example.com/src/app.js"}')
	})
})

describe('agentSanitizer secret redaction', () => {
	it('redacts sensitive keys recursively in structured objects while preserving normal fields', () => {
		const sanitized = redactSensitiveValue({
			apiKey: 'sk-live-123456',
			nested: {
				accessToken: 'tok_abc',
				dbPassword: 's3cr3t',
				clientSecret: 'sec_999',
				cookie: 'session=xyz',
				authorization: 'Bearer eyJhbGciOi',
				dsn: 'postgres://user:pass@localhost:5432/app',
				file: '/var/src/Service/Client.php',
				line: 42,
			},
			items: [{ private_key: '-----BEGIN KEY-----', status: 'ok' }],
		})

		expect(sanitized).toEqual({
			apiKey: '[REDACTED]',
			nested: {
				accessToken: '[REDACTED]',
				dbPassword: '[REDACTED]',
				clientSecret: '[REDACTED]',
				cookie: '[REDACTED]',
				authorization: '[REDACTED]',
				dsn: '[REDACTED]',
				file: 'src/Service/Client.php',
				line: 42,
			},
			items: [{ private_key: '[REDACTED]', status: 'ok' }],
		})
	})

	it('redacts tokens, headers, DSN passwords, JSON pairs, and Tracy PHP dumps in text', () => {
		const input = [
			'Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.secret',
			'Cookie: PHPSESSID=abc123def456',
			'Connected to postgres://appuser:supersecret@db.internal:5432/tracker',
			'{"apiKey":"gemini-secret-key","status":"ok"}',
			"   'apiKey' => 'harvest-key-999'",
			"   apiKey: 'direct-api-key-555'",
			'   harvestAccessToken: \'tok_live_12345\'',
			'$harvestAccessToken = 50,',
			'GET /webhook?token=abc123&mode=fast',
		].join('\n')

		const output = redactSensitiveText(input)

		expect(output).toContain('Authorization: Bearer [REDACTED]')
		expect(output).toContain('Cookie: [REDACTED]')
		expect(output).toContain('postgres://appuser:[REDACTED]@db.internal:5432/tracker')
		expect(output).toContain('"apiKey":"[REDACTED]"')
		expect(output).toContain('"status":"ok"')
		expect(output).toContain("'apiKey' => '[REDACTED]'")
		expect(output).toContain("apiKey: '[REDACTED]'")
		expect(output).toContain("harvestAccessToken: '[REDACTED]'")
		expect(output).toContain('$harvestAccessToken = [REDACTED],')
		expect(output).toContain('GET /webhook?token=[REDACTED]&mode=fast')
		expect(output).not.toContain('secret')
		expect(output).not.toContain('abc123')
		expect(output).not.toContain('harvest-key-999')
		expect(output).not.toContain('direct-api-key-555')
		expect(output).not.toContain('tok_live_12345')
	})

	it('preserves class names, exception messages, and stack trace file locations', () => {
		const input = [
			'# TypeError: App\\Security\\TokenService::__construct(): Argument #3 ($harvestAccessToken) must be of type string',
			'in /Users/filip/Sites/my-portfolio-tracker/src/Security/TokenService.php:28',
			'   tokens: array (2)',
		].join('\n')

		const output = sanitizeAgentText(input)

		expect(output).toContain('App\\Security\\TokenService::__construct()')
		expect(output).toContain('Argument #3 ($harvestAccessToken) must be of type string')
		expect(output).toContain('in src/Security/TokenService.php:28')
		expect(output).toContain('tokens: array (2)')
	})
})
