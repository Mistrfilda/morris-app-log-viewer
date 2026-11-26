import { lstat, open } from 'node:fs/promises'

import { resolveSafeFilePath } from '../utils/pathSafety'

const titleReadLimit = 64 * 1024
const markdownHeadReadLimit = 16 * 1024
const markdownTailReadLimit = 4 * 1024

export interface TracyMarkdownFile {
	name: string
	path: string
	sizeBytes: number
}

export interface TracyMarkdownHeader {
	headline?: string
	exceptionClass?: string
	message?: string
	location?: {
		file: string
		line?: number
	}
	environment?: Record<string, string>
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

export async function extractTracyMarkdownHeader(filePath: string): Promise<TracyMarkdownHeader> {
	const file = await open(filePath, 'r')
	let head = ''
	let tail = ''

	try {
		const fileStat = await file.stat()
		const headLength = Math.min(fileStat.size, markdownHeadReadLimit)

		if (headLength > 0) {
			const headBuffer = Buffer.alloc(headLength)
			const { bytesRead } = await file.read(headBuffer, 0, headLength, 0)
			head = headBuffer.toString('utf8', 0, bytesRead)
		}

		if (fileStat.size > headLength) {
			const tailOffset = Math.max(0, fileStat.size - markdownTailReadLimit)
			const tailLength = fileStat.size - tailOffset
			const tailBuffer = Buffer.alloc(tailLength)
			const { bytesRead } = await file.read(tailBuffer, 0, tailLength, tailOffset)
			tail = tailBuffer.toString('utf8', 0, bytesRead)
		} else {
			tail = head
		}
	} finally {
		await file.close()
	}

	return parseTracyMarkdownHeader(head, tail)
}

function parseTracyMarkdownHeader(head: string, tail: string): TracyMarkdownHeader {
	const headerSection = head.split(/^##\s+Stack Trace\b/m)[0] ?? head
	const headlineMatch = headerSection.match(/^#\s+(.+)$/m)
	const headline = headlineMatch ? unescapeTracyMarkdown(headlineMatch[1].trim()) : undefined

	let exceptionClass: string | undefined
	let message: string | undefined

	if (headline) {
		const splitMatch = headline.match(/^([A-Za-z_\\][A-Za-z0-9_\\]*)(?::\s*(.*))?$/)

		if (splitMatch) {
			exceptionClass = splitMatch[1]
			message = splitMatch[2]?.trim() || headline
		} else {
			message = headline
		}
	}

	const location = extractMarkdownLocation(headerSection)
	const environment = extractMarkdownEnvironment(tail)

	return {
		...(headline ? { headline } : {}),
		...(exceptionClass ? { exceptionClass } : {}),
		...(message ? { message } : {}),
		...(location ? { location } : {}),
		...(environment ? { environment } : {}),
	}
}

function extractMarkdownLocation(section: string) {
	const withLine = section.match(/^in\s+(.+?):(\d+)\s*$/m)

	if (withLine) {
		const line = Number.parseInt(withLine[2], 10)

		return {
			file: unescapeTracyMarkdown(withLine[1].trim()),
			line: Number.isFinite(line) ? line : undefined,
		}
	}

	const withoutLine = section.match(/^in\s+(\/\S+)\s*$/m)

	if (withoutLine) {
		return {
			file: unescapeTracyMarkdown(withoutLine[1].trim()),
		}
	}

	return undefined
}

function extractMarkdownEnvironment(text: string): Record<string, string> | undefined {
	const headerMatch = /^##\s+Environment\s*$/m.exec(text)

	if (!headerMatch) {
		return undefined
	}

	const afterHeader = text.slice(headerMatch.index + headerMatch[0].length)
	const nextHeading = /^##\s+/m.exec(afterHeader)
	const sectionBody = nextHeading ? afterHeader.slice(0, nextHeading.index) : afterHeader
	const environment: Record<string, string> = {}

	for (const line of sectionBody.split(/\r?\n/)) {
		const rowMatch = line.match(/^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|$/)

		if (!rowMatch) {
			continue
		}

		const rawKey = rowMatch[1].trim()
		const rawValue = rowMatch[2].trim()

		if (!rawKey || rawKey.toLowerCase() === 'key' || /^-+$/.test(rawKey)) {
			continue
		}

		environment[rawKey.toLowerCase()] = unescapeTracyMarkdown(rawValue)
	}

	return Object.keys(environment).length > 0 ? environment : undefined
}

function unescapeTracyMarkdown(value: string) {
	return value.replace(/\\([\\_*<>[\]])/g, '$1')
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
