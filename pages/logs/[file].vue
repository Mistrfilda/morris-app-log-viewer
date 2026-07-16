<template>
	<section class="mx-auto max-w-[96rem] space-y-5">
		<header class="rounded-2xl bg-slate-900 p-5 ring-1 ring-white/10 sm:p-6">
			<div class="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
				<div class="min-w-0">
					<NuxtLink to="/logs" class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-white">
						<ArrowLeftIcon class="size-3.5" aria-hidden="true" /> Log files
					</NuxtLink>
					<div class="mt-4 flex items-start gap-3">
						<div class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-400/10 text-sky-400 ring-1 ring-sky-400/15">
							<DocumentTextIcon class="size-5" aria-hidden="true" />
						</div>
						<div class="min-w-0">
							<p class="text-xs font-semibold uppercase tracking-wider text-sky-400">Log detail</p>
							<h1 class="mt-1 break-words text-xl font-bold tracking-tight text-white sm:text-2xl">{{ fileName }}</h1>
							<p v-if="data" class="mt-1 text-xs text-slate-500">{{ data.totalMatched.toLocaleString('en') }} matching entries · {{ formatBytes(data.file.sizeBytes) }} · updated {{ formatDate(data.file.modifiedAt) }}</p>
						</div>
					</div>
				</div>

				<div class="flex flex-wrap items-center gap-2">
					<div v-if="data" class="flex overflow-hidden rounded-xl ring-1 ring-white/10">
						<div class="bg-white/[0.025] px-3 py-2 text-center">
							<p class="text-[10px] uppercase tracking-wider text-slate-600">Matched</p>
							<p class="mt-0.5 text-sm font-semibold text-white">{{ data.totalMatched.toLocaleString('en') }}</p>
						</div>
						<div class="border-l border-white/10 bg-white/[0.025] px-3 py-2 text-center">
							<p class="text-[10px] uppercase tracking-wider text-slate-600">Levels</p>
							<p class="mt-0.5 text-sm font-semibold text-white">{{ availableLevels.length }}</p>
						</div>
					</div>

					<button type="button" role="switch" :aria-checked="autoRefresh" :class="autoRefresh ? 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/20' : 'bg-white/5 text-slate-400 ring-white/10 hover:bg-white/10 hover:text-white'" class="inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold ring-1 transition" @click="toggleAutoRefresh">
						<span :class="autoRefresh ? 'bg-emerald-400' : 'bg-slate-600'" class="size-2 rounded-full" />
						Auto 10s
					</button>
					<button type="button" class="inline-flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2.5 text-xs font-semibold text-slate-300 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white" :disabled="pending" @click="manualRefresh">
						<ArrowPathIcon class="size-4" :class="pending ? 'animate-spin' : ''" aria-hidden="true" /> Refresh
					</button>
				</div>
			</div>

			<div v-if="data?.relatedTracyFiles.length" class="mt-5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4 text-xs">
				<span class="font-medium text-slate-500">Tracy candidates by date:</span>
				<NuxtLink v-for="file in data.relatedTracyFiles" :key="file.name" :to="tracyLinkTo(file.name)" class="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-rose-400/10 px-2.5 py-1.5 text-rose-300 ring-1 ring-rose-400/20 hover:bg-rose-400/15">
					<BugAntIcon class="size-3.5 shrink-0" aria-hidden="true" /><span class="truncate">{{ file.name }}</span>
				</NuxtLink>
			</div>
		</header>

		<LogFilters v-model="filters" :levels="availableLevels" @submit="applyFilters" />

		<div v-if="error" class="rounded-2xl bg-rose-500/10 p-5 text-sm text-rose-300 ring-1 ring-rose-400/20">
			<p class="font-semibold">Failed to load the log file.</p>
			<p class="mt-1 text-xs text-rose-300/70">{{ errorMessage }}</p>
		</div>

		<div v-else class="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_28rem]">
			<section class="overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-white/10">
				<div class="flex items-center justify-between border-b border-white/10 bg-white/[0.015] px-4 py-3 text-xs text-slate-500 sm:px-5">
					<span>Showing {{ data?.entries.length ?? 0 }} entries from offset {{ data?.offset ?? 0 }}</span>
					<span class="hidden sm:inline"><kbd class="rounded border border-white/10 px-1 py-0.5">J</kbd>/<kbd class="rounded border border-white/10 px-1 py-0.5">K</kbd> navigate</span>
				</div>
				<div v-if="pending && !data" class="px-6 py-16 text-center text-sm text-slate-500">Loading log entries…</div>
				<LogEntryList v-else :entries="data?.entries ?? []" :selected-line="selectedEntry?.lineNumber" :search="filters.q" @select="selectEntry" />
				<PaginationControls :page="currentPage" :page-size="pageSize" :total-items="data?.totalMatched ?? 0" @change="goToPage" />
			</section>

			<div class="sticky top-20 hidden max-h-[calc(100vh-6.5rem)] overflow-y-auto rounded-2xl ring-1 ring-white/10 xl:block">
				<LogEntryInspector :entry="selectedEntry" :return-to="route.fullPath" @filter-correlation="filterByCorrelation" />
			</div>
		</div>

		<TransitionRoot as="template" :show="mobileInspectorOpen">
			<Dialog class="relative z-40 xl:hidden" @close="mobileInspectorOpen = false">
				<TransitionChild as="template" enter="transition-opacity ease-out duration-200" enter-from="opacity-0" enter-to="opacity-100" leave="transition-opacity ease-in duration-150" leave-from="opacity-100" leave-to="opacity-0">
					<div class="fixed inset-0 bg-slate-950/80 backdrop-blur-sm" />
				</TransitionChild>
				<div class="fixed inset-0 overflow-hidden">
					<div class="absolute inset-0 overflow-hidden">
						<div class="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-8 sm:pl-16">
							<TransitionChild as="template" enter="transform transition ease-in-out duration-200" enter-from="translate-x-full" enter-to="translate-x-0" leave="transform transition ease-in-out duration-200" leave-from="translate-x-0" leave-to="translate-x-full">
								<DialogPanel class="pointer-events-auto relative w-screen max-w-lg overflow-y-auto bg-slate-900 shadow-2xl ring-1 ring-white/10">
									<button type="button" class="absolute top-4 right-4 z-10 rounded-lg bg-slate-800 p-2 text-slate-400 ring-1 ring-white/10 hover:text-white" @click="mobileInspectorOpen = false">
										<span class="sr-only">Close inspector</span>
										<XMarkIcon class="size-5" aria-hidden="true" />
									</button>
									<LogEntryInspector :entry="selectedEntry" :return-to="route.fullPath" @filter-correlation="filterByCorrelation" />
								</DialogPanel>
							</TransitionChild>
						</div>
					</div>
				</div>
			</Dialog>
		</TransitionRoot>
	</section>
</template>

<script setup lang="ts">
import { Dialog, DialogPanel, TransitionChild, TransitionRoot } from '@headlessui/vue'
import { ArrowLeftIcon } from '@heroicons/vue/20/solid'
import { ArrowPathIcon, BugAntIcon, DocumentTextIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import type { LogFilterState } from '../../components/LogFilters.vue'
import type { LogEntriesResponse, LogEntry } from '../../types/api'

const route = useRoute()
const router = useRouter()
const fileName = computed(() => String(route.params.file))
const pageSize = 20
const currentPage = computed(() => readPositiveQueryValue(route.query.page, 1))
const selectedLine = computed(() => readPositiveQueryValue(route.query.line, 0))
const searchQuery = computed(() => readQueryValue(route.query.q))
const levelQuery = computed(() => readQueryValue(route.query.level))
const fromQuery = computed(() => readDateQueryValue(route.query.from))
const toQuery = computed(() => readDateQueryValue(route.query.to))
const filters = ref<LogFilterState>(readFiltersFromRoute())
const mobileInspectorOpen = ref(false)
const autoRefresh = ref(false)
let refreshInterval: ReturnType<typeof setInterval> | undefined
let desktopMedia: MediaQueryList | undefined

const apiQuery = computed(() => ({
	q: searchQuery.value || undefined,
	level: levelQuery.value || undefined,
	from: toIsoFilter(fromQuery.value),
	to: toIsoFilter(toQuery.value),
	limit: pageSize,
	offset: (currentPage.value - 1) * pageSize,
}))

const { data, pending, error, refresh } = await useFetch<LogEntriesResponse>(() => `/api/logs/${encodeURIComponent(fileName.value)}`, {
	query: apiQuery,
})

const availableLevels = computed(() => data.value?.availableLevels ?? [])
const selectedEntry = computed(() => {
	const entries = data.value?.entries ?? []

	return entries.find((entry) => entry.lineNumber === selectedLine.value) ?? entries[0]
})
const errorMessage = computed(() => error.value?.statusMessage ?? error.value?.message ?? 'Unknown server error')

watch(() => route.query, () => {
	filters.value = readFiltersFromRoute()
})

watch(() => data.value?.entries, (entries) => {
	if (!entries?.length) {
		return
	}

	if (!entries.some((entry) => entry.lineNumber === selectedLine.value)) {
		void router.replace({ query: { ...route.query, line: String(entries[0].lineNumber) } })
	}
}, { immediate: true })

onMounted(() => {
	autoRefresh.value = localStorage.getItem('morris:auto-refresh') === 'true'
	desktopMedia = window.matchMedia('(min-width: 1280px)')
	window.addEventListener('keydown', handleKeyboard)
	refreshInterval = setInterval(() => void checkForUpdates(), 10_000)
})

onBeforeUnmount(() => {
	window.removeEventListener('keydown', handleKeyboard)
	if (refreshInterval) clearInterval(refreshInterval)
})

async function applyFilters(value: LogFilterState) {
	await router.replace({
		query: {
			q: value.q || undefined,
			level: value.level || undefined,
			from: value.from || undefined,
			to: value.to || undefined,
			page: undefined,
			line: undefined,
		},
	})
}

async function filterByCorrelation(value: string) {
	mobileInspectorOpen.value = false
	await applyFilters({ ...filters.value, q: value })
}

async function goToPage(page: number) {
	await router.push({ query: { ...route.query, page: page > 1 ? String(page) : undefined, line: undefined } })
}

async function selectEntry(entry: LogEntry) {
	await router.replace({ query: { ...route.query, line: String(entry.lineNumber) } })

	if (!desktopMedia?.matches) {
		mobileInspectorOpen.value = true
	}
}

async function manualRefresh() {
	await refresh()
}

function toggleAutoRefresh() {
	autoRefresh.value = !autoRefresh.value
	localStorage.setItem('morris:auto-refresh', String(autoRefresh.value))
}

async function checkForUpdates() {
	if (!autoRefresh.value || document.visibilityState !== 'visible' || !data.value) {
		return
	}

	const response = await $fetch<{ files: LogEntriesResponse['file'][] }>('/api/files', { query: { kind: 'log' } })
	const currentFile = response.files.find((file) => file.name === fileName.value)

	if (currentFile && (currentFile.modifiedAt !== data.value.file.modifiedAt || currentFile.sizeBytes !== data.value.file.sizeBytes)) {
		await refresh()
	}
}

function handleKeyboard(event: KeyboardEvent) {
	const target = event.target as HTMLElement | null
	const isTyping = target?.matches('input, textarea, select, [contenteditable="true"]')

	if (event.key === '/' && !isTyping) {
		event.preventDefault()
		document.querySelector<HTMLInputElement>('#log-search')?.focus()
		return
	}

	if (isTyping || (event.key !== 'j' && event.key !== 'k')) {
		return
	}

	const entries = data.value?.entries ?? []
	const currentIndex = Math.max(0, entries.findIndex((entry) => entry.lineNumber === selectedEntry.value?.lineNumber))
	const nextIndex = event.key === 'j' ? Math.min(currentIndex + 1, entries.length - 1) : Math.max(currentIndex - 1, 0)
	const entry = entries[nextIndex]

	if (entry) {
		event.preventDefault()
		void selectEntry(entry)
	}
}

function tracyLinkTo(file: string) {
	return { path: `/tracy/${encodeURIComponent(file)}`, query: { returnTo: route.fullPath } }
}

function readFiltersFromRoute(): LogFilterState {
	return {
		q: readQueryValue(route.query.q),
		level: readQueryValue(route.query.level),
		from: readDateQueryValue(route.query.from),
		to: readDateQueryValue(route.query.to),
	}
}

function readQueryValue(value: unknown) {
	return typeof value === 'string' ? value : ''
}

function readDateQueryValue(value: unknown) {
	const dateValue = readQueryValue(value)

	return dateValue && Number.isFinite(Date.parse(dateValue)) ? dateValue : ''
}

function readPositiveQueryValue(value: unknown, fallback: number) {
	const parsed = typeof value === 'string' ? Number.parseInt(value, 10) : Number.NaN

	return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

function toIsoFilter(value: string) {
	return value ? new Date(value).toISOString() : undefined
}

function formatBytes(bytes: number) {
	return new Intl.NumberFormat('en', { maximumFractionDigits: 1, style: 'unit', unit: 'kilobyte' }).format(bytes / 1024)
}

function formatDate(value: string) {
	return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}
</script>
