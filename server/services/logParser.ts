import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'

import type { LogEntry } from '../../types/api'
import { buildLogContextDisplay } from './logContextDisplay'

export interface LogFilterOptions {
	q?: string
	level?: string
	from?: string
	to?: string
	limit: number
	offset: number
}

export interface ParsedLogResult {
	entries: LogEntry[]
	totalMatched: number
	availableLevels: string[]
}

const logLinePattern = /^\[(?<timestamp>[^\]]+)]\s+(?<channel>[^.\s]+)\.(?<level>[A-Z]+):\s*(?<body>.*)$/

export function parseLogLine(raw: string, lineNumber: number): LogEntry {
	const match = raw.match(logLinePattern)

	if (!match?.groups) {
		return {
			lineNumber,
			raw,
			message: raw,
			tracyLinks: extractTracyLinks(raw),
		}
	}

	const { timestamp, channel, level, body } = match.groups
	const { message, context, extra } = parseBody(body)
	const contextDisplay = buildLogContextDisplay(context, extra)

	return {
		lineNumber,
		raw,
		timestamp,
		channel,
		level,
		message,
		context,
		contextDisplay,
		extra: isRecord(extra) ? extra : undefined,
		tracyLinks: extractTracyLinks(raw),
	}
}

export async function parseLogFile(filePath: string, filters: LogFilterOptions): Promise<ParsedLogResult> {
	const matchedEntries: LogEntry[] = []
	const availableLevels = new Set<string>()
	let lineNumber = 0

	for await (const line of readLines(filePath)) {
		lineNumber += 1

		if (line.trim() === '') {
			continue
		}

		const entry = parseLogLine(line, lineNumber)

		if (entry.level) {
			availableLevels.add(entry.level)
		}

		if (!matchesFilters(entry, filters)) {
			continue
		}

		matchedEntries.push(entry)
	}

	const sortedEntries = [...matchedEntries].sort(compareLogEntriesNewestFirst)

	return {
		entries: sortedEntries.slice(filters.offset, filters.offset + filters.limit),
		totalMatched: matchedEntries.length,
		availableLevels: [...availableLevels].sort(),
	}
}

function compareLogEntriesNewestFirst(a: LogEntry, b: LogEntry) {
	const aTime = parseTimestampTime(a.timestamp)
	const bTime = parseTimestampTime(b.timestamp)

	if (aTime !== bTime) {
		return bTime - aTime
	}

	return b.lineNumber - a.lineNumber
}

function parseTimestampTime(timestamp: string | undefined) {
	if (!timestamp) {
		return Number.NEGATIVE_INFINITY
	}

	const time = Date.parse(timestamp)

	return Number.isFinite(time) ? time : Number.NEGATIVE_INFINITY
}

export async function countLogLevels(filePath: string) {
	const counts: Record<string, number> = {}
	let lineNumber = 0

	for await (const line of readLines(filePath)) {
		lineNumber += 1

		const entry = parseLogLine(line, lineNumber)

		if (entry.level) {
			counts[entry.level] = (counts[entry.level] ?? 0) + 1
		}
	}

	return counts
}

function parseBody(body: string) {
	const extraSegment = extractTrailingStructuredSegment(body)
	const contextSegment = extraSegment ? extractTrailingStructuredSegment(extraSegment.before) : undefined
	const message = (contextSegment?.before ?? extraSegment?.before ?? body).trim()

	return {
		message,
		context: contextSegment ? parseStructuredSegment(contextSegment.segment) : undefined,
		extra: extraSegment ? parseStructuredSegment(extraSegment.segment) : undefined,
	}
}

function extractTrailingStructuredSegment(value: string) {
	const trimmedEnd = trimEndIndex(value)

	if (trimmedEnd < 0) {
		return undefined
	}

	const close = value[trimmedEnd]
	const open = close === '}' ? '{' : close === ']' ? '[' : undefined

	if (!open) {
		return undefined
	}

	let depth = 0
	let inString = false
	let escaped = false

	for (let index = trimmedEnd; index >= 0; index -= 1) {
		const char = value[index]

		if (inString) {
			if (escaped) {
				escaped = false
			} else if (char === '\\') {
				escaped = true
			} else if (char === '"') {
				inString = false
			}

			continue
		}

		if (char === '"') {
			inString = true
			continue
		}

		if (char === close) {
			depth += 1
		} else if (char === open) {
			depth -= 1

			if (depth === 0) {
				return {
					before: value.slice(0, index).trimEnd(),
					segment: value.slice(index, trimmedEnd + 1),
				}
			}
		}
	}

	return undefined
}

function trimEndIndex(value: string) {
	for (let index = value.length - 1; index >= 0; index -= 1) {
		if (!/\s/.test(value[index])) {
			return index
		}
	}

	return -1
}

function parseStructuredSegment(segment: string) {
	try {
		return JSON.parse(segment)
	} catch {
		return segment
	}
}

function matchesFilters(entry: LogEntry, filters: LogFilterOptions) {
	if (filters.level && entry.level !== filters.level) {
		return false
	}

	if (filters.from && entry.timestamp && entry.timestamp < filters.from) {
		return false
	}

	if (filters.to && entry.timestamp && entry.timestamp > filters.to) {
		return false
	}

	if (filters.q) {
		const searchText = `${entry.raw} ${JSON.stringify(entry.context ?? '')} ${JSON.stringify(entry.extra ?? '')}`.toLowerCase()

		return searchText.includes(filters.q.toLowerCase())
	}

	return true
}

function extractTracyLinks(raw: string) {
	const matches = raw.match(/exception--[\w-]+\.html|[\w.-]+\.html/g) ?? []
	const files = [...new Set(matches.map((file) => file.split('/').at(-1)).filter((file): file is string => Boolean(file)))]

	return files.map((file) => ({ file, source: 'explicit' as const }))
}

function isRecord(value: unknown): value is LogEntry['extra'] {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readLines(filePath: string) {
	return createInterface({
		input: createReadStream(filePath, { encoding: 'utf8' }),
		crlfDelay: Infinity,
	})
}