import { createError, getQuery, getRouterParam } from 'h3'

import type { LogEntriesResponse } from '../../../types/api'
import { getLogViewerConfig } from '../../config'
import { listFiles } from '../../services/fileService'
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

	try {
		const filePath = resolveSafeFilePath(config.logDirectory, fileName, ['.log'])
		const files = await listFiles('log', config)
		const file = files.find((summary) => summary.name === fileName)

		if (!file) {
			throw createError({ statusCode: 404, statusMessage: 'Log file not found' })
		}

		const relatedTracyFiles = file.inferredDate
			? (await listFiles('tracyHtml', config)).filter((summary) => summary.inferredDate === file.inferredDate)
			: []
		const result = await parseLogFile(filePath, {
			q: readQueryString(query.q),
			level: readQueryString(query.level),
			from: readQueryString(query.from),
			to: readQueryString(query.to),
			limit,
			offset,
		})

		return {
			file,
			entries: result.entries,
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

function clampPositiveInteger(value: unknown, fallback: number, max: number) {
	const parsed = typeof value === 'string' ? Number.parseInt(value, 10) : Number.NaN

	if (!Number.isFinite(parsed) || parsed < 0) {
		return fallback
	}

	return Math.min(parsed, max)
}