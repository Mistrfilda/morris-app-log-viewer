import { readFile } from 'node:fs/promises'

export async function extractTracyTitle(filePath: string) {
	const html = await readFile(filePath, 'utf8')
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