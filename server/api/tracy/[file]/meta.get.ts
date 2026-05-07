import { createError, getRouterParam } from 'h3'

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
		resolveSafeFilePath(config.logDirectory, fileName, ['.html'])
		const files = await listFiles('tracyHtml', config)
		const file = files.find((summary) => summary.name === fileName)

		if (!file) {
			throw createError({ statusCode: 404, statusMessage: 'Tracy file not found' })
		}

		return { file }
	} catch (error) {
		if (error instanceof UnsafePathError) {
			throw createError({ statusCode: 400, statusMessage: error.message })
		}

		throw error
	}
})