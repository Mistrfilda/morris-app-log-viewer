const DEFAULT_APP_PATH_PREFIXES = ['/var']
const KNOWN_APP_ROOT_DIRS = ['src', 'vendor', 'bin', 'temp', 'config', 'tests'] as const
const SENSITIVE_KEY_SOURCE = '(?:api[-_]?key|token|secret|password|passwd|pwd|cookie|authorization|credential|private[-_]?key|dsn)'
const SENSITIVE_KEY_REGEX = new RegExp(SENSITIVE_KEY_SOURCE, 'i')

const REDACTED = '[REDACTED]'
const MAX_REDACT_DEPTH = 12

const FALLBACK_UNIX_PATH_REGEX = new RegExp(
	`(?<![A-Za-z0-9_.:/\\\\])(?:\\/[A-Za-z0-9._-]+)+?\\/(${KNOWN_APP_ROOT_DIRS.join('|')})(?=\\/)`,
	'g',
)

const FALLBACK_JSON_ESCAPED_PATH_REGEX = new RegExp(
	`(?<![A-Za-z0-9_.:/])(?:\\\\\\/[A-Za-z0-9._-]+)+?\\\\\\/(${KNOWN_APP_ROOT_DIRS.join('|')})(?=\\\\\\/)`,
	'g',
)

const BEARER_OR_BASIC_TOKEN_REGEX = /\b(Bearer|Basic)\s+(?!\[REDACTED\])([A-Za-z0-9._~+/=-]{4,})/gi
const HTTP_SECRET_HEADER_REGEX = /(^|[\r\n])([ \t]*(?:Authorization|Cookie|Set-Cookie|X-Api-Key)[ \t]*:[ \t]*)([^\r\n]+)/gi
const URI_CREDENTIALS_REGEX = /([a-z][a-z0-9+.-]*:\/\/[^/\s:@"'`]+:)(?!\[REDACTED\])([^/\s@"'`]+)(@)/gi

const JSON_SENSITIVE_PAIR_REGEX = new RegExp(
	`(["'][^"'\\r\\n]*${SENSITIVE_KEY_SOURCE}[^"'\\r\\n]*["']\\s*:\\s*)(?:"(?:\\\\.|[^"\\\\])*"|'(?:\\\\.|[^'\\\\])*'|-?\\d+(?:\\.\\d+)?)`,
	'gi',
)

const PHP_ARRAY_SENSITIVE_PAIR_REGEX = new RegExp(
	`(["'][^"'\\r\\n]*${SENSITIVE_KEY_SOURCE}[^"'\\r\\n]*["']\\s*=>\\s*)(?:'(?:\\\\.|[^'\\\\])*'|"(?:\\\\.|[^"\\\\])*"|-?\\d+(?:\\.\\d+)?)`,
	'gi',
)

const PHP_VARIABLE_SENSITIVE_ASSIGN_REGEX = new RegExp(
	`(\\$[A-Za-z0-9_]*${SENSITIVE_KEY_SOURCE}[A-Za-z0-9_]*\\s*=\\s*)(?:'(?:\\\\.|[^'\\\\])*'|"(?:\\\\.|[^"\\\\])*"|-?\\d+(?:\\.\\d+)?)`,
	'gi',
)

const PROPERTY_SENSITIVE_VALUE_REGEX = new RegExp(
	`((?:^|[\\r\\n])(?:\\s|\\\\\\|)*[A-Za-z0-9_-]*${SENSITIVE_KEY_SOURCE}[A-Za-z0-9_-]*\\s*:\\s+)(?:'(?:\\\\.|[^'\\\\])*'|"(?:\\\\.|[^"\\\\])*"|-?\\d+(?:\\.\\d+)?)`,
	'gi',
)

const KEY_VALUE_SENSITIVE_PARAM_REGEX = new RegExp(
	`(\\b[A-Za-z0-9_.-]*${SENSITIVE_KEY_SOURCE}[A-Za-z0-9_.-]*=)(?!\\[REDACTED\\])([^\\s&"',;)]+)`,
	'gi',
)

export function normalizeAppPaths(text: string, prefixes?: string[]): string {
	if (!text) {
		return text
	}

	const normalizedPrefixes = preparePrefixes(prefixes)
	let result = text

	for (const prefix of normalizedPrefixes) {
		const plainPattern = new RegExp(`(?<![A-Za-z0-9_.:/\\\\])${escapeRegExp(prefix)}\\/(?=[A-Za-z0-9._-])`, 'g')
		result = result.replace(plainPattern, '')

		const escapedPrefix = prefix.replace(/\//g, '\\/')
		const jsonEscapedPattern = new RegExp(
			`(?<![A-Za-z0-9_.:/])${escapeRegExp(escapedPrefix)}\\\\\\/(?=[A-Za-z0-9._-])`,
			'g',
		)
		result = result.replace(jsonEscapedPattern, '')
	}

	result = result.replace(FALLBACK_UNIX_PATH_REGEX, '$1')
	result = result.replace(FALLBACK_JSON_ESCAPED_PATH_REGEX, '$1')

	// Normalize remaining JSON-escaped path separators after known app roots (e.g. src\/Cash\/Foo.php -> src/Cash/Foo.php)
	const escapedRootPathRegex = new RegExp(
		`(?<![A-Za-z0-9_./])((?:${KNOWN_APP_ROOT_DIRS.join('|')})(?:\\\\\\/[A-Za-z0-9._-]+)+)`,
		'g',
	)
	result = result.replace(escapedRootPathRegex, (match) => match.replace(/\\\//g, '/'))

	return result
}

export function redactSensitiveText(text: string): string {
	if (!text) {
		return text
	}

	let result = text
	result = result.replace(BEARER_OR_BASIC_TOKEN_REGEX, `$1 ${REDACTED}`)
	result = result.replace(HTTP_SECRET_HEADER_REGEX, (fullMatch, lineStart, headerPrefix, value) => {
		const trimmed = String(value).trim()

		if (
			trimmed === REDACTED
			|| /^Bearer\s+\[REDACTED\]$/i.test(trimmed)
			|| /^Basic\s+\[REDACTED\]$/i.test(trimmed)
		) {
			return fullMatch
		}

		return `${lineStart}${headerPrefix}${REDACTED}`
	})
	result = result.replace(URI_CREDENTIALS_REGEX, `$1${REDACTED}$3`)
	result = result.replace(JSON_SENSITIVE_PAIR_REGEX, `$1"${REDACTED}"`)
	result = result.replace(PHP_ARRAY_SENSITIVE_PAIR_REGEX, `$1'${REDACTED}'`)
	result = result.replace(PHP_VARIABLE_SENSITIVE_ASSIGN_REGEX, `$1${REDACTED}`)
	result = result.replace(PROPERTY_SENSITIVE_VALUE_REGEX, `$1'${REDACTED}'`)
	result = result.replace(KEY_VALUE_SENSITIVE_PARAM_REGEX, `$1${REDACTED}`)

	return result
}

export function redactSensitiveValue(value: unknown, prefixes?: string[], depth = 0): unknown {
	if (value === null || value === undefined) {
		return value
	}

	if (typeof value === 'string') {
		return sanitizeAgentText(value, prefixes)
	}

	if (typeof value !== 'object') {
		return value
	}

	if (depth >= MAX_REDACT_DEPTH) {
		return '[Truncated]'
	}

	if (Array.isArray(value)) {
		return value.map((item) => redactSensitiveValue(item, prefixes, depth + 1))
	}

	const sanitized: Record<string, unknown> = {}

	for (const [key, entryValue] of Object.entries(value as Record<string, unknown>)) {
		if (isSensitiveKey(key) && entryValue !== null && entryValue !== undefined) {
			sanitized[key] = REDACTED
		} else {
			sanitized[key] = redactSensitiveValue(entryValue, prefixes, depth + 1)
		}
	}

	return sanitized
}

export function sanitizeAgentText(text: string, prefixes?: string[]): string {
	return redactSensitiveText(normalizeAppPaths(text, prefixes))
}

export function isSensitiveKey(key: string): boolean {
	return SENSITIVE_KEY_REGEX.test(key)
}

function preparePrefixes(prefixes?: string[]): string[] {
	const raw = prefixes && prefixes.length > 0 ? prefixes : DEFAULT_APP_PATH_PREFIXES
	const unique = new Set<string>()

	for (const item of raw) {
		const cleaned = item.trim().replace(/\/+$/, '')

		if (cleaned.length > 1 && cleaned.startsWith('/')) {
			unique.add(cleaned)
		}
	}

	return [...unique].sort((left, right) => right.length - left.length)
}

function escapeRegExp(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
