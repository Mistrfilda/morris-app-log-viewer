import { lstat } from 'node:fs/promises'

import { createError, getQuery, getRouterParam } from 'h3'

import type { AgentIncidentLocation, AgentIncidentTracyRef, AgentLogDetailResponse } from '../../../../types/api'
import { getLogViewerConfig } from '../../../config'
import {
	decodeRouteFileName,
	formatLogDetailMarkdown,
	readOptionalQueryString,
	readOptionalTimestampQuery,
	readStrictIntQuery,
	resolveAgentResponseFormat,
	sendAgentResponse,
} from '../../../services/agentFormatter'
import {
	normalizeAppPaths,
	redactSensitiveText,
	redactSensitiveValue,
	sanitizeAgentText,
} from '../../../services/agentSanitizer'
import { parseLogFile } from '../../../services/logParser'
import { findTracyMarkdownFile } from '../../../services/tracyService'
import { resolveSafeFilePath, UnsafePathError } from '../../../utils/pathSafety'

export default defineEventHandler(async (event) => {
	const fileName = decodeRouteFileName(getRouterParam(event, 'file'), 'log')
	const query = getQuery(event) as Record<string, unknown>
	const format = resolveAgentResponseFormat(event, query)
	const config = getLogViewerConfig()

	const limit = readStrictIntQuery(query.limit, 'limit', {
		defaultValue: Math.min(50, config.maxLogEntries),
		min: 1,
		max: config.maxLogEntries,
	})
	const offset = readStrictIntQuery(query.offset, 'offset', {
		defaultValue: 0,
		min: 0,
		max: Number.MAX_SAFE_INTEGER,
	})
	const from = readOptionalTimestampQuery(query.from, 'from')
	const to = readOptionalTimestampQuery(query.to, 'to')

	if (from !== undefined && to !== undefined && from > to) {
		throw createError({ statusCode: 400, statusMessage: 'The from timestamp must not be after the to timestamp' })
	}

	const level = readOptionalQueryString(query.level, 'level')
	const q = readOptionalQueryString(query.q, 'q')

	try {
		const filePath = resolveSafeFilePath(config.logDirectory, fileName, ['.log'])
		const fileStat = await readExistingFileStat(filePath)

		if (!fileStat) {
			throw createError({ statusCode: 404, statusMessage: 'Log file not found' })
		}

		const result = await parseLogFile(filePath, {
			q,
			level,
			from,
			to,
			limit,
			offset,
		})

		const referencedTracyFiles = new Set<string>()

		for (const entry of result.entries) {
			for (const link of entry.tracyLinks) {
				referencedTracyFiles.add(link.file)
			}
		}

		const tracyInfoMap = await resolveTracyRefsInfo([...referencedTracyFiles], config.logDirectory)

		const response: AgentLogDetailResponse = {
			file: fileName,
			modifiedAt: fileStat.mtime.toISOString(),
			totalMatched: result.totalMatched,
			limit,
			offset,
			availableLevels: result.availableLevels,
			entries: result.entries.map((entry) => {
				const location = extractSanitizedLocation(entry.extra, config.appPathPrefixes)
				const tracyRefs: AgentIncidentTracyRef[] = entry.tracyLinks.map((link) => {
					const info = tracyInfoMap.get(link.file)

					return {
						file: link.file,
						hasMarkdown: info?.hasMarkdown ?? false,
						...(info?.markdownSizeBytes !== undefined ? { markdownSizeBytes: info.markdownSizeBytes } : {}),
						agentUrl: `/api/agent/tracy/${encodeURIComponent(link.file)}`,
					}
				})

				return {
					lineNumber: entry.lineNumber,
					...(entry.timestamp ? { timestamp: entry.timestamp } : {}),
					...(entry.channel ? { channel: entry.channel } : {}),
					...(entry.level ? { level: entry.level } : {}),
					message: sanitizeAgentText(entry.message, config.appPathPrefixes),
					...(location ? { location } : {}),
					correlations: entry.correlations.map((item) => ({
						key: item.key,
						value: redactSensitiveText(item.value),
					})),
					...(entry.context !== undefined
						? { context: redactSensitiveValue(entry.context, config.appPathPrefixes) }
						: {}),
					tracyRefs,
				}
			}),
		}

		return sendAgentResponse(event, format, response, formatLogDetailMarkdown)
	} catch (error) {
		if (error instanceof UnsafePathError) {
			throw createError({ statusCode: 400, statusMessage: error.message })
		}

		throw error
	}
})

function extractSanitizedLocation(
	extra: Record<string, unknown> | undefined,
	prefixes?: string[],
): AgentIncidentLocation | undefined {
	if (!extra || typeof extra.file !== 'string' || !extra.file.trim()) {
		return undefined
	}

	return {
		file: normalizeAppPaths(extra.file.trim(), prefixes),
		...(typeof extra.line === 'number' ? { line: extra.line } : {}),
	}
}

async function resolveTracyRefsInfo(fileNames: string[], rootDirectory: string) {
	const map = new Map<string, { hasMarkdown: boolean, markdownSizeBytes?: number }>()

	await Promise.all(
		fileNames.map(async (fileName) => {
			try {
				const markdown = await findTracyMarkdownFile(rootDirectory, fileName)
				map.set(fileName, {
					hasMarkdown: Boolean(markdown),
					markdownSizeBytes: markdown?.sizeBytes,
				})
			} catch {
				map.set(fileName, { hasMarkdown: false })
			}
		}),
	)

	return map
}

async function readExistingFileStat(filePath: string) {
	try {
		const fileStat = await lstat(filePath)

		return fileStat.isFile() ? fileStat : undefined
	} catch (error) {
		if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
			return undefined
		}

		throw error
	}
}
