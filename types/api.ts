export type FileKind = 'log' | 'tracyHtml'

export interface FileSummary {
	name: string
	kind: FileKind
	sizeBytes: number
	modifiedAt: string
	inferredDate?: string
	entryCount?: number
	levelCounts?: Record<string, number>
	latestEntryAt?: string
	latestError?: LatestLogError
	tracyTitle?: string
}

export interface TracyMarkdownSummary {
	name: string
	sizeBytes: number
}

export interface TracyMetaResponse {
	file: FileSummary
	markdown?: TracyMarkdownSummary
}

export interface TracyLink {
	file: string
	source: 'explicit'
	available: boolean
}

export interface LatestLogError {
	lineNumber: number
	timestamp?: string
	message: string
	tracyLinks: TracyLink[]
}

export type CorrelationKey = 'requestId' | 'runId' | 'traceId' | 'jobRequestType'

export interface LogCorrelation {
	key: CorrelationKey
	value: string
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
	correlations: LogCorrelation[]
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
