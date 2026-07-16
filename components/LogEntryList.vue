<template>
	<div>
		<ul v-if="entries.length" role="list" class="divide-y divide-white/10">
			<li v-for="entry in entries" :key="entry.lineNumber">
				<button type="button" :class="entry.lineNumber === selectedLine ? 'bg-indigo-500/10 ring-1 ring-inset ring-indigo-400/25' : 'hover:bg-white/[0.025]'" class="group block w-full px-4 py-4 text-left transition sm:px-5" @click="$emit('select', entry)">
					<div class="flex items-start gap-3">
						<span :class="levelDotClass(entry.level)" class="mt-1.5 size-2 shrink-0 rounded-full" />
						<div class="min-w-0 flex-1">
							<div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
								<span class="font-mono text-slate-600">#{{ entry.lineNumber }}</span>
								<span v-if="entry.timestamp">{{ formatTimestamp(entry.timestamp) }}</span>
								<span v-if="entry.channel" class="text-slate-600">{{ entry.channel }}</span>
								<span v-if="entry.level" :class="levelBadgeClass(entry.level)">{{ entry.level }}</span>
							</div>
							<p class="mt-2 line-clamp-2 break-words text-sm leading-6 text-slate-200">
								<template v-for="(part, index) in highlightParts(entry.message)" :key="index"><mark v-if="part.match" class="rounded bg-amber-300/20 px-0.5 text-amber-100">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template>
							</p>
							<div v-if="entry.correlations.length || entry.extra?.class || entry.tracyLinks.length" class="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
								<span v-for="correlation in entry.correlations.slice(0, 3)" :key="`${correlation.key}:${correlation.value}`" class="max-w-52 truncate rounded bg-white/5 px-1.5 py-0.5 font-mono ring-1 ring-white/10">{{ correlation.key }}={{ correlation.value }}</span>
								<span v-if="entry.extra?.class" class="max-w-56 truncate font-mono">{{ entry.extra.class }}<template v-if="entry.extra.function">::{{ entry.extra.function }}</template></span>
								<span v-if="entry.tracyLinks.length" class="inline-flex items-center gap-1 text-rose-400"><BugAntIcon class="size-3.5" aria-hidden="true" /> {{ entry.tracyLinks.length }}</span>
							</div>
						</div>
						<ChevronRightIcon :class="entry.lineNumber === selectedLine ? 'text-indigo-400' : 'text-slate-700 group-hover:text-slate-500'" class="mt-1 size-4 shrink-0" aria-hidden="true" />
					</div>
				</button>
			</li>
		</ul>

		<div v-else class="px-6 py-16 text-center">
			<DocumentMagnifyingGlassIcon class="mx-auto size-8 text-slate-600" aria-hidden="true" />
			<p class="mt-3 text-sm font-semibold text-white">No matching entries</p>
			<p class="mt-1 text-xs text-slate-500">Adjust the search, severity, or time range.</p>
		</div>
	</div>
</template>

<script setup lang="ts">
import { ChevronRightIcon } from '@heroicons/vue/20/solid'
import { BugAntIcon, DocumentMagnifyingGlassIcon } from '@heroicons/vue/24/outline'
import type { LogEntry } from '../types/api'

const props = defineProps<{
	entries: LogEntry[]
	selectedLine?: number
	search?: string
}>()

defineEmits<{
	select: [entry: LogEntry]
}>()

function highlightParts(value: string) {
	const query = props.search?.trim()

	if (!query) {
		return [{ text: value, match: false }]
	}

	const parts: Array<{ text: string, match: boolean }> = []
	const normalizedValue = value.toLowerCase()
	const normalizedQuery = query.toLowerCase()
	let position = 0
	let matchIndex = normalizedValue.indexOf(normalizedQuery)

	while (matchIndex >= 0) {
		if (matchIndex > position) parts.push({ text: value.slice(position, matchIndex), match: false })
		parts.push({ text: value.slice(matchIndex, matchIndex + query.length), match: true })
		position = matchIndex + query.length
		matchIndex = normalizedValue.indexOf(normalizedQuery, position)
	}

	if (position < value.length) parts.push({ text: value.slice(position), match: false })

	return parts
}

function formatTimestamp(value: string) {
	return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'medium' }).format(new Date(value))
}

function levelBadgeClass(level: string) {
	if (['ERROR', 'CRITICAL', 'ALERT', 'EMERGENCY'].includes(level)) return 'rounded bg-rose-400/10 px-1.5 py-0.5 font-semibold text-rose-300'
	if (level === 'WARNING') return 'rounded bg-amber-400/10 px-1.5 py-0.5 font-semibold text-amber-300'
	if (level === 'INFO') return 'rounded bg-emerald-400/10 px-1.5 py-0.5 font-semibold text-emerald-300'
	return 'rounded bg-sky-400/10 px-1.5 py-0.5 font-semibold text-sky-300'
}

function levelDotClass(level: string | undefined) {
	if (level && ['ERROR', 'CRITICAL', 'ALERT', 'EMERGENCY'].includes(level)) return 'bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.45)]'
	if (level === 'WARNING') return 'bg-amber-400'
	if (level === 'INFO') return 'bg-emerald-400'
	return 'bg-sky-400'
}
</script>
