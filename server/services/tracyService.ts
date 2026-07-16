import { open } from 'node:fs/promises'

const titleReadLimit = 64 * 1024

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

function decodeHtmlEntities(value: string) {
	return value
		.replaceAll('&amp;', '&')
		.replaceAll('&lt;', '<')
		.replaceAll('&gt;', '>')
		.replaceAll('&quot;', '"')
		.replaceAll('&#039;', "'")
		.replaceAll('&apos;', "'")
}
