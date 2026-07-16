<template>
	<div class="overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-white/10">
		<div class="hidden overflow-x-auto sm:block">
			<table class="min-w-full divide-y divide-white/10">
				<thead class="bg-white/[0.025]">
					<tr>
						<th v-for="column in columns" :key="column.key" scope="col" :aria-sort="sort === column.key ? (direction === 'asc' ? 'ascending' : 'descending') : 'none'" :class="column.className" class="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
							<button type="button" class="group inline-flex items-center gap-1.5 hover:text-slate-300" @click="$emit('sort', column.key)">
								{{ column.label }}
								<ChevronDownIcon :class="sort === column.key ? [direction === 'asc' ? 'rotate-180' : '', 'text-indigo-400'] : 'text-slate-700 group-hover:text-slate-500'" class="size-4 transition" aria-hidden="true" />
							</button>
						</th>
						<th scope="col" class="py-3.5 pr-5 pl-3"><span class="sr-only">Open</span></th>
					</tr>
				</thead>
				<tbody class="divide-y divide-white/10">
					<tr v-for="file in pagedFiles" :key="file.name" class="group transition hover:bg-white/[0.025]">
						<td class="py-4 pr-3 pl-5 text-sm">
							<div class="flex items-center gap-3">
								<div class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-400/10 text-sky-400 ring-1 ring-sky-400/15">
									<DocumentTextIcon class="size-5" aria-hidden="true" />
								</div>
								<div class="min-w-0">
									<NuxtLink :to="`/logs/${encodeURIComponent(file.name)}`" class="font-semibold text-slate-200 group-hover:text-white">{{ file.name }}</NuxtLink>
									<p class="mt-0.5 text-xs text-slate-500">{{ (file.entryCount ?? entryCount(file)).toLocaleString('en') }} entries</p>
								</div>
							</div>
						</td>
						<td class="px-4 py-4 text-sm whitespace-nowrap text-slate-400">{{ formatDate(file.latestEntryAt ?? file.modifiedAt) }}</td>
						<td class="px-4 py-4 text-sm whitespace-nowrap text-slate-400">{{ formatBytes(file.sizeBytes) }}</td>
						<td class="px-4 py-4 text-sm whitespace-nowrap text-slate-400">{{ (file.entryCount ?? entryCount(file)).toLocaleString('en') }}</td>
						<td class="px-4 py-4 text-sm text-slate-400">
							<div class="flex flex-wrap gap-1.5">
								<span v-for="(count, level) in file.levelCounts" :key="level" :class="levelClass(String(level))">{{ level }} {{ count }}</span>
								<span v-if="!file.levelCounts || Object.keys(file.levelCounts).length === 0" class="text-slate-600">—</span>
							</div>
						</td>
						<td class="py-4 pr-5 pl-3 text-right">
							<NuxtLink :to="`/logs/${encodeURIComponent(file.name)}`" class="inline-flex rounded-lg bg-white/5 p-2 text-slate-400 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white">
								<span class="sr-only">Open {{ file.name }}</span>
								<ChevronRightIcon class="size-4" aria-hidden="true" />
							</NuxtLink>
						</td>
					</tr>
				</tbody>
			</table>
		</div>

		<ul role="list" class="divide-y divide-white/10 sm:hidden">
			<li v-for="file in pagedFiles" :key="file.name">
				<NuxtLink :to="`/logs/${encodeURIComponent(file.name)}`" class="block px-4 py-4 transition hover:bg-white/[0.025]">
					<div class="flex items-start gap-3">
						<div class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-400/10 text-sky-400 ring-1 ring-sky-400/15">
							<DocumentTextIcon class="size-5" aria-hidden="true" />
						</div>
						<div class="min-w-0 flex-1">
							<p class="break-words text-sm font-semibold text-slate-200">{{ file.name }}</p>
							<p class="mt-1 text-xs text-slate-500">{{ formatDate(file.latestEntryAt ?? file.modifiedAt) }} · {{ formatBytes(file.sizeBytes) }} · {{ file.entryCount ?? entryCount(file) }} entries</p>
							<div class="mt-3 flex flex-wrap gap-1.5">
								<span v-for="(count, level) in file.levelCounts" :key="level" :class="levelClass(String(level))">{{ level }} {{ count }}</span>
							</div>
						</div>
						<ChevronRightIcon class="mt-1 size-4 shrink-0 text-slate-600" aria-hidden="true" />
					</div>
				</NuxtLink>
			</li>
		</ul>

		<div v-if="files.length === 0" class="px-6 py-14 text-center">
			<DocumentMagnifyingGlassIcon class="mx-auto size-8 text-slate-600" aria-hidden="true" />
			<p class="mt-3 text-sm font-semibold text-white">No log files found</p>
			<p class="mt-1 text-xs text-slate-500">Adjust the current search or status filter.</p>
		</div>

		<PaginationControls :page="page" :page-size="pageSize" :total-items="files.length" @change="page = $event" />
	</div>
</template>

<script setup lang="ts">
import { ChevronDownIcon, ChevronRightIcon } from '@heroicons/vue/20/solid'
import { DocumentMagnifyingGlassIcon, DocumentTextIcon } from '@heroicons/vue/24/outline'
import type { FileSummary } from '../types/api'

export type LogFileSort = 'name' | 'modified' | 'size' | 'entries' | 'errors'

const props = defineProps<{
	files: FileSummary[]
	sort: LogFileSort
	direction: 'asc' | 'desc'
}>()

defineEmits<{ sort: [key: LogFileSort] }>()

const columns: Array<{ key: LogFileSort, label: string, className?: string }> = [
	{ key: 'name', label: 'File' },
	{ key: 'modified', label: 'Latest entry' },
	{ key: 'size', label: 'Size' },
	{ key: 'entries', label: 'Entries' },
	{ key: 'errors', label: 'Levels' },
]
const pageSize = 20
const page = ref(1)
const pagedFiles = computed(() => props.files.slice((page.value - 1) * pageSize, page.value * pageSize))

watch(() => props.files, () => {
	page.value = 1
})

function formatBytes(bytes: number) {
	return new Intl.NumberFormat('en', { maximumFractionDigits: 1, style: 'unit', unit: 'kilobyte' }).format(bytes / 1024)
}

function formatDate(value: string) {
	return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function entryCount(file: FileSummary) {
	return Object.values(file.levelCounts ?? {}).reduce((sum, count) => sum + count, 0)
}

function levelClass(level: string) {
	const base = 'inline-flex rounded-md px-2 py-1 text-[11px] font-semibold ring-1 ring-inset'

	if (['ERROR', 'CRITICAL', 'ALERT', 'EMERGENCY'].includes(level)) return `${base} bg-rose-400/10 text-rose-300 ring-rose-400/20`
	if (level === 'WARNING') return `${base} bg-amber-400/10 text-amber-300 ring-amber-400/20`
	if (level === 'INFO') return `${base} bg-emerald-400/10 text-emerald-300 ring-emerald-400/20`
	return `${base} bg-sky-400/10 text-sky-300 ring-sky-400/20`
}
</script>
