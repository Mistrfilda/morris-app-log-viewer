import { readdir, stat } from 'node:fs/promises'

import type { FileKind, FileSummary } from '../../types/api'
import { getLogViewerConfig, type LogViewerConfig } from '../config'
import { resolveSafeFilePath } from '../utils/pathSafety'
import { countLogLevels } from './logParser'
import { extractTracyTitle } from './tracyService'

export type FileKindFilter = FileKind | 'all'

export async function listFiles(kind: FileKindFilter = 'all', config: LogViewerConfig = getLogViewerConfig()) {
	const directoryEntries = await readdir(config.logDirectory, { withFileTypes: true })
	const summaries = await Promise.all(
		directoryEntries
			.filter((entry) => entry.isFile())
			.filter((entry) => matchesConfiguredFile(entry.name, kind, config))
			.map((entry) => buildFileSummary(entry.name, config)),
	)

	return summaries
		.filter((summary): summary is FileSummary => summary !== undefined)
		.sort((first, second) => second.modifiedAt.localeCompare(first.modifiedAt))
}

async function buildFileSummary(fileName: string, config: LogViewerConfig): Promise<FileSummary | undefined> {
	const kind = getFileKind(fileName, config)

	if (!kind) {
		return undefined
	}

	const filePath = resolveSafeFilePath(config.logDirectory, fileName, ['.log', '.html'])
	const fileStat = await stat(filePath)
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
		summary.levelCounts = await countLogLevels(filePath)
	}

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