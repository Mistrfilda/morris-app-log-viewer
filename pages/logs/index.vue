<template>
	<section class="mx-auto max-w-7xl space-y-6">
		<header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
			<div>
				<p class="text-sm font-semibold text-sky-400">File explorer</p>
				<h1 class="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">Log files</h1>
				<p class="mt-2 text-sm text-slate-400">Browse parsed application logs and jump directly into diagnostics.</p>
			</div>
			<div class="flex items-center gap-2">
				<div class="rounded-xl bg-white/5 px-3 py-2 text-xs text-slate-400 ring-1 ring-white/10"><span class="font-semibold text-white">{{ filteredFiles.length }}</span> files · {{ formatBytes(totalSize) }}</div>
				<button type="button" class="inline-flex rounded-xl bg-white/5 p-2.5 text-slate-400 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white" :disabled="pending" @click="refresh()">
					<span class="sr-only">Refresh log files</span>
					<ArrowPathIcon class="size-4" :class="pending ? 'animate-spin' : ''" aria-hidden="true" />
				</button>
			</div>
		</header>

		<div class="rounded-2xl bg-slate-900 p-4 ring-1 ring-white/10 sm:p-5">
			<div class="flex flex-col gap-4 lg:flex-row lg:items-center">
				<div class="grid min-w-0 flex-1 grid-cols-1">
					<input :value="search" type="search" aria-label="Search log files" class="col-start-1 row-start-1 block w-full rounded-xl bg-white/5 py-2.5 pr-3 pl-10 text-sm text-white outline-none ring-1 ring-white/10 placeholder:text-slate-600 focus:ring-2 focus:ring-indigo-500" placeholder="Search file names…" @input="setSearch(($event.target as HTMLInputElement).value)" />
					<MagnifyingGlassIcon class="pointer-events-none col-start-1 row-start-1 ml-3 size-4 self-center text-slate-500" aria-hidden="true" />
				</div>

				<div class="flex overflow-x-auto rounded-xl bg-white/[0.025] p-1 ring-1 ring-white/10" aria-label="Log status filter">
					<button v-for="option in statusOptions" :key="option.value" type="button" :class="status === option.value ? 'bg-slate-700 text-white shadow-sm' : 'text-slate-400 hover:text-white'" class="whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition" @click="setStatus(option.value)">
						{{ option.label }} <span class="ml-1 text-slate-500">{{ option.count }}</span>
					</button>
				</div>
			</div>
		</div>

		<div v-if="pending && !data" class="rounded-2xl bg-slate-900 px-6 py-14 text-center text-sm text-slate-500 ring-1 ring-white/10">Loading log summaries…</div>
		<div v-else-if="error" class="rounded-2xl bg-rose-500/10 p-5 text-sm text-rose-300 ring-1 ring-rose-400/20">Failed to load log files.</div>
		<FileTable v-else :files="filteredFiles" :sort="sort" :direction="direction" @sort="toggleSort" />
	</section>
</template>

<script setup lang="ts">
import { MagnifyingGlassIcon } from '@heroicons/vue/20/solid'
import { ArrowPathIcon } from '@heroicons/vue/24/outline'
import type { LogFileSort } from '../../components/FileTable.vue'
import type { FileSummary } from '../../types/api'

type LogStatus = 'all' | 'errors' | 'clean'

const route = useRoute()
const router = useRouter()
const search = ref(readQuery(route.query.q))
const status = ref<LogStatus>(readStatus(route.query.status))
const sort = ref<LogFileSort>(readSort(route.query.sort))
const direction = ref<'asc' | 'desc'>(route.query.direction === 'asc' ? 'asc' : 'desc')
const { data, pending, error, refresh } = await useFetch<{ files: FileSummary[] }>('/api/files', { query: { kind: 'log' } })

const files = computed(() => data.value?.files ?? [])
const errorFiles = computed(() => files.value.filter((file) => errorCount(file) > 0))
const cleanFiles = computed(() => files.value.filter((file) => errorCount(file) === 0))
const statusOptions = computed(() => [
	{ value: 'all' as const, label: 'All', count: files.value.length },
	{ value: 'errors' as const, label: 'With errors', count: errorFiles.value.length },
	{ value: 'clean' as const, label: 'Clean', count: cleanFiles.value.length },
])

const filteredFiles = computed(() => {
	const normalizedQuery = search.value.trim().toLowerCase()
	const statusFiles = status.value === 'errors' ? errorFiles.value : status.value === 'clean' ? cleanFiles.value : files.value
	const matchingFiles = normalizedQuery ? statusFiles.filter((file) => file.name.toLowerCase().includes(normalizedQuery)) : statusFiles
	const multiplier = direction.value === 'asc' ? 1 : -1

	return [...matchingFiles].sort((first, second) => multiplier * compareFiles(first, second, sort.value))
})
const totalSize = computed(() => filteredFiles.value.reduce((sum, file) => sum + file.sizeBytes, 0))

function setSearch(value: string) {
	search.value = value
	void syncQuery()
}

function setStatus(value: LogStatus) {
	status.value = value
	void syncQuery()
}

function toggleSort(value: LogFileSort) {
	if (sort.value === value) {
		direction.value = direction.value === 'asc' ? 'desc' : 'asc'
	} else {
		sort.value = value
		direction.value = value === 'name' ? 'asc' : 'desc'
	}

	void syncQuery()
}

function syncQuery() {
	return router.replace({
		query: {
			q: search.value || undefined,
			status: status.value === 'all' ? undefined : status.value,
			sort: sort.value === 'modified' ? undefined : sort.value,
			direction: direction.value === 'desc' ? undefined : direction.value,
		},
	})
}

function compareFiles(first: FileSummary, second: FileSummary, key: LogFileSort) {
	if (key === 'name') return first.name.localeCompare(second.name)
	if (key === 'size') return first.sizeBytes - second.sizeBytes
	if (key === 'entries') return (first.entryCount ?? 0) - (second.entryCount ?? 0)
	if (key === 'errors') return errorCount(first) - errorCount(second)
	return Date.parse(first.latestEntryAt ?? first.modifiedAt) - Date.parse(second.latestEntryAt ?? second.modifiedAt)
}

function errorCount(file: FileSummary) {
	return ['ERROR', 'CRITICAL', 'ALERT', 'EMERGENCY'].reduce((sum, level) => sum + (file.levelCounts?.[level] ?? 0), 0)
}

function readQuery(value: unknown) {
	return typeof value === 'string' ? value : ''
}

function readStatus(value: unknown): LogStatus {
	return value === 'errors' || value === 'clean' ? value : 'all'
}

function readSort(value: unknown): LogFileSort {
	return ['name', 'size', 'entries', 'errors'].includes(String(value)) ? value as LogFileSort : 'modified'
}

function formatBytes(bytes: number) {
	return new Intl.NumberFormat('en', { maximumFractionDigits: 1, style: 'unit', unit: 'kilobyte' }).format(bytes / 1024)
}
</script>
