import { resolve } from 'node:path'

export interface LogViewerConfig {
	logDirectory: string
	logFilePattern: string
	tracyFilePattern: string
	maxLogEntries: number
}

export function getLogViewerConfig(): LogViewerConfig {
	return {
		logDirectory: resolve(process.cwd(), process.env.LOG_DIRECTORY || './files'),
		logFilePattern: process.env.LOG_FILE_PATTERN || '*.log',
		tracyFilePattern: process.env.TRACY_FILE_PATTERN || '*.html',
		maxLogEntries: readPositiveInteger(process.env.MAX_LOG_ENTRIES, 500),
	}
}

function readPositiveInteger(value: string | undefined, fallback: number) {
	if (!value) {
		return fallback
	}

	const parsed = Number.parseInt(value, 10)

	return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}