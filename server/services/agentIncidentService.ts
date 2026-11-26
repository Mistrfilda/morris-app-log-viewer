import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { lstat, readdir } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { createInterface } from 'node:readline'

import type {
	AgentIncident,
	AgentIncidentLocation,
	AgentIncidentLogRef,
	AgentIncidentSource,
	AgentIncidentsResponse,
	AgentIncidentTracyRef,
	FileKind,
	LogCorrelation,
	LogEntry,
} from '../../types/api'
import { getLogViewerConfig, type LogViewerConfig } from '../config'
import { resolveSafeFilePath } from '../utils/pathSafety'
import { normalizeAppPaths, redactSensitiveText, sanitizeAgentText } from './agentSanitizer'
import { parseLogLine } from './logParser'
import { extractTracyMarkdownHeader, extractTracyTitle, findTracyMarkdownFile } from './tracyService'

export type AgentIncidentSourceFilter = 'all' | AgentIncidentSource

export interface AgentIncidentsQueryOptions {
	days?: number
	maxFiles?: number
	limit?: number
	level?: string
	source?: AgentIncidentSourceFilter
	q?: string
	now?: Date
}

interface RawIncidentOccurrence {
	source: AgentIncidentSource
	level: string
	timestamp?: string
	title: string
	exceptionClass?: string
	message: string
	location?: AgentIncidentLocation
	environmentSource?: string
	correlations: LogCorrelation[]
	logRef?: {
		file: string
		lineNumber: number
		timestamp?: string
		level?: string
	}
	tracyFiles: string[]
}

interface CachedAgentFileIncidents {
	signature: string
	occurrences: RawIncidentOccurrence[]
}

interface ScannedFileCandidate {
	name: string
	kind: FileKind
	filePath: string
	sizeBytes: number
	mtimeMs: number
	modifiedAt: string
}

interface TracyCompanionInfo {
	hasMarkdown: boolean
	markdownSizeBytes?: number
}

interface MutableIncidentGroup {
	fingerprint: string
	title: string
	level: string
	count: number
	firstSeenAt?: string
	lastSeenAt?: string
	lastSeenTimeMs: number
	sources: Set<AgentIncidentSource>
	location?: AgentIncidentLocation
	sampleMessage: string
	environmentSource?: string
	correlations: Map<string, LogCorrelation>
	logRefs: AgentIncidentLogRef[]
	tracyFileNames: Set<string>
}

const incidentFileCache = new Map<string, CachedAgentFileIncidents>()
const scanConcurrency = 4
const maxRefsPerIncident = 10
const maxCorrelationsPerIncident = 10

const LEVEL_PRIORITY: Record<string, number> = {
	ERROR: 1,
	CRITICAL: 2,
	ALERT: 3,
	EMERGENCY: 4,
}

export async function getAgentIncidents(
	options: AgentIncidentsQueryOptions = {},
	config: LogViewerConfig = getLogViewerConfig(),
): Promise<AgentIncidentsResponse> {
	const days = clampInteger(options.days, 7, 1, 90)
	const maxFiles = clampInteger(options.maxFiles, 20, 1, 100)
	const limit = clampInteger(options.limit, 20, 1, 100)
	const sourceFilter: AgentIncidentSourceFilter = options.source ?? 'all'
	const levelFilter = options.level?.trim().toUpperCase() || undefined
	const queryFilter = options.q?.trim().toLowerCase() || undefined
	const now = options.now ?? new Date()
	const cutoffMs = now.getTime() - days * 24 * 60 * 60 * 1000

	const directoryEntries = await readdir(config.logDirectory, { withFileTypes: true })
	const fileNames = directoryEntries.filter((entry) => entry.isFile()).map((entry) => entry.name)
	pruneIncidentCache(config, fileNames)

	const tracyCompanionMap = buildTracyCompanionMap(fileNames, config)
	const matchingFiles = fileNames
		.map((name) => ({ name, kind: getFileKind(name, config) }))
		.filter((item): item is { name: string, kind: FileKind } => item.kind !== undefined)

	const candidates = (await mapWithConcurrency(
		matchingFiles,
		scanConcurrency,
		async ({ name, kind }): Promise<ScannedFileCandidate | undefined> => {
			if (!matchesSourceFilter(kind, sourceFilter)) {
				return undefined
			}

			try {
				const filePath = resolveSafeFilePath(config.logDirectory, name, ['.log', '.html'])
				const fileStat = await lstat(filePath)

				if (!fileStat.isFile()) {
					return undefined
				}

				return {
					name,
					kind,
					filePath,
					sizeBytes: fileStat.size,
					mtimeMs: fileStat.mtimeMs,
					modifiedAt: fileStat.mtime.toISOString(),
				}
			} catch (error) {
				if (isMissingFileError(error)) {
					return undefined
				}

				throw error
			}
		},
	))
		.filter((candidate): candidate is ScannedFileCandidate => candidate !== undefined)
		.filter((candidate) => candidate.mtimeMs >= cutoffMs)
		.sort((left, right) => {
			if (left.mtimeMs !== right.mtimeMs) {
				return right.mtimeMs - left.mtimeMs
			}

			return right.name.localeCompare(left.name)
		})
		.slice(0, maxFiles)

	const scannedLogFiles = candidates.filter((candidate) => candidate.kind === 'log').length
	const scannedTracyFiles = candidates.filter((candidate) => candidate.kind === 'tracyHtml').length

	const extractedLists = await mapWithConcurrency(
		candidates,
		scanConcurrency,
		(candidate) => extractFileOccurrences(candidate, config),
	)

	// Populate exact markdown sizes for referenced Tracy files
	const tracySizeLookup = await resolveTracyCompanionSizes(tracyCompanionMap, config)
	const groups = new Map<string, MutableIncidentGroup>()

	for (const occurrenceList of extractedLists) {
		for (const raw of occurrenceList) {
			if (levelFilter && raw.level.toUpperCase() !== levelFilter) {
				continue
			}

			const sanitized = sanitizeOccurrence(raw, config.appPathPrefixes)
			const fingerprint = computeFingerprint(sanitized)
			const timestampMs = parseTimestampMs(sanitized.timestamp)
			const existing = groups.get(fingerprint)

			if (!existing) {
				const group: MutableIncidentGroup = {
					fingerprint,
					title: sanitized.title,
					level: sanitized.level,
					count: 1,
					firstSeenAt: sanitized.timestamp,
					lastSeenAt: sanitized.timestamp,
					lastSeenTimeMs: timestampMs,
					sources: new Set([sanitized.source]),
					location: sanitized.location,
					sampleMessage: sanitized.message,
					environmentSource: sanitized.environmentSource,
					correlations: new Map(),
					logRefs: [],
					tracyFileNames: new Set(sanitized.tracyFiles),
				}

				addCorrelations(group.correlations, sanitized.correlations)

				if (sanitized.logRef) {
					group.logRefs.push(toAgentLogRef(sanitized.logRef))
				}

				groups.set(fingerprint, group)
			} else {
				existing.count += 1
				existing.sources.add(sanitized.source)

				if (compareLevelPriority(sanitized.level, existing.level) > 0) {
					existing.level = sanitized.level
				}

				if (sanitized.timestamp) {
					if (!existing.firstSeenAt || compareTimestamps(sanitized.timestamp, existing.firstSeenAt) < 0) {
						existing.firstSeenAt = sanitized.timestamp
					}

					if (!existing.lastSeenAt || compareTimestamps(sanitized.timestamp, existing.lastSeenAt) > 0) {
						existing.lastSeenAt = sanitized.timestamp
						existing.lastSeenTimeMs = timestampMs
						existing.sampleMessage = sanitized.message

						if (sanitized.title) {
							existing.title = sanitized.title
						}

						if (sanitized.environmentSource) {
							existing.environmentSource = sanitized.environmentSource
						}
					}
				}

				if (!existing.location && sanitized.location) {
					existing.location = sanitized.location
				}

				if (!existing.environmentSource && sanitized.environmentSource) {
					existing.environmentSource = sanitized.environmentSource
				}

				addCorrelations(existing.correlations, sanitized.correlations)

				if (sanitized.logRef) {
					existing.logRefs.push(toAgentLogRef(sanitized.logRef))
				}

				for (const tracyFile of sanitized.tracyFiles) {
					existing.tracyFileNames.add(tracyFile)
				}
			}
		}
	}

	const allIncidents = [...groups.values()]
		.map((group) => finalizeIncidentGroup(group, tracySizeLookup))
		.filter((incident) => matchesQueryFilter(incident, queryFilter))
		.sort((left, right) => {
			const timeDiff = parseTimestampMs(right.lastSeenAt) - parseTimestampMs(left.lastSeenAt)

			if (timeDiff !== 0) {
				return timeDiff
			}

			if (right.count !== left.count) {
				return right.count - left.count
			}

			return left.title.localeCompare(right.title)
		})

	const totalOccurrences = allIncidents.reduce((sum, incident) => sum + incident.count, 0)

	return {
		generatedAt: now.toISOString(),
		window: {
			days,
			maxFiles,
			scannedLogFiles,
			scannedTracyFiles,
		},
		totalGroups: allIncidents.length,
		totalOccurrences,
		incidents: allIncidents.slice(0, limit),
	}
}

export function clearAgentIncidentCache() {
	incidentFileCache.clear()
}

export function getAgentIncidentCacheSize(rootDirectory?: string) {
	if (!rootDirectory) {
		return incidentFileCache.size
	}

	const prefix = `${resolve(rootDirectory)}${sep}`
	let count = 0

	for (const key of incidentFileCache.keys()) {
		if (key.startsWith(prefix)) {
			count += 1
		}
	}

	return count
}

async function extractFileOccurrences(
	candidate: ScannedFileCandidate,
	config: LogViewerConfig,
): Promise<RawIncidentOccurrence[]> {
	if (candidate.kind === 'log') {
		const signature = `log:${candidate.sizeBytes}:${candidate.mtimeMs}`
		const cached = incidentFileCache.get(candidate.filePath)

		if (cached?.signature === signature) {
			return cached.occurrences
		}

		const occurrences = await extractLogOccurrences(candidate)
		incidentFileCache.set(candidate.filePath, { signature, occurrences })

		return occurrences
	}

	const markdownFile = await findTracyMarkdownFile(config.logDirectory, candidate.name)
	let markdownSignature = 'none'

	if (markdownFile) {
		try {
			const markdownStat = await lstat(markdownFile.path)
			markdownSignature = `${markdownStat.size}:${markdownStat.mtimeMs}`
		} catch {
			markdownSignature = 'missing'
		}
	}

	const signature = `tracyHtml:${candidate.sizeBytes}:${candidate.mtimeMs}:${markdownSignature}`
	const cached = incidentFileCache.get(candidate.filePath)

	if (cached?.signature === signature) {
		return cached.occurrences
	}

	const occurrence = await extractTracyOccurrence(candidate, markdownFile?.path)
	const occurrences = occurrence ? [occurrence] : []
	incidentFileCache.set(candidate.filePath, { signature, occurrences })

	return occurrences
}

async function extractLogOccurrences(candidate: ScannedFileCandidate): Promise<RawIncidentOccurrence[]> {
	const occurrences: RawIncidentOccurrence[] = []
	let lineNumber = 0

	const lineReader = createInterface({
		input: createReadStream(candidate.filePath, { encoding: 'utf8' }),
		crlfDelay: Infinity,
	})

	for await (const line of lineReader) {
		lineNumber += 1

		if (line.trim() === '') {
			continue
		}

		const entry = parseLogLine(line, lineNumber)

		if (!isErrorLevel(entry.level)) {
			continue
		}

		const level = entry.level ?? 'ERROR'
		const location = extractLogLocation(entry)
		const exceptionClass = extractExceptionClass(entry.message, entry.context)
		const title = buildLogTitle(entry.message, exceptionClass)

		occurrences.push({
			source: 'log',
			level,
			timestamp: entry.timestamp ?? candidate.modifiedAt,
			title,
			exceptionClass,
			message: entry.message,
			location,
			correlations: entry.correlations,
			logRef: {
				file: candidate.name,
				lineNumber: entry.lineNumber,
				timestamp: entry.timestamp,
				level,
			},
			tracyFiles: entry.tracyLinks.map((link) => link.file),
		})
	}

	return occurrences
}

async function extractTracyOccurrence(
	candidate: ScannedFileCandidate,
	markdownPath?: string,
): Promise<RawIncidentOccurrence | undefined> {
	const header = markdownPath ? await extractTracyMarkdownHeader(markdownPath) : undefined
	const fallbackTitle = !header?.headline ? await extractTracyTitle(candidate.filePath) : undefined
	const title = header?.headline || fallbackTitle || candidate.name
	const exceptionClass = header?.exceptionClass ?? extractExceptionClassFromTitle(title)
	const message = header?.message || title
	const timestamp = inferTracyTimestamp(candidate.name) ?? candidate.modifiedAt

	return {
		source: 'tracy',
		level: 'ERROR',
		timestamp,
		title,
		exceptionClass,
		message,
		location: header?.location,
		environmentSource: header?.environment?.source,
		correlations: [],
		tracyFiles: [candidate.name],
	}
}

function sanitizeOccurrence(raw: RawIncidentOccurrence, prefixes?: string[]): RawIncidentOccurrence {
	const location = raw.location
		? {
			file: normalizeAppPaths(raw.location.file, prefixes),
			...(raw.location.line !== undefined ? { line: raw.location.line } : {}),
		}
		: undefined

	return {
		...raw,
		title: truncateText(sanitizeAgentText(raw.title, prefixes), 240),
		message: truncateText(sanitizeAgentText(raw.message, prefixes), 500),
		location,
		environmentSource: raw.environmentSource ? sanitizeAgentText(raw.environmentSource, prefixes) : undefined,
		correlations: raw.correlations.map((correlation) => ({
			key: correlation.key,
			value: redactSensitiveText(correlation.value),
		})),
	}
}

function computeFingerprint(occurrence: RawIncidentOccurrence): string {
	let key: string

	if (occurrence.exceptionClass && occurrence.location?.file) {
		key = `exc|${occurrence.exceptionClass.toLowerCase()}|${occurrence.location.file.toLowerCase()}:${occurrence.location.line ?? ''}`
	} else if (occurrence.location?.file) {
		key = `loc|${occurrence.location.file.toLowerCase()}:${occurrence.location.line ?? ''}|${normalizeMessageForFingerprint(occurrence.message)}`
	} else if (occurrence.exceptionClass) {
		key = `cls|${occurrence.exceptionClass.toLowerCase()}|${normalizeMessageForFingerprint(occurrence.message)}`
	} else {
		key = `msg|${occurrence.level}|${normalizeMessageForFingerprint(occurrence.message)}`
	}

	return createHash('sha1').update(key).digest('hex').slice(0, 12)
}

function normalizeMessageForFingerprint(message: string): string {
	return message
		.toLowerCase()
		.replace(/\(?exception--[\w-]+\.html\)?/gi, '')
		.replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '#uuid#')
		.replace(/\d{4}-\d{2}-\d{2}[t ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:z|[+-]\d{2}:?\d{2})?/gi, '#ts#')
		.replace(/\b[0-9a-f]{10,}\b/gi, '#hex#')
		.replace(/\b\d+\b/g, '#')
		.replace(/\s+/g, ' ')
		.trim()
		.slice(0, 120)
}

function finalizeIncidentGroup(
	group: MutableIncidentGroup,
	tracyCompanionSizes: Map<string, TracyCompanionInfo>,
): AgentIncident {
	const logRefs = [...group.logRefs]
		.sort((left, right) => {
			const timeDiff = parseTimestampMs(right.timestamp) - parseTimestampMs(left.timestamp)

			return timeDiff !== 0 ? timeDiff : right.lineNumber - left.lineNumber
		})
		.slice(0, maxRefsPerIncident)

	const tracyRefs: AgentIncidentTracyRef[] = [...group.tracyFileNames]
		.sort((left, right) => right.localeCompare(left))
		.slice(0, maxRefsPerIncident)
		.map((file) => {
			const companion = tracyCompanionSizes.get(file)

			return {
				file,
				hasMarkdown: companion?.hasMarkdown ?? false,
				...(companion?.markdownSizeBytes !== undefined ? { markdownSizeBytes: companion.markdownSizeBytes } : {}),
				agentUrl: `/api/agent/tracy/${encodeURIComponent(file)}`,
			}
		})

	const sources: AgentIncidentSource[] = [...group.sources].sort()

	return {
		fingerprint: group.fingerprint,
		title: group.title,
		level: group.level,
		count: group.count,
		...(group.firstSeenAt ? { firstSeenAt: group.firstSeenAt } : {}),
		...(group.lastSeenAt ? { lastSeenAt: group.lastSeenAt } : {}),
		sources,
		...(group.location ? { location: group.location } : {}),
		sampleMessage: group.sampleMessage,
		...(group.environmentSource ? { environmentSource: group.environmentSource } : {}),
		correlations: [...group.correlations.values()].slice(0, maxCorrelationsPerIncident),
		logRefs,
		tracyRefs,
	}
}

function matchesQueryFilter(incident: AgentIncident, query: string | undefined): boolean {
	if (!query) {
		return true
	}

	const haystack = [
		incident.title,
		incident.sampleMessage,
		incident.level,
		incident.location?.file,
		incident.environmentSource,
		...incident.correlations.map((item) => `${item.key}:${item.value}`),
		...incident.logRefs.map((ref) => ref.file),
		...incident.tracyRefs.map((ref) => ref.file),
	]
		.filter((part): part is string => Boolean(part))
		.join(' ')
		.toLowerCase()

	return haystack.includes(query)
}

function buildTracyCompanionMap(fileNames: string[], config: LogViewerConfig): Map<string, string | undefined> {
	const mdSet = new Set(fileNames.filter((name) => name.toLowerCase().endsWith('.md')))
	const map = new Map<string, string | undefined>()

	for (const name of fileNames) {
		if (getFileKind(name, config) !== 'tracyHtml') {
			continue
		}

		const markdownName = `${name.slice(0, -'.html'.length)}.md`
		map.set(name, mdSet.has(markdownName) ? markdownName : undefined)
	}

	return map
}

async function resolveTracyCompanionSizes(
	companionMap: Map<string, string | undefined>,
	config: LogViewerConfig,
): Promise<Map<string, TracyCompanionInfo>> {
	const result = new Map<string, TracyCompanionInfo>()
	const entries = [...companionMap.entries()]

	await mapWithConcurrency(entries, scanConcurrency, async ([htmlName, mdName]) => {
		if (!mdName) {
			result.set(htmlName, { hasMarkdown: false })

			return
		}

		try {
			const mdPath = resolveSafeFilePath(config.logDirectory, mdName, ['.md'])
			const mdStat = await lstat(mdPath)

			result.set(htmlName, {
				hasMarkdown: mdStat.isFile(),
				markdownSizeBytes: mdStat.isFile() ? mdStat.size : undefined,
			})
		} catch {
			result.set(htmlName, { hasMarkdown: false })
		}
	})

	return result
}

function extractLogLocation(entry: LogEntry): AgentIncidentLocation | undefined {
	if (typeof entry.extra?.file === 'string' && entry.extra.file.trim()) {
		return {
			file: entry.extra.file.trim(),
			...(typeof entry.extra.line === 'number' ? { line: entry.extra.line } : {}),
		}
	}

	if (isPlainRecord(entry.context)) {
		const contextFile = typeof entry.context.file === 'string' ? entry.context.file.trim() : undefined
		const contextLine = typeof entry.context.line === 'number' ? entry.context.line : undefined

		if (contextFile) {
			return {
				file: contextFile,
				...(contextLine !== undefined ? { line: contextLine } : {}),
			}
		}
	}

	const messageLocation = entry.message.match(/\bin\s+(\/[^\s:]+):(\d+)\b/)

	if (messageLocation) {
		const line = Number.parseInt(messageLocation[2], 10)

		return {
			file: messageLocation[1],
			...(Number.isFinite(line) ? { line } : {}),
		}
	}

	return undefined
}

function extractExceptionClass(message: string, context?: unknown): string | undefined {
	if (isPlainRecord(context)) {
		for (const key of ['exception_class', 'exceptionClass', 'class']) {
			const value = context[key]

			if (typeof value === 'string' && /^[A-Za-z_\\][A-Za-z0-9_\\]*$/.test(value.trim())) {
				return value.trim()
			}
		}
	}

	return extractExceptionClassFromTitle(message)
}

function extractExceptionClassFromTitle(title: string): string | undefined {
	const match = title.match(/^([A-Za-z_\\][A-Za-z0-9_\\]*(?:Exception|Error|Throwable))(?::|\s|$)/)

	return match?.[1]
}

function buildLogTitle(message: string, exceptionClass?: string): string {
	const firstLine = message.split(/\r?\n/, 1)[0]?.trim() || 'Log error'

	if (exceptionClass && !firstLine.startsWith(exceptionClass)) {
		return `${exceptionClass}: ${firstLine}`
	}

	return firstLine
}

function inferTracyTimestamp(fileName: string): string | undefined {
	const match = fileName.match(/(\d{4}-\d{2}-\d{2})--(\d{2})-(\d{2})/)

	if (!match) {
		return undefined
	}

	return `${match[1]}T${match[2]}:${match[3]}:00.000Z`
}

function toAgentLogRef(ref: NonNullable<RawIncidentOccurrence['logRef']>): AgentIncidentLogRef {
	return {
		file: ref.file,
		lineNumber: ref.lineNumber,
		...(ref.timestamp ? { timestamp: ref.timestamp } : {}),
		...(ref.level ? { level: ref.level } : {}),
		agentUrl: `/api/agent/logs/${encodeURIComponent(ref.file)}`,
	}
}

function addCorrelations(target: Map<string, LogCorrelation>, items: LogCorrelation[]) {
	for (const item of items) {
		if (target.size >= maxCorrelationsPerIncident) {
			break
		}

		const identity = `${item.key}:${item.value}`

		if (!target.has(identity)) {
			target.set(identity, item)
		}
	}
}

function matchesSourceFilter(kind: FileKind, sourceFilter: AgentIncidentSourceFilter): boolean {
	if (sourceFilter === 'all') {
		return true
	}

	return sourceFilter === 'log' ? kind === 'log' : kind === 'tracyHtml'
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

function isErrorLevel(level: string | undefined) {
	return level === 'ERROR' || level === 'CRITICAL' || level === 'ALERT' || level === 'EMERGENCY'
}

function compareLevelPriority(left: string, right: string) {
	return (LEVEL_PRIORITY[left.toUpperCase()] ?? 0) - (LEVEL_PRIORITY[right.toUpperCase()] ?? 0)
}

function parseTimestampMs(timestamp: string | undefined): number {
	if (!timestamp) {
		return Number.NEGATIVE_INFINITY
	}

	const parsed = Date.parse(timestamp)

	return Number.isFinite(parsed) ? parsed : Number.NEGATIVE_INFINITY
}

function compareTimestamps(left: string, right: string): number {
	const leftMs = parseTimestampMs(left)
	const rightMs = parseTimestampMs(right)

	if (Number.isFinite(leftMs) && Number.isFinite(rightMs)) {
		return leftMs - rightMs
	}

	return left.localeCompare(right)
}

function pruneIncidentCache(config: LogViewerConfig, fileNames: string[]) {
	const rootPath = resolve(config.logDirectory)
	const rootPrefix = `${rootPath}${sep}`
	const activePaths = new Set(fileNames.map((fileName) => resolve(rootPath, fileName)))

	for (const filePath of incidentFileCache.keys()) {
		if (filePath.startsWith(rootPrefix) && !activePaths.has(filePath)) {
			incidentFileCache.delete(filePath)
		}
	}
}

function clampInteger(value: number | undefined, fallback: number, min: number, max: number) {
	if (value === undefined || !Number.isFinite(value)) {
		return fallback
	}

	return Math.min(max, Math.max(min, Math.trunc(value)))
}

function truncateText(text: string, maxLength: number) {
	if (text.length <= maxLength) {
		return text
	}

	return `${text.slice(0, maxLength - 1)}…`
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isMissingFileError(error: unknown): error is NodeJS.ErrnoException {
	return error instanceof Error && 'code' in error && error.code === 'ENOENT'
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
