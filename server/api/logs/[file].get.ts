import { createError, getQuery, getRouterParam } from 'h3'

import type { LogEntriesResponse } from '../../../types/api'
import { getLogViewerConfig } from '../../config'
import { getFileSummary, listFiles } from '../../services/fileService'
import { parseLogFile } from '../../services/logParser'
import { resolveSafeFilePath, UnsafePathError } from '../../utils/pathSafety'

export default defineEventHandler(async (event): Promise<LogEntriesResponse> => {
	const fileName = getRouterParam(event, 'file')

	if (!fileName) {
		throw createError({ statusCode: 400, statusMessage: 'Missing log file name' })
	}

	const config = getLogViewerConfig()
	const query = getQuery(event)
	const limit = clampPositiveInteger(query.limit, config.maxLogEntries, config.maxLogEntries)
	const offset = clampPositiveInteger(query.offset, 0, Number.MAX_SAFE_INTEGER)
	const from = readDateQuery(query.from, 'from')
	const to = readDateQuery(query.to, 'to')

	if (from !== undefined && to !== undefined && from > to) {
		throw createError({ statusCode: 400, statusMessage: 'The from timestamp must not be after the to timestamp' })
	}

	try {
		const filePath = resolveSafeFilePath(config.logDirectory, fileName, ['.log'])
		const file = await getFileSummary(fileName, 'log', config)

		if (!file) {
			throw createError({ statusCode: 404, statusMessage: 'Log file not found' })
		}

		const tracyFiles = await listFiles('tracyHtml', config)
		const availableTracyFiles = new Set(tracyFiles.map((summary) => summary.name))
		const relatedTracyFiles = file.inferredDate
			? tracyFiles.filter((summary) => summary.inferredDate === file.inferredDate)
			: []
		const result = await parseLogFile(filePath, {
			q: readQueryString(query.q),
			level: readQueryString(query.level),
			from,
			to,
			limit,
			offset,
		})

		return {
			file: markFileTracyAvailability(file, availableTracyFiles),
			entries: result.entries.map((entry) => ({
				...entry,
				tracyLinks: markTracyAvailability(entry.tracyLinks, availableTracyFiles),
			})),
			totalMatched: result.totalMatched,
			limit,
			offset,
			availableLevels: result.availableLevels,
			relatedTracyFiles,
		}
	} catch (error) {
		if (error instanceof UnsafePathError) {
			throw createError({ statusCode: 400, statusMessage: error.message })
		}

		throw error
	}
})

function readQueryString(value: unknown) {
	return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined
}

function readDateQuery(value: unknown, name: string) {
	const dateValue = readQueryString(value)

	if (!dateValue) {
		return undefined
	}

	const timestamp = Date.parse(dateValue)

	if (!Number.isFinite(timestamp)) {
		throw createError({ statusCode: 400, statusMessage: `Invalid ${name} timestamp` })
	}

	return timestamp
}

function clampPositiveInteger(value: unknown, fallback: number, max: number) {
	const parsed = typeof value === 'string' ? Number.parseInt(value, 10) : Number.NaN

	if (!Number.isFinite(parsed) || parsed < 0) {
		return fallback
	}

	return Math.min(parsed, max)
}

function markTracyAvailability(links: LogEntriesResponse['entries'][number]['tracyLinks'], availableFiles: Set<string>) {
	return links.map((link) => ({ ...link, available: availableFiles.has(link.file) }))
}

function markFileTracyAvailability(file: LogEntriesResponse['file'], availableFiles: Set<string>) {
	if (!file.latestError) {
		return file
	}

	return {
		...file,
		latestError: {
			...file.latestError,
			tracyLinks: markTracyAvailability(file.latestError.tracyLinks, availableFiles),
		},
	}
}
