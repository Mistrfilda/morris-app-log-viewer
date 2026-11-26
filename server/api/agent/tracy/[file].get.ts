import { lstat, readFile } from 'node:fs/promises'

import { createError, getQuery, getRouterParam } from 'h3'

import type { AgentTracyDetailResponse } from '../../../../types/api'
import { getLogViewerConfig } from '../../../config'
import {
	decodeRouteFileName,
	formatTracyDetailMarkdown,
	readOptionalBooleanQuery,
	readStrictIntQuery,
	resolveAgentResponseFormat,
	sendAgentResponse,
} from '../../../services/agentFormatter'
import { normalizeAppPaths, sanitizeAgentText } from '../../../services/agentSanitizer'
import {
	extractTracyMarkdownHeader,
	extractTracyTitle,
	findTracyMarkdownFile,
} from '../../../services/tracyService'
import { resolveSafeFilePath, UnsafePathError } from '../../../utils/pathSafety'

export default defineEventHandler(async (event) => {
	const rawFileName = decodeRouteFileName(getRouterParam(event, 'file'), 'Tracy')
	const query = getQuery(event) as Record<string, unknown>
	const format = resolveAgentResponseFormat(event, query)
	const full = readOptionalBooleanQuery(query.full, 'full')
	const maxLines = readStrictIntQuery(query.maxLines, 'maxLines', {
		defaultValue: 300,
		min: 10,
		max: 5000,
	})
	const config = getLogViewerConfig()

	try {
		resolveSafeFilePath(config.logDirectory, rawFileName, ['.html', '.md'])

		const tracyFileName = rawFileName.toLowerCase().endsWith('.md')
			? `${rawFileName.slice(0, -'.md'.length)}.html`
			: rawFileName
		const htmlPath = resolveSafeFilePath(config.logDirectory, tracyFileName, ['.html'])
		const htmlStat = await readExistingFileStat(htmlPath)

		if (!htmlStat) {
			throw createError({ statusCode: 404, statusMessage: 'Tracy file not found' })
		}

		const markdownFile = await findTracyMarkdownFile(config.logDirectory, tracyFileName)
		const fullUrl = `/api/agent/tracy/${encodeURIComponent(tracyFileName)}?full=1`

		if (!markdownFile) {
			const rawTitle = await extractTracyTitle(htmlPath)
			const detail: AgentTracyDetailResponse = {
				file: tracyFileName,
				modifiedAt: htmlStat.mtime.toISOString(),
				...(rawTitle ? { tracyTitle: sanitizeAgentText(rawTitle, config.appPathPrefixes) } : {}),
				hasMarkdown: false,
				truncated: false,
				fullUrl,
			}

			return sendAgentResponse(event, format, detail, formatTracyDetailMarkdown)
		}

		const [rawMarkdown, header] = await Promise.all([
			readFile(markdownFile.path, 'utf8'),
			extractTracyMarkdownHeader(markdownFile.path),
		])
		const sanitizedContent = sanitizeAgentText(rawMarkdown, config.appPathPrefixes)
		const allLines = sanitizedContent.split(/\r?\n/)
		const truncated = !full && allLines.length > maxLines
		const returnedLines = truncated ? maxLines : allLines.length
		const content = truncated ? allLines.slice(0, maxLines).join('\n') : sanitizedContent

		const sanitizedTitle = header.headline
			? sanitizeAgentText(header.headline, config.appPathPrefixes)
			: undefined
		const sanitizedLocation = header.location
			? {
				file: normalizeAppPaths(header.location.file, config.appPathPrefixes),
				...(header.location.line !== undefined ? { line: header.location.line } : {}),
			}
			: undefined
		const sanitizedEnvironment = header.environment
			? Object.fromEntries(
				Object.entries(header.environment).map(([key, value]) => [
					key,
					sanitizeAgentText(value, config.appPathPrefixes),
				]),
			)
			: undefined

		const detail: AgentTracyDetailResponse = {
			file: tracyFileName,
			modifiedAt: htmlStat.mtime.toISOString(),
			...(sanitizedTitle ? { tracyTitle: sanitizedTitle } : {}),
			hasMarkdown: true,
			markdownFile: markdownFile.name,
			...(sanitizedLocation ? { location: sanitizedLocation } : {}),
			...(sanitizedEnvironment ? { environment: sanitizedEnvironment } : {}),
			truncated,
			totalLines: allLines.length,
			returnedLines,
			content,
			fullUrl,
		}

		return sendAgentResponse(event, format, detail, formatTracyDetailMarkdown)
	} catch (error) {
		if (error instanceof UnsafePathError) {
			throw createError({ statusCode: 400, statusMessage: error.message })
		}

		throw error
	}
})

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
