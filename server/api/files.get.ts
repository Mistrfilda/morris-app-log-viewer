import { createError, getQuery } from 'h3'

import { listFiles, type FileKindFilter } from '../services/fileService'

const allowedKinds = new Set<FileKindFilter>(['log', 'tracyHtml', 'all'])

export default defineEventHandler(async (event) => {
	const query = getQuery(event)
	const kind = typeof query.kind === 'string' ? query.kind : 'all'

	if (!allowedKinds.has(kind as FileKindFilter)) {
		throw createError({ statusCode: 400, statusMessage: 'Invalid file kind' })
	}

	return {
		files: await listFiles(kind as FileKindFilter),
	}
})