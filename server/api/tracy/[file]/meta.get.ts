import { createError, getRouterParam } from 'h3'

import type { TracyMetaResponse } from '../../../../types/api'
import { getLogViewerConfig } from '../../../config'
import { getFileSummary } from '../../../services/fileService'
import { findTracyMarkdownFile } from '../../../services/tracyService'
import { resolveSafeFilePath, UnsafePathError } from '../../../utils/pathSafety'

export default defineEventHandler(async (event): Promise<TracyMetaResponse> => {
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

		return {
			file,
			markdown: markdownFile
				? { name: markdownFile.name, sizeBytes: markdownFile.sizeBytes }
				: undefined,
		}
	} catch (error) {
		if (error instanceof UnsafePathError) {
			throw createError({ statusCode: 400, statusMessage: error.message })
		}

		throw error
	}
})
