<template>
	<section class="space-y-6">
		<div class="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-blue-100">
			<div class="bg-gradient-to-r from-blue-950 via-sky-900 to-indigo-900 p-6 text-white sm:p-8">
				<NuxtLink to="/logs" class="inline-flex items-center text-sm font-semibold text-blue-100 hover:text-white">← Back to log files</NuxtLink>

				<div class="mt-6 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
					<div>
						<p class="text-sm font-semibold uppercase tracking-wide text-blue-100">Log detail</p>
						<h2 class="mt-2 break-words text-2xl font-bold tracking-tight text-white sm:text-3xl">{{ fileName }}</h2>
						<p v-if="data" class="mt-3 text-sm text-slate-300">
							{{ data.totalMatched }} matching entries, showing {{ data.entries.length }} from offset {{ data.offset }}.
						</p>
					</div>

					<dl v-if="data" class="grid grid-cols-3 gap-3 rounded-2xl bg-white/10 p-3 ring-1 ring-white/15">
						<div v-for="stat in detailStats" :key="stat.name" class="rounded-xl bg-white/10 px-3 py-2 text-center">
							<dt class="text-xs text-slate-300">{{ stat.name }}</dt>
							<dd class="mt-1 text-lg font-bold text-white">{{ stat.value }}</dd>
						</div>
					</dl>
				</div>
			</div>
		</div>

		<LogFilters v-model="filters" :levels="availableLevels" @submit="applyFilters" />

		<p v-if="pending" class="rounded-2xl bg-white p-6 text-sm text-slate-600 shadow-sm ring-1 ring-slate-200">Loading log entries…</p>
		<p v-else-if="error" class="rounded-2xl bg-red-50 p-6 text-sm font-medium text-red-700 ring-1 ring-red-100">Failed to load log file.</p>
		<div v-else>
			<div v-if="data?.relatedTracyFiles.length" class="rounded-3xl bg-rose-50 p-5 text-sm text-rose-900 shadow-sm ring-1 ring-rose-100">
				<p class="font-semibold">Related Tracy candidates by date</p>
				<p class="mt-1 text-xs text-rose-800/80">These are best-effort matches based on inferred date, not guaranteed links.</p>
				<ul class="mt-2 list-disc space-y-1 pl-5">
					<li v-for="file in data.relatedTracyFiles" :key="file.name">
						<NuxtLink :to="tracyLinkTo(file.name)" class="font-medium text-rose-950 hover:underline">{{ file.name }}</NuxtLink>
						<span v-if="file.tracyTitle"> — {{ file.tracyTitle }}</span>
					</li>
				</ul>
			</div>

			<LogEntryList :entries="data?.entries ?? []" :return-to="route.fullPath" />
			<div class="mt-6 overflow-hidden rounded-3xl shadow-sm ring-1 ring-blue-100">
				<PaginationControls :page="currentPage" :page-size="pageSize" :total-items="data?.totalMatched ?? 0" @change="goToPage" />
			</div>
		</div>
	</section>
</template>

<script setup lang="ts">
import type { LogEntriesResponse } from '../../types/api'
import type { LogFilterState } from '../../components/LogFilters.vue'

const route = useRoute()
const router = useRouter()
const fileName = computed(() => String(route.params.file))
const pageSize = 20
const currentPage = computed(() => readPositiveQueryValue(route.query.page, 1))

const filters = ref<LogFilterState>({
	q: readQueryValue(route.query.q),
	level: readQueryValue(route.query.level),
	from: readQueryValue(route.query.from),
	to: readQueryValue(route.query.to),
})

const apiQuery = computed(() => ({
	q: filters.value.q || undefined,
	level: filters.value.level || undefined,
	from: filters.value.from ? toIsoFilter(filters.value.from) : undefined,
	to: filters.value.to ? toIsoFilter(filters.value.to) : undefined,
	limit: pageSize,
	offset: (currentPage.value - 1) * pageSize,
}))

const { data, pending, error, refresh } = await useFetch<LogEntriesResponse>(() => `/api/logs/${encodeURIComponent(fileName.value)}`, {
	query: apiQuery,
})

const availableLevels = computed(() => data.value?.availableLevels ?? [])
const detailStats = computed(() => [
	{ name: 'Matched', value: (data.value?.totalMatched ?? 0).toLocaleString('en') },
	{ name: 'Shown', value: (data.value?.entries.length ?? 0).toLocaleString('en') },
	{ name: 'Levels', value: availableLevels.value.length.toLocaleString('en') },
])

async function applyFilters(value: LogFilterState) {
	filters.value = value

	await router.replace({
		query: {
			q: value.q || undefined,
			level: value.level || undefined,
			from: value.from || undefined,
			to: value.to || undefined,
			page: undefined,
		},
	})

	await refresh()
}

async function goToPage(page: number) {
	await router.push({
		query: {
			...route.query,
			page: page > 1 ? String(page) : undefined,
		},
	})
}

function tracyLinkTo(file: string) {
	return {
		path: `/tracy/${encodeURIComponent(file)}`,
		query: { returnTo: route.fullPath },
	}
}

function readQueryValue(value: unknown) {
	return typeof value === 'string' ? value : ''
}

function readPositiveQueryValue(value: unknown, fallback: number) {
	const parsed = typeof value === 'string' ? Number.parseInt(value, 10) : Number.NaN

	return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

function toIsoFilter(value: string) {
	return value ? new Date(value).toISOString() : undefined
}
</script>