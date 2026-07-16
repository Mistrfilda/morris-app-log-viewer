<template>
	<section v-if="contextDisplay || context !== undefined || extra">
		<div v-if="contextDisplay">
			<div class="flex items-center justify-between gap-3">
				<h3 class="text-xs font-semibold uppercase tracking-wider text-slate-500">Context</h3>
				<span class="rounded-md bg-white/5 px-2 py-1 text-[11px] font-medium text-slate-500 ring-1 ring-white/10">{{ fieldCount }} fields</span>
			</div>

			<dl v-if="contextDisplay.summary.length" class="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
				<div v-for="field in contextDisplay.summary" :key="field.key" class="rounded-xl bg-white/[0.025] p-3 ring-1 ring-white/10">
					<dt class="text-xs font-medium text-slate-500">{{ field.label }}</dt>
					<dd class="mt-1 break-words text-xs leading-5" :class="valueClass(field)">{{ field.preview ?? formatValue(field.value) }}</dd>
				</div>
			</dl>

			<div v-if="contextDisplay.details.length" class="mt-2 space-y-2">
				<details v-for="field in contextDisplay.details" :key="field.key" class="rounded-xl bg-white/[0.025] ring-1 ring-white/10" :open="!field.collapsed">
					<summary class="cursor-pointer px-3 py-3 text-xs font-semibold text-slate-300 hover:text-white">
						<span>{{ field.label }}</span>
						<span class="ml-2 rounded bg-white/5 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">{{ field.kind }}</span>
						<span v-if="field.collapsed && field.preview" class="ml-2 text-xs font-normal text-slate-600">{{ field.preview }}</span>
					</summary>
					<pre v-if="isBlockField(field)" class="max-h-96 overflow-auto border-t border-white/10 bg-slate-950/60 p-3 text-xs leading-5 whitespace-pre-wrap text-slate-300">{{ formatValue(field.value) }}</pre>
					<p v-else class="border-t border-white/10 px-3 py-3 text-xs leading-5 break-words text-slate-300">{{ formatValue(field.value) }}</p>
				</details>
			</div>
		</div>

		<details class="mt-2 rounded-xl bg-white/[0.025] ring-1 ring-white/10">
			<summary class="cursor-pointer px-3 py-3 text-xs font-semibold text-slate-400 hover:text-white">Raw context and extra</summary>
			<pre class="max-h-96 overflow-auto border-t border-white/10 bg-slate-950/60 p-3 text-xs leading-5 text-slate-300">{{ rawJson }}</pre>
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
	if (field.kind === 'error') return 'font-mono text-rose-300'
	if (field.kind === 'file' || field.kind === 'code' || field.kind === 'json') return 'font-mono text-slate-300'
	return 'text-slate-300'
}

function formatValue(value: unknown) {
	return typeof value === 'string' ? value : JSON.stringify(value, null, 2)
}
</script>
