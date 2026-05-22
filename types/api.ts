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

export type LogContextFieldKind = 'text' | 'number' | 'boolean' | 'json' | 'code' | 'error' | 'file' | 'unknown'

export interface LogContextField {
	key: string
	label: string
	kind: LogContextFieldKind
	value: unknown
	preview?: string
	language?: string
	truncated?: boolean
	collapsed?: boolean
}

export interface LogContextDisplay {
	summary: LogContextField[]
	details: LogContextField[]
	raw: unknown
}

export interface LogEntry {
	lineNumber: number
	raw: string
	timestamp?: string
	channel?: string
	level?: string
	message: string
	context?: unknown
	contextDisplay?: LogContextDisplay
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