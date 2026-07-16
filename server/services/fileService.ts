import { lstat, readdir } from 'node:fs/promises'
import { resolve, sep } from 'node:path'

import type { FileKind, FileSummary } from '../../types/api'
import { getLogViewerConfig, type LogViewerConfig } from '../config'
import { resolveSafeFilePath } from '../utils/pathSafety'
import { summarizeLogFile } from './logParser'
import { extractTracyTitle } from './tracyService'

export type FileKindFilter = FileKind | 'all'

interface CachedFileSummary {
	signature: string
	summary: FileSummary
}

const summaryCache = new Map<string, CachedFileSummary>()
const summaryConcurrency = 4

export async function listFiles(kind: FileKindFilter = 'all', config: LogViewerConfig = getLogViewerConfig()) {
	const directoryEntries = await readdir(config.logDirectory, { withFileTypes: true })
	pruneSummaryCache(config, directoryEntries.filter((entry) => entry.isFile()).map((entry) => entry.name))

	const fileNames = directoryEntries
		.filter((entry) => entry.isFile())
		.filter((entry) => matchesConfiguredFile(entry.name, kind, config))
		.map((entry) => entry.name)
	const summaries = await mapWithConcurrency(
		fileNames,
		summaryConcurrency,
		(fileName) => buildFileSummary(fileName, config),
	)

	const sortedSummaries = summaries
		.filter((summary): summary is FileSummary => summary !== undefined)
		.sort((first, second) => second.modifiedAt.localeCompare(first.modifiedAt))

	return kind === 'all' ? markAvailableTracyLinks(sortedSummaries) : sortedSummaries
}

export async function getFileSummary(fileName: string, kind: FileKind, config: LogViewerConfig = getLogViewerConfig()) {
	if (getFileKind(fileName, config) !== kind) {
		return undefined
	}

	try {
		return await buildFileSummary(fileName, config)
	} catch (error) {
		if (isMissingFileError(error)) {
			return undefined
		}

		throw error
	}
}

async function buildFileSummary(fileName: string, config: LogViewerConfig): Promise<FileSummary | undefined> {
	const kind = getFileKind(fileName, config)

	if (!kind) {
		return undefined
	}

	const filePath = resolveSafeFilePath(config.logDirectory, fileName, ['.log', '.html'])
	const fileStat = await lstat(filePath)

	if (!fileStat.isFile()) {
		return undefined
	}

	const signature = `${kind}:${fileStat.size}:${fileStat.mtimeMs}`
	const cached = summaryCache.get(filePath)

	if (cached?.signature === signature) {
		return cached.summary
	}

	const summary: FileSummary = {
		name: fileName,
		kind,
		sizeBytes: fileStat.size,
		modifiedAt: fileStat.mtime.toISOString(),
		inferredDate: inferDate(fileName),
	}

	if (kind === 'tracyHtml') {
		summary.tracyTitle = await extractTracyTitle(filePath)
	}

	if (kind === 'log') {
		const logSummary = await summarizeLogFile(filePath)

		summary.entryCount = logSummary.entryCount
		summary.levelCounts = logSummary.levelCounts
		summary.latestEntryAt = logSummary.latestEntryAt
		summary.latestError = logSummary.latestError
	}

	summaryCache.set(filePath, { signature, summary })

	return summary
}

function matchesConfiguredFile(fileName: string, kind: FileKindFilter, config: LogViewerConfig) {
	const fileKind = getFileKind(fileName, config)

	return fileKind !== undefined && (kind === 'all' || fileKind === kind)
}

function getFileKind(fileName: string, config: LogViewerConfig): FileKind | undefined {
	if (matchesSimplePattern(fileName, config.logFilePattern)) {
		return 'log'
	}

	if (matchesSimplePattern(fileName, config.tracyFilePattern)) {
		return 'tracyHtml'
	}

	return undefined
}

function matchesSimplePattern(fileName: string, pattern: string) {
	if (pattern.startsWith('*.')) {
		return fileName.endsWith(pattern.slice(1))
	}

	return fileName === pattern
}

function inferDate(fileName: string) {
	const match = fileName.match(/(\d{4}-\d{2}-\d{2})/)

	return match?.[1]
}

function markAvailableTracyLinks(summaries: FileSummary[]) {
	const tracyFiles = new Set(summaries.filter((summary) => summary.kind === 'tracyHtml').map((summary) => summary.name))

	return summaries.map((summary) => {
		if (!summary.latestError) {
			return summary
		}

		return {
			...summary,
			latestError: {
				...summary.latestError,
				tracyLinks: summary.latestError.tracyLinks.map((link) => ({
					...link,
					available: tracyFiles.has(link.file),
				})),
			},
		}
	})
}

function pruneSummaryCache(config: LogViewerConfig, fileNames: string[]) {
	const rootPath = resolve(config.logDirectory)
	const rootPrefix = `${rootPath}${sep}`
	const activePaths = new Set(fileNames.map((fileName) => resolve(rootPath, fileName)))

	for (const filePath of summaryCache.keys()) {
		if (filePath.startsWith(rootPrefix) && !activePaths.has(filePath)) {
			summaryCache.delete(filePath)
		}
	}
}

async function mapWithConcurrency<T, R>(items: T[], concurrency: number, mapper: (item: T) => Promise<R>) {
	const results = new Array<R>(items.length)
	let nextIndex = 0

	async function worker() {
		while (nextIndex < items.length) {
			const index = nextIndex
			nextIndex += 1
			results[index] = await mapper(items[index])
		}
	}

	await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()))

	return results
}

function isMissingFileError(error: unknown): error is NodeJS.ErrnoException {
	return error instanceof Error && 'code' in error && error.code === 'ENOENT'
}
