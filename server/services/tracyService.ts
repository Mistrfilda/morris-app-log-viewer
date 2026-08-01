import { lstat, open } from 'node:fs/promises'

import { resolveSafeFilePath } from '../utils/pathSafety'

const titleReadLimit = 64 * 1024

export interface TracyMarkdownFile {
	name: string
	path: string
	sizeBytes: number
}

export async function extractTracyTitle(filePath: string) {
	const file = await open(filePath, 'r')
	const buffer = Buffer.alloc(titleReadLimit)
	let html = ''

	try {
		const { bytesRead } = await file.read(buffer, 0, titleReadLimit, 0)
		html = buffer.toString('utf8', 0, bytesRead)
	} finally {
		await file.close()
	}

	const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)

	if (!match) {
		return undefined
	}

	return decodeHtmlEntities(match[1].replace(/\s+/g, ' ').trim()) || undefined
}

export async function findTracyMarkdownFile(rootDirectory: string, tracyFileName: string): Promise<TracyMarkdownFile | undefined> {
	resolveSafeFilePath(rootDirectory, tracyFileName, ['.html'])

	const markdownFileName = `${tracyFileName.slice(0, -'.html'.length)}.md`
	const markdownPath = resolveSafeFilePath(rootDirectory, markdownFileName, ['.md'])

	try {
		const fileStat = await lstat(markdownPath)

		if (!fileStat.isFile()) {
			return undefined
		}

		return {
			name: markdownFileName,
			path: markdownPath,
			sizeBytes: fileStat.size,
		}
	} catch (error) {
		if (isMissingFileError(error)) {
			return undefined
		}

		throw error
	}
}

function decodeHtmlEntities(value: string) {
	return value
		.replaceAll('&amp;', '&')
		.replaceAll('&lt;', '<')
		.replaceAll('&gt;', '>')
		.replaceAll('&quot;', '"')
		.replaceAll('&#039;', "'")
		.replaceAll('&apos;', "'")
}

function isMissingFileError(error: unknown): error is NodeJS.ErrnoException {
	return error instanceof Error && 'code' in error && error.code === 'ENOENT'
}
