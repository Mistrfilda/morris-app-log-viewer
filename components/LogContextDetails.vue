<template>
	<section v-if="contextDisplay || context !== undefined || extra" class="mt-4 space-y-4">
		<div v-if="contextDisplay" class="rounded-2xl bg-sky-50/70 p-4 ring-1 ring-sky-100">
			<div class="flex items-center justify-between gap-3">
				<p class="text-sm font-semibold text-slate-950">Context</p>
				<span class="rounded-full bg-white px-2 py-1 text-xs font-medium text-sky-700 ring-1 ring-sky-100">{{ fieldCount }} fields</span>
			</div>

			<dl v-if="contextDisplay.summary.length > 0" class="mt-3 grid gap-3 text-xs text-slate-600 sm:grid-cols-2 lg:grid-cols-3">
				<div v-for="field in contextDisplay.summary" :key="field.key" class="rounded-2xl bg-white p-3 ring-1 ring-sky-100">
					<dt class="font-semibold text-slate-950">{{ field.label }}</dt>
					<dd class="mt-1 break-words" :class="valueClass(field)">{{ field.preview ?? formatValue(field.value) }}</dd>
				</div>
			</dl>

			<div v-if="contextDisplay.details.length > 0" class="mt-3 space-y-2">
				<details v-for="field in contextDisplay.details" :key="field.key" class="rounded-2xl bg-white p-3 ring-1 ring-sky-100" :open="!field.collapsed">
					<summary class="cursor-pointer text-sm font-semibold text-slate-950 hover:text-sky-700">
						<span>{{ field.label }}</span>
						<span class="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">{{ field.kind }}</span>
						<span v-if="field.collapsed && field.preview" class="ml-2 text-xs font-normal text-slate-500">{{ field.preview }}</span>
					</summary>
					<pre v-if="isBlockField(field)" class="mt-3 max-h-96 overflow-auto rounded-xl bg-slate-950 p-3 text-xs text-slate-100 shadow-inner">{{ formatValue(field.value) }}</pre>
					<p v-else class="mt-2 break-words text-sm text-slate-700">{{ formatValue(field.value) }}</p>
				</details>
			</div>
		</div>

		<details class="mt-4">
			<summary class="cursor-pointer text-sm font-semibold text-blue-600 hover:text-blue-500">Raw context and extra</summary>
			<pre class="mt-3 overflow-x-auto rounded-2xl bg-slate-950 p-4 text-xs text-slate-100 shadow-inner">{{ rawJson }}</pre>
		</details>
	</section>
</template>

<script setup lang="ts">
import type { LogContextDisplay, LogContextField, LogEntry } from '../types/api'

const props = defineProps<{
	context?: unknown
	contextDisplay?: LogContextDisplay
	extra?: LogEntry['extra']
}>()

const fieldCount = computed(() => (props.contextDisplay?.summary.length ?? 0) + (props.contextDisplay?.details.length ?? 0))
const rawJson = computed(() => JSON.stringify({ context: props.context, extra: props.extra }, null, 2))

function isBlockField(field: LogContextField) {
	return field.kind === 'json' || field.kind === 'code' || field.collapsed === true
}

function valueClass(field: LogContextField) {
	if (field.kind === 'file' || field.kind === 'code' || field.kind === 'json') {
		return 'font-mono text-slate-700'
	}

	if (field.kind === 'error') {
		return 'font-mono text-rose-700'
	}

	return 'text-slate-700'
}

function formatValue(value: unknown) {
	if (typeof value === 'string') {
		return value
	}

	return JSON.stringify(value, null, 2)
}
</script>