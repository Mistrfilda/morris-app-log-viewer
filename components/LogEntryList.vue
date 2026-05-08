<template>
	<div class="mt-6 space-y-4">
		<article v-for="entry in entries" :key="entry.lineNumber" class="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-blue-100 transition hover:-translate-y-0.5 hover:shadow-md">
			<div class="border-l-4 p-5" :class="entryAccentClass(entry.level)">
				<div class="flex flex-wrap items-center gap-2 text-xs text-slate-500">
					<span class="rounded-full bg-slate-100 px-2 py-1 font-mono text-slate-600">#{{ entry.lineNumber }}</span>
					<span v-if="entry.timestamp">{{ entry.timestamp }}</span>
					<span v-if="entry.channel">{{ entry.channel }}</span>
					<span v-if="entry.level" :class="levelClass(entry.level)">{{ entry.level }}</span>
				</div>

				<p class="mt-4 break-words text-base font-semibold text-slate-950">{{ entry.message }}</p>

				<dl v-if="entry.extra" class="mt-5 grid gap-3 text-xs text-slate-600 sm:grid-cols-2 lg:grid-cols-3">
					<div v-if="entry.extra.class || entry.extra.function" class="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100">
						<dt class="font-semibold text-slate-950">Source</dt>
						<dd class="mt-1 break-words font-mono text-slate-600">{{ sourceName(entry) }}</dd>
					</div>
					<div v-if="entry.extra.file" class="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100">
						<dt class="font-semibold text-slate-950">File</dt>
						<dd class="mt-1 break-words font-mono text-slate-600">{{ entry.extra.file }}<template v-if="entry.extra.line">:{{ entry.extra.line }}</template></dd>
					</div>
					<div v-if="entry.extra.memory_peak_usage" class="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100">
						<dt class="font-semibold text-slate-950">Memory peak</dt>
						<dd class="mt-1 text-slate-600">{{ entry.extra.memory_peak_usage }}</dd>
					</div>
				</dl>

				<details v-if="entry.context !== undefined || entry.extra" class="mt-4">
					<summary class="cursor-pointer text-sm font-semibold text-blue-600 hover:text-blue-500">Context and extra</summary>
					<pre class="mt-3 overflow-x-auto rounded-2xl bg-slate-950 p-4 text-xs text-slate-100 shadow-inner">{{ JSON.stringify({ context: entry.context, extra: entry.extra }, null, 2) }}</pre>
				</details>

				<div v-if="entry.tracyLinks.length > 0" class="mt-4 rounded-2xl bg-rose-50 p-4 text-sm ring-1 ring-rose-100">
					<p class="font-semibold text-rose-950">Explicit Tracy links</p>
					<ul class="mt-2 list-disc space-y-1 pl-5 text-rose-700">
						<li v-for="link in entry.tracyLinks" :key="link.file">
							<NuxtLink :to="tracyLinkTo(link.file)" class="hover:text-rose-900 hover:underline">{{ link.file }}</NuxtLink>
						</li>
					</ul>
				</div>
			</div>
		</article>

		<div v-if="entries.length === 0" class="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600 shadow-sm">
			No log entries match the current filters.
		</div>
	</div>
</template>

<script setup lang="ts">
import type { LogEntry } from '../types/api'

const props = defineProps<{
	entries: LogEntry[]
	returnTo?: string
}>()

function tracyLinkTo(file: string) {
	return {
		path: `/tracy/${encodeURIComponent(file)}`,
		query: props.returnTo ? { returnTo: props.returnTo } : undefined,
	}
}

function levelClass(level: string) {
	const baseClass = 'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset'

	if (level === 'ERROR' || level === 'CRITICAL') {
		return `${baseClass} bg-red-50 text-red-700 ring-red-600/10`
	}

	if (level === 'WARNING') {
		return `${baseClass} bg-amber-50 text-amber-700 ring-amber-600/20`
	}

	if (level === 'INFO') {
		return `${baseClass} bg-emerald-50 text-emerald-700 ring-emerald-600/10`
	}

	return `${baseClass} bg-blue-50 text-blue-700 ring-blue-700/10`
}

function entryAccentClass(level: string | undefined) {
	if (level === 'ERROR' || level === 'CRITICAL') {
		return 'border-red-400'
	}

	if (level === 'WARNING') {
		return 'border-amber-400'
	}

	if (level === 'INFO') {
		return 'border-emerald-400'
	}

	return 'border-blue-400'
}

function sourceName(entry: LogEntry) {
	return [entry.extra?.class, entry.extra?.function].filter(Boolean).join('::')
}
</script>