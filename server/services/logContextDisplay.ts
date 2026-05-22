import type { LogContextDisplay, LogContextField, LogContextFieldKind } from '../../types/api'

const longTextLength = 160
const previewLength = 240
const summaryKeys = new Set(['fileName', 'jsonError', 'error', 'exception'])
const validKinds = new Set<LogContextFieldKind>(['text', 'number', 'boolean', 'json', 'code', 'error', 'file', 'unknown'])

interface FieldHint {
	label?: string
	kind?: LogContextFieldKind
	language?: string
	collapsed?: boolean
}

interface ContextHints {
	summary?: string[]
	fields: Record<string, FieldHint>
}

export function buildLogContextDisplay(context: unknown, extra?: unknown): LogContextDisplay | undefined {
	if (isEmptyContext(context)) {
		return undefined
	}

	const hints = readContextHints(extra)
	const fields = buildFields(context, hints.fields)

	if (fields.length === 0) {
		return undefined
	}

	const summary = selectSummaryFields(fields, hints.summary)
	const summaryFieldKeys = new Set(summary.map((field) => field.key))

	return {
		summary,
		details: fields.filter((field) => !summaryFieldKeys.has(field.key)),
		raw: context,
	}
}

function buildFields(context: unknown, hints: Record<string, FieldHint>) {
	if (isRecord(context)) {
		return Object.entries(context).map(([key, value]) => buildField(key, value, hints[key]))
	}

	return [buildField('context', context, hints.context)]
}

function buildField(key: string, value: unknown, hint?: FieldHint): LogContextField {
	const normalizedValue = normalizeValue(value, hint)
	const field: LogContextField = {
		key,
		label: hint?.label ?? labelFromKey(key),
		kind: hint?.kind ?? detectKind(key, value, normalizedValue),
		value: normalizedValue.value,
		preview: normalizedValue.preview,
		language: hint?.language ?? normalizedValue.language,
		truncated: normalizedValue.truncated,
		collapsed: hint?.collapsed ?? normalizedValue.collapsed,
	}

	return removeUndefinedProperties(field)
}

function normalizeValue(value: unknown, hint?: FieldHint) {
	if (typeof value !== 'string') {
		return {
			value,
			preview: previewValue(value),
			language: isStructuredValue(value) ? 'json' : undefined,
			collapsed: isStructuredValue(value),
		}
	}

	const prettyJson = tryPrettyPrintJson(value)
	const displayValue = prettyJson ?? value
	const collapsed = hint?.collapsed ?? displayValue.length > longTextLength

	return {
		value: displayValue,
		preview: previewText(displayValue),
		language: prettyJson ? 'json' : undefined,
		truncated: displayValue.length > previewLength,
		collapsed,
	}
}

function tryPrettyPrintJson(value: string) {
	const trimmed = value.trim()

	if (!((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']')))) {
		return undefined
	}

	try {
		return JSON.stringify(JSON.parse(trimmed), null, 2)
	} catch {
		return undefined
	}
}

function detectKind(key: string, value: unknown, normalizedValue: { language?: string }) {
	if (key === 'fileName') {
		return 'file'
	}

	if (['jsonError', 'error', 'exception'].includes(key)) {
		return 'error'
	}

	if (normalizedValue.language === 'json' || isStructuredValue(value)) {
		return 'json'
	}

	if (['response', 'request', 'payload'].includes(key)) {
		return 'code'
	}

	if (typeof value === 'number') {
		return 'number'
	}

	if (typeof value === 'boolean') {
		return 'boolean'
	}

	if (typeof value === 'string') {
		return 'text'
	}

	return 'unknown'
}

function selectSummaryFields(fields: LogContextField[], hintedSummary?: string[]) {
	if (hintedSummary) {
		const hintedKeys = new Set(hintedSummary)

		return fields.filter((field) => hintedKeys.has(field.key))
	}

	return fields.filter((field) => summaryKeys.has(field.key) && !field.collapsed)
}

function readContextHints(extra: unknown): ContextHints {
	const morris = isRecord(extra) ? extra.morris : undefined
	const context = isRecord(morris) ? morris.context : undefined
	const summary = isRecord(context) && Array.isArray(context.summary)
		? context.summary.filter((key): key is string => typeof key === 'string')
		: undefined

	return {
		summary,
		fields: readFieldHints(context),
	}
}

function readFieldHints(context: unknown) {
	if (!isRecord(context) || !isRecord(context.fields)) {
		return {}
	}

	return Object.fromEntries(
		Object.entries(context.fields)
			.flatMap(([key, value]) => isRecord(value) ? [[key, readFieldHint(value)]] : []),
	)
}

function readFieldHint(value: Record<string, unknown>): FieldHint {
	return removeUndefinedProperties({
		label: typeof value.label === 'string' ? value.label : undefined,
		kind: typeof value.kind === 'string' && validKinds.has(value.kind as LogContextFieldKind) ? value.kind as LogContextFieldKind : undefined,
		language: typeof value.language === 'string' ? value.language : undefined,
		collapsed: typeof value.collapsed === 'boolean' ? value.collapsed : undefined,
	})
}

function labelFromKey(key: string) {
	return key
		.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
		.replace(/[_-]+/g, ' ')
		.replace(/^./, (char) => char.toUpperCase())
}

function previewValue(value: unknown) {
	if (isStructuredValue(value)) {
		return previewText(JSON.stringify(value, null, 2))
	}

	return value === undefined ? undefined : String(value)
}

function previewText(value: string) {
	return value.length > previewLength ? `${value.slice(0, previewLength)}…` : value
}

function isStructuredValue(value: unknown) {
	return typeof value === 'object' && value !== null
}

function isEmptyContext(value: unknown) {
	if (value === undefined) {
		return true
	}

	if (Array.isArray(value)) {
		return value.length === 0
	}

	if (isRecord(value)) {
		return Object.keys(value).length === 0
	}

	return false
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function removeUndefinedProperties<T extends object>(value: T) {
	return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)) as T
}