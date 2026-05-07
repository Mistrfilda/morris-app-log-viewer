import { readFile } from 'node:fs/promises'

import { createError, getRouterParam, setHeader } from 'h3'

import { getLogViewerConfig } from '../../../config'
import { listFiles } from '../../../services/fileService'
import { resolveSafeFilePath, UnsafePathError } from '../../../utils/pathSafety'

export default defineEventHandler(async (event) => {
	const fileName = getRouterParam(event, 'file')

	if (!fileName) {
		throw createError({ statusCode: 400, statusMessage: 'Missing Tracy file name' })
	}

	const config = getLogViewerConfig()

	try {
		const filePath = resolveSafeFilePath(config.logDirectory, fileName, ['.html'])
		const files = await listFiles('tracyHtml', config)

		if (!files.some((summary) => summary.name === fileName)) {
			throw createError({ statusCode: 404, statusMessage: 'Tracy file not found' })
		}

		setHeader(event, 'content-type', 'text/html; charset=utf-8')
		setHeader(event, 'x-content-type-options', 'nosniff')

		return await readFile(filePath, 'utf8')
	} catch (error) {
		if (error instanceof UnsafePathError) {
			throw createError({ statusCode: 400, statusMessage: error.message })
		}

		throw error
	}
})