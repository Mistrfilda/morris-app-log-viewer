export type FileKind = 'log' | 'tracyHtml'

export interface FileSummary {
	name: string
	kind: FileKind
	sizeBytes: number
	modifiedAt: string
	inferredDate?: string
	levelCounts?: Record<string, number>
	tracyTitle?: string
}

export interface TracyLink {
	file: string
	source: 'explicit'
}

export interface LogEntry {
	lineNumber: number
	raw: string
	timestamp?: string
	channel?: string
	level?: string
	message: string
	context?: unknown
	extra?: {
		memory_peak_usage?: string
		file?: string
		line?: number
		class?: string
		function?: string
		[key: string]: unknown
	}
	tracyLinks: TracyLink[]
}

export interface LogEntriesResponse {
	file: FileSummary
	entries: LogEntry[]
	totalMatched: number
	limit: number
	offset: number
	availableLevels: string[]
	relatedTracyFiles: FileSummary[]
}