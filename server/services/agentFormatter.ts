import { createError, getHeader, setHeader, type H3Event } from 'h3'

import type {
	AgentIncident,
	AgentIncidentsResponse,
	AgentLogDetailResponse,
	AgentResponseFormat,
	AgentTracyDetailResponse,
} from '../../types/api'

export function resolveAgentResponseFormat(
	event: H3Event,
	query: Record<string, unknown>,
): AgentResponseFormat {
	const rawFormat = query.format

	if (rawFormat !== undefined && rawFormat !== '') {
		if (typeof rawFormat !== 'string') {
			throw createError({ statusCode: 400, statusMessage: 'Invalid format parameter. Expected markdown or json.' })
		}

		const normalized = rawFormat.trim().toLowerCase()

		if (normalized === 'json' || normalized === 'markdown') {
			return normalized
		}

		throw createError({ statusCode: 400, statusMessage: 'Invalid format parameter. Expected markdown or json.' })
	}

	const accept = getHeader(event, 'accept')

	if (accept && accept.toLowerCase().includes('application/json') && !accept.toLowerCase().includes('text/markdown')) {
		return 'json'
	}

	return 'markdown'
}

export function applyAgentSecurityHeaders(event: H3Event, format: AgentResponseFormat) {
	setHeader(event, 'x-content-type-options', 'nosniff')
	setHeader(event, 'referrer-policy', 'no-referrer')

	if (format === 'markdown') {
		setHeader(event, 'content-type', 'text/markdown; charset=utf-8')
		setHeader(event, 'content-security-policy', "sandbox; default-src 'none'")
	} else {
		setHeader(event, 'content-type', 'application/json; charset=utf-8')
	}
}

export function sendAgentResponse<T>(
	event: H3Event,
	format: AgentResponseFormat,
	payload: T,
	renderMarkdown: (data: T) => string,
) {
	applyAgentSecurityHeaders(event, format)

	return format === 'json' ? payload : renderMarkdown(payload)
}

export function readOptionalQueryString(value: unknown, name: string): string | undefined {
	if (value === undefined || value === '') {
		return undefined
	}

	if (typeof value !== 'string') {
		throw createError({ statusCode: 400, statusMessage: `Invalid ${name} parameter` })
	}

	const trimmed = value.trim()

	return trimmed.length > 0 ? trimmed : undefined
}

export function readStrictIntQuery(
	value: unknown,
	name: string,
	options: { defaultValue: number, min: number, max: number },
): number {
	if (value === undefined || value === '') {
		return options.defaultValue
	}

	if (typeof value !== 'string' || !/^-?\d+$/.test(value.trim())) {
		throw createError({ statusCode: 400, statusMessage: `Invalid ${name} parameter` })
	}

	const parsed = Number.parseInt(value.trim(), 10)

	if (!Number.isFinite(parsed) || parsed < options.min) {
		throw createError({
			statusCode: 400,
			statusMessage: `Parameter ${name} must be an integer >= ${options.min}`,
		})
	}

	return Math.min(parsed, options.max)
}

export function readOptionalBooleanQuery(value: unknown, name: string): boolean {
	if (value === undefined || value === '') {
		return false
	}

	if (typeof value !== 'string') {
		throw createError({ statusCode: 400, statusMessage: `Invalid ${name} parameter` })
	}

	const normalized = value.trim().toLowerCase()

	if (normalized === '1' || normalized === 'true') {
		return true
	}

	if (normalized === '0' || normalized === 'false') {
		return false
	}

	throw createError({ statusCode: 400, statusMessage: `Invalid ${name} parameter` })
}

export function readOptionalTimestampQuery(value: unknown, name: string): number | undefined {
	const raw = readOptionalQueryString(value, name)

	if (!raw) {
		return undefined
	}

	const timestamp = Date.parse(raw)

	if (!Number.isFinite(timestamp)) {
		throw createError({ statusCode: 400, statusMessage: `Invalid ${name} timestamp` })
	}

	return timestamp
}

export function decodeRouteFileName(raw: string | undefined, label: string): string {
	if (!raw) {
		throw createError({ statusCode: 400, statusMessage: `Missing ${label} file name` })
	}

	try {
		return decodeURIComponent(raw)
	} catch {
		throw createError({ statusCode: 400, statusMessage: `Invalid ${label} file name encoding` })
	}
}

export function formatIncidentsMarkdown(data: AgentIncidentsResponse): string {
	const lines: string[] = [
		'# Morris Incidents Summary',
		'',
		`- Generated: ${data.generatedAt}`,
		`- Window: last ${data.window.days} days, max ${data.window.maxFiles} files (scanned ${data.window.scannedLogFiles} log files, ${data.window.scannedTracyFiles} Tracy snapshots)`,
		`- Totals: ${data.totalGroups} grouped incidents (${data.totalOccurrences} occurrences), showing ${data.incidents.length}`,
	]

	if (data.incidents.length === 0) {
		lines.push('', '_No matching incidents found in the selected window._')

		return `${lines.join('\n')}\n`
	}

	for (const incident of data.incidents) {
		lines.push('', ...formatIncidentSection(incident))
	}

	return `${lines.join('\n')}\n`
}

function formatIncidentSection(incident: AgentIncident): string[] {
	const lines: string[] = [
		`## [${incident.level}] ${incident.title} (x${incident.count})`,
		`- Fingerprint: \`${incident.fingerprint}\``,
		`- Sources: ${incident.sources.join(', ')}`,
	]

	if (incident.lastSeenAt) {
		const seenText = incident.firstSeenAt && incident.firstSeenAt !== incident.lastSeenAt
			? `${incident.lastSeenAt} (first seen: ${incident.firstSeenAt})`
			: incident.lastSeenAt
		lines.push(`- Last seen: ${seenText}`)
	}

	if (incident.location) {
		const loc = incident.location.line !== undefined
			? `${incident.location.file}:${incident.location.line}`
			: incident.location.file
		lines.push(`- Location: \`${loc}\``)
	}

	if (incident.environmentSource) {
		lines.push(`- Environment: ${incident.environmentSource}`)
	}

	if (incident.correlations.length > 0) {
		const formatted = incident.correlations.map((item) => `\`${item.key}=${item.value}\``).join(', ')
		lines.push(`- Correlations: ${formatted}`)
	}

	if (incident.sampleMessage && incident.sampleMessage !== incident.title) {
		lines.push(`- Message: ${incident.sampleMessage}`)
	}

	if (incident.tracyRefs.length > 0) {
		lines.push('- Tracy details:')

		for (const ref of incident.tracyRefs) {
			const mdLabel = ref.hasMarkdown
				? `markdown${ref.markdownSizeBytes !== undefined ? ` ${formatSizeKb(ref.markdownSizeBytes)}` : ''}`
				: 'html metadata only'
			lines.push(`  - \`GET ${ref.agentUrl}\` (${ref.file}, ${mdLabel})`)
		}
	}

	if (incident.logRefs.length > 0) {
		lines.push('- Log references:')

		for (const ref of incident.logRefs.slice(0, 5)) {
			const meta = [ref.level, ref.timestamp].filter(Boolean).join(' @ ')
			lines.push(`  - \`GET ${ref.agentUrl}\` (${ref.file}:${ref.lineNumber}${meta ? `, ${meta}` : ''})`)
		}
	}

	return lines
}

export function formatTracyDetailMarkdown(data: AgentTracyDetailResponse): string {
	const lines: string[] = [
		`# Tracy Snapshot: ${data.file}`,
		'',
		`- Modified: ${data.modifiedAt}`,
	]

	if (data.tracyTitle) {
		lines.push(`- Title: ${data.tracyTitle}`)
	}

	if (data.location) {
		const loc = data.location.line !== undefined
			? `${data.location.file}:${data.location.line}`
			: data.location.file
		lines.push(`- Location: \`${loc}\``)
	}

	lines.push(
		`- Markdown dump: ${data.hasMarkdown ? `available (\`${data.markdownFile ?? ''}\`)` : 'unavailable (HTML metadata fallback)'}`,
	)

	if (data.environment && Object.keys(data.environment).length > 0) {
		for (const [key, value] of Object.entries(data.environment)) {
			lines.push(`- Env (${key}): ${value}`)
		}
	}

	if (!data.hasMarkdown) {
		lines.push(
			'',
			'> Companion Markdown dump (`.md`) is not available for this Tracy snapshot. Only sanitized metadata extracted from HTML is shown.',
		)

		return `${lines.join('\n')}\n`
	}

	if (data.truncated) {
		lines.push(
			'',
			`> Truncated: showing ${data.returnedLines ?? 0} of ${data.totalLines ?? 0} lines. Fetch full sanitized dump via \`GET ${data.fullUrl}\`.`,
		)
	}

	lines.push('', '---', '', data.content ?? '')

	return `${lines.join('\n')}\n`
}

export function formatLogDetailMarkdown(data: AgentLogDetailResponse): string {
	const lines: string[] = [
		`# Log File: ${data.file}`,
		'',
		`- Modified: ${data.modifiedAt}`,
		`- Matched: ${data.totalMatched} entries (showing ${data.entries.length}, limit=${data.limit}, offset=${data.offset})`,
	]

	if (data.availableLevels.length > 0) {
		lines.push(`- Available levels: ${data.availableLevels.join(', ')}`)
	}

	if (data.entries.length === 0) {
		lines.push('', '_No log entries matched the selected filters._')

		return `${lines.join('\n')}\n`
	}

	for (const entry of data.entries) {
		const headerParts = [
			`Line ${entry.lineNumber}`,
			entry.level ?? 'UNKNOWN',
			entry.timestamp ?? 'no-timestamp',
		]

		if (entry.channel) {
			headerParts.push(entry.channel)
		}

		lines.push('', `## ${headerParts.join(' | ')}`)

		if (entry.location) {
			const loc = entry.location.line !== undefined
				? `${entry.location.file}:${entry.location.line}`
				: entry.location.file
			lines.push(`- Location: \`${loc}\``)
		}

		if (entry.correlations.length > 0) {
			const formatted = entry.correlations.map((item) => `\`${item.key}=${item.value}\``).join(', ')
			lines.push(`- Correlations: ${formatted}`)
		}

		if (entry.tracyRefs.length > 0) {
			const formatted = entry.tracyRefs
				.map((ref) => `\`GET ${ref.agentUrl}\` (${ref.hasMarkdown ? 'md' : 'html'})`)
				.join(', ')
			lines.push(`- Tracy: ${formatted}`)
		}

		lines.push('', entry.message)

		if (entry.context !== undefined) {
			const serialized = serializeContext(entry.context)

			if (serialized) {
				lines.push('', '```json', serialized, '```')
			}
		}
	}

	return `${lines.join('\n')}\n`
}

function serializeContext(context: unknown): string | undefined {
	if (Array.isArray(context) && context.length === 0) {
		return undefined
	}

	if (typeof context === 'object' && context !== null && Object.keys(context).length === 0) {
		return undefined
	}

	try {
		return JSON.stringify(context, null, 2)
	} catch {
		return String(context)
	}
}

function formatSizeKb(bytes: number): string {
	return `${Math.max(1, Math.round(bytes / 1024))} KB`
}
