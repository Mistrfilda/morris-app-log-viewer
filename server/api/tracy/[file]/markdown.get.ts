import { readFile } from 'node:fs/promises'

import { createError, getQuery, getRouterParam, setHeader } from 'h3'

import { getLogViewerConfig } from '../../../config'
import { getFileSummary } from '../../../services/fileService'
import { findTracyMarkdownFile } from '../../../services/tracyService'
import { resolveSafeFilePath, UnsafePathError } from '../../../utils/pathSafety'

export default defineEventHandler(async (event) => {
	const fileName = getRouterParam(event, 'file')

	if (!fileName) {
		throw createError({ statusCode: 400, statusMessage: 'Missing Tracy file name' })
	}

	const config = getLogViewerConfig()

	try {
		resolveSafeFilePath(config.logDirectory, fileName, ['.html'])
		const file = await getFileSummary(fileName, 'tracyHtml', config)

		if (!file) {
			throw createError({ statusCode: 404, statusMessage: 'Tracy file not found' })
		}

		const markdownFile = await findTracyMarkdownFile(config.logDirectory, fileName)

		if (!markdownFile) {
			throw createError({ statusCode: 404, statusMessage: 'Tracy Markdown file not found' })
		}

		const disposition = getQuery(event).download === '1' ? 'attachment' : 'inline'

		setHeader(event, 'content-type', 'text/markdown; charset=utf-8')
		setHeader(event, 'content-disposition', `${disposition}; filename*=UTF-8''${encodeHeaderFileName(markdownFile.name)}`)
		setHeader(event, 'x-content-type-options', 'nosniff')
		setHeader(event, 'content-security-policy', "sandbox; default-src 'none'")
		setHeader(event, 'referrer-policy', 'no-referrer')

		return await readFile(markdownFile.path, 'utf8')
	} catch (error) {
		if (error instanceof UnsafePathError) {
			throw createError({ statusCode: 400, statusMessage: error.message })
		}

		throw error
	}
})

function encodeHeaderFileName(fileName: string) {
	return encodeURIComponent(fileName).replace(/[!'()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`)
}
