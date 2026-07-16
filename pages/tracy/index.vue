<template>
	<section class="mx-auto max-w-7xl space-y-6">
		<header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
			<div>
				<p class="text-sm font-semibold text-rose-400">Exception diagnostics</p>
				<h1 class="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">Tracy snapshots</h1>
				<p class="mt-2 text-sm text-slate-400">Inspect sandboxed Tracy reports and their extracted error titles.</p>
			</div>
			<div class="flex items-center gap-2">
				<div class="rounded-xl bg-white/5 px-3 py-2 text-xs text-slate-400 ring-1 ring-white/10"><span class="font-semibold text-white">{{ filteredFiles.length }}</span> snapshots · {{ formatBytes(totalSize) }}</div>
				<button type="button" class="inline-flex rounded-xl bg-white/5 p-2.5 text-slate-400 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white" :disabled="pending" @click="refresh()">
					<span class="sr-only">Refresh Tracy snapshots</span>
					<ArrowPathIcon class="size-4" :class="pending ? 'animate-spin' : ''" aria-hidden="true" />
				</button>
			</div>
		</header>

		<div class="rounded-2xl bg-slate-900 p-4 ring-1 ring-white/10 sm:p-5">
			<div class="grid max-w-2xl grid-cols-1">
				<input :value="search" type="search" aria-label="Search Tracy snapshots" class="col-start-1 row-start-1 block w-full rounded-xl bg-white/5 py-2.5 pr-3 pl-10 text-sm text-white outline-none ring-1 ring-white/10 placeholder:text-slate-600 focus:ring-2 focus:ring-indigo-500" placeholder="Search file names and error titles…" @input="setSearch(($event.target as HTMLInputElement).value)" />
				<MagnifyingGlassIcon class="pointer-events-none col-start-1 row-start-1 ml-3 size-4 self-center text-slate-500" aria-hidden="true" />
			</div>
		</div>

		<div v-if="pending && !data" class="rounded-2xl bg-slate-900 px-6 py-14 text-center text-sm text-slate-500 ring-1 ring-white/10">Loading Tracy summaries…</div>
		<div v-else-if="error" class="rounded-2xl bg-rose-500/10 p-5 text-sm text-rose-300 ring-1 ring-rose-400/20">Failed to load Tracy snapshots.</div>
		<TracyFileTable v-else :files="filteredFiles" :sort="sort" :direction="direction" @sort="toggleSort" />
	</section>
</template>

<script setup lang="ts">
import { MagnifyingGlassIcon } from '@heroicons/vue/20/solid'
import { ArrowPathIcon } from '@heroicons/vue/24/outline'
import type { TracyFileSort } from '../../components/TracyFileTable.vue'
import type { FileSummary } from '../../types/api'

const route = useRoute()
const router = useRouter()
const search = ref(readQuery(route.query.q))
const sort = ref<TracyFileSort>(readSort(route.query.sort))
const direction = ref<'asc' | 'desc'>(route.query.direction === 'asc' ? 'asc' : 'desc')
const { data, pending, error, refresh } = await useFetch<{ files: FileSummary[] }>('/api/tracy')

const files = computed(() => data.value?.files ?? [])
const filteredFiles = computed(() => {
	const normalizedQuery = search.value.trim().toLowerCase()
	const matches = normalizedQuery
		? files.value.filter((file) => `${file.name} ${file.tracyTitle ?? ''}`.toLowerCase().includes(normalizedQuery))
		: files.value
	const multiplier = direction.value === 'asc' ? 1 : -1

	return [...matches].sort((first, second) => multiplier * compareFiles(first, second, sort.value))
})
const totalSize = computed(() => filteredFiles.value.reduce((sum, file) => sum + file.sizeBytes, 0))

function setSearch(value: string) {
	search.value = value
	void syncQuery()
}

function toggleSort(value: TracyFileSort) {
	if (sort.value === value) {
		direction.value = direction.value === 'asc' ? 'desc' : 'asc'
	} else {
		sort.value = value
		direction.value = value === 'name' || value === 'title' ? 'asc' : 'desc'
	}

	void syncQuery()
}

function syncQuery() {
	return router.replace({
		query: {
			q: search.value || undefined,
			sort: sort.value === 'modified' ? undefined : sort.value,
			direction: direction.value === 'desc' ? undefined : direction.value,
		},
	})
}

function compareFiles(first: FileSummary, second: FileSummary, key: TracyFileSort) {
	if (key === 'name') return first.name.localeCompare(second.name)
	if (key === 'title') return (first.tracyTitle ?? '').localeCompare(second.tracyTitle ?? '')
	if (key === 'date') return (first.inferredDate ?? '').localeCompare(second.inferredDate ?? '')
	if (key === 'size') return first.sizeBytes - second.sizeBytes
	return Date.parse(first.modifiedAt) - Date.parse(second.modifiedAt)
}

function readQuery(value: unknown) {
	return typeof value === 'string' ? value : ''
}

function readSort(value: unknown): TracyFileSort {
	return ['name', 'title', 'date', 'size'].includes(String(value)) ? value as TracyFileSort : 'modified'
}

function formatBytes(bytes: number) {
	return new Intl.NumberFormat('en', { maximumFractionDigits: 1, style: 'unit', unit: 'kilobyte' }).format(bytes / 1024)
}
</script>
