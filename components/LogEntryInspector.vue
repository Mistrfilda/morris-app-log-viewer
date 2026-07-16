<template>
	<aside class="h-full bg-slate-900">
		<template v-if="entry">
			<header class="border-b border-white/10 px-5 py-4">
				<div class="flex items-start justify-between gap-4">
					<div>
						<p class="text-xs font-semibold uppercase tracking-wider text-slate-500">Entry #{{ entry.lineNumber }}</p>
						<div class="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-400">
							<span v-if="entry.level" :class="levelBadgeClass(entry.level)">{{ entry.level }}</span>
							<span v-if="entry.channel">{{ entry.channel }}</span>
							<span v-if="entry.timestamp">{{ formatTimestamp(entry.timestamp) }}</span>
						</div>
					</div>
					<div class="flex gap-1.5">
						<button type="button" class="rounded-lg bg-white/5 p-2 text-slate-400 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white" title="Copy raw entry" @click="copyText(entry.raw, 'raw')">
							<span class="sr-only">Copy raw entry</span>
							<ClipboardDocumentIcon class="size-4" aria-hidden="true" />
						</button>
						<button type="button" class="rounded-lg bg-white/5 p-2 text-slate-400 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white" title="Copy permalink" @click="copyLink">
							<span class="sr-only">Copy permalink</span>
							<LinkIcon class="size-4" aria-hidden="true" />
						</button>
					</div>
				</div>
				<p v-if="copied" class="mt-3 text-xs font-medium text-emerald-400">Copied {{ copied }}.</p>
			</header>

			<div class="space-y-6 px-5 py-5">
				<section>
					<div class="flex items-center justify-between gap-3">
						<h3 class="text-xs font-semibold uppercase tracking-wider text-slate-500">Message</h3>
						<button type="button" class="text-xs font-semibold text-slate-500 hover:text-white" @click="copyText(entry.message, 'message')">Copy</button>
					</div>
					<p class="mt-2 break-words text-sm font-medium leading-6 text-slate-100">{{ entry.message }}</p>
				</section>

				<section v-if="entry.correlations.length">
					<h3 class="text-xs font-semibold uppercase tracking-wider text-slate-500">Correlation</h3>
					<div class="mt-2 flex flex-wrap gap-2">
						<button v-for="correlation in entry.correlations" :key="`${correlation.key}:${correlation.value}`" type="button" class="max-w-full rounded-lg bg-indigo-400/10 px-2.5 py-1.5 text-left font-mono text-xs text-indigo-300 ring-1 ring-indigo-400/20 transition hover:bg-indigo-400/15" :title="`Filter by ${correlation.key}`" @click="$emit('filterCorrelation', correlation.value)">
							<span class="text-indigo-500">{{ correlation.key }}=</span><span class="break-all">{{ correlation.value }}</span>
						</button>
					</div>
				</section>

				<section v-if="entry.extra?.class || entry.extra?.file || entry.extra?.memory_peak_usage">
					<h3 class="text-xs font-semibold uppercase tracking-wider text-slate-500">Source</h3>
					<dl class="mt-2 divide-y divide-white/10 rounded-xl bg-white/[0.025] px-3 ring-1 ring-white/10">
						<div v-if="entry.extra.class || entry.extra.function" class="py-3">
							<dt class="text-xs text-slate-500">Call</dt>
							<dd class="mt-1 break-all font-mono text-xs leading-5 text-slate-300">{{ sourceName(entry) }}</dd>
						</div>
						<div v-if="entry.extra.file" class="py-3">
							<dt class="text-xs text-slate-500">File</dt>
							<dd class="mt-1 break-all font-mono text-xs leading-5 text-slate-300">{{ entry.extra.file }}<template v-if="entry.extra.line">:{{ entry.extra.line }}</template></dd>
						</div>
						<div v-if="entry.extra.memory_peak_usage" class="flex items-center justify-between gap-4 py-3">
							<dt class="text-xs text-slate-500">Memory peak</dt>
							<dd class="text-xs font-medium text-slate-300">{{ entry.extra.memory_peak_usage }}</dd>
						</div>
					</dl>
				</section>

				<LogContextDetails :context="entry.context" :context-display="entry.contextDisplay" :extra="entry.extra" />

				<section v-if="entry.tracyLinks.length">
					<h3 class="text-xs font-semibold uppercase tracking-wider text-slate-500">Tracy diagnostics</h3>
					<div class="mt-2 space-y-2">
						<template v-for="link in entry.tracyLinks" :key="link.file">
							<NuxtLink v-if="link.available" :to="tracyLinkTo(link.file)" class="flex items-center gap-2 rounded-xl bg-rose-400/10 px-3 py-2.5 text-xs font-semibold text-rose-300 ring-1 ring-rose-400/20 transition hover:bg-rose-400/15">
								<BugAntIcon class="size-4 shrink-0" aria-hidden="true" />
								<span class="min-w-0 truncate">{{ link.file }}</span>
								<ArrowTopRightOnSquareIcon class="ml-auto size-3.5 shrink-0" aria-hidden="true" />
							</NuxtLink>
							<div v-else class="flex items-center gap-2 rounded-xl bg-white/[0.025] px-3 py-2.5 text-xs text-slate-500 ring-1 ring-white/10">
								<BugAntIcon class="size-4 shrink-0" aria-hidden="true" />
								<span class="min-w-0 truncate">{{ link.file }}</span>
								<span class="ml-auto shrink-0">Unavailable</span>
							</div>
						</template>
					</div>
				</section>

				<details class="rounded-xl bg-white/[0.025] ring-1 ring-white/10">
					<summary class="cursor-pointer px-3 py-3 text-xs font-semibold text-slate-400 hover:text-white">Raw log line</summary>
					<pre class="max-h-80 overflow-auto border-t border-white/10 p-3 text-xs leading-5 whitespace-pre-wrap text-slate-400">{{ entry.raw }}</pre>
				</details>
			</div>
		</template>

		<div v-else class="flex h-80 flex-col items-center justify-center px-6 text-center">
			<CursorArrowRaysIcon class="size-8 text-slate-700" aria-hidden="true" />
			<p class="mt-3 text-sm font-semibold text-white">Select a log entry</p>
			<p class="mt-1 text-xs leading-5 text-slate-500">Choose an entry to inspect its message, context, source, and Tracy links.</p>
		</div>
	</aside>
</template>

<script setup lang="ts">
import {
	ArrowTopRightOnSquareIcon,
	BugAntIcon,
	ClipboardDocumentIcon,
	CursorArrowRaysIcon,
	LinkIcon,
} from '@heroicons/vue/24/outline'
import type { LogEntry } from '../types/api'

const props = defineProps<{
	entry?: LogEntry
	returnTo?: string
}>()

defineEmits<{
	filterCorrelation: [value: string]
}>()

const copied = ref('')
let copyTimeout: ReturnType<typeof setTimeout> | undefined

onBeforeUnmount(() => {
	if (copyTimeout) clearTimeout(copyTimeout)
})

async function copyText(value: string, label: string) {
	await navigator.clipboard.writeText(value)
	showCopied(label)
}

async function copyLink() {
	await navigator.clipboard.writeText(window.location.href)
	showCopied('permalink')
}

function showCopied(label: string) {
	copied.value = label
	if (copyTimeout) clearTimeout(copyTimeout)
	copyTimeout = setTimeout(() => {
		copied.value = ''
	}, 1800)
}

function tracyLinkTo(file: string) {
	return {
		path: `/tracy/${encodeURIComponent(file)}`,
		query: props.returnTo ? { returnTo: props.returnTo } : undefined,
	}
}

function formatTimestamp(value: string) {
	return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'medium' }).format(new Date(value))
}

function sourceName(entry: LogEntry) {
	return [entry.extra?.class, entry.extra?.function].filter(Boolean).join('::')
}

function levelBadgeClass(level: string) {
	const base = 'rounded-md px-2 py-1 font-semibold'

	if (['ERROR', 'CRITICAL', 'ALERT', 'EMERGENCY'].includes(level)) return `${base} bg-rose-400/10 text-rose-300 ring-1 ring-rose-400/20`
	if (level === 'WARNING') return `${base} bg-amber-400/10 text-amber-300 ring-1 ring-amber-400/20`
	if (level === 'INFO') return `${base} bg-emerald-400/10 text-emerald-300 ring-1 ring-emerald-400/20`
	return `${base} bg-sky-400/10 text-sky-300 ring-1 ring-sky-400/20`
}
</script>
