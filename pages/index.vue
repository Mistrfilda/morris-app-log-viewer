<template>
	<section class="mx-auto max-w-7xl space-y-8">
		<header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
			<div>
				<p class="text-sm font-semibold text-indigo-400">Operational summary</p>
				<h1 class="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">Overview</h1>
				<p class="mt-2 max-w-2xl text-sm leading-6 text-slate-400">A current read-only view of log activity, errors, and available Tracy diagnostics.</p>
			</div>
			<button type="button" class="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-white/5 px-3 py-2 text-sm font-semibold text-slate-200 ring-1 ring-white/10 transition hover:bg-white/10" :disabled="pending" @click="refresh()">
				<ArrowPathIcon class="size-4" :class="pending ? 'animate-spin' : ''" aria-hidden="true" />
				Refresh
			</button>
		</header>

		<div v-if="error" class="rounded-2xl bg-rose-500/10 p-5 text-sm text-rose-300 ring-1 ring-rose-400/20">Failed to load the operational summary.</div>

		<template v-else>
			<dl class="grid grid-cols-1 overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-white/10 sm:grid-cols-2 lg:grid-cols-4">
				<div v-for="(stat, index) in stats" :key="stat.name" :class="[index > 0 ? 'border-t border-white/10 sm:border-t-0 sm:border-l' : '', index === 2 ? 'sm:border-l-0 lg:border-l' : '', 'px-5 py-5 sm:px-6']">
					<div class="flex items-center justify-between">
						<dt class="text-sm font-medium text-slate-400">{{ stat.name }}</dt>
						<component :is="stat.icon" :class="stat.iconClass" class="size-5" aria-hidden="true" />
					</div>
					<dd class="mt-3 text-3xl font-semibold tracking-tight text-white">{{ stat.value }}</dd>
					<p class="mt-1 text-xs text-slate-500">{{ stat.description }}</p>
				</div>
			</dl>

			<div class="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(20rem,0.7fr)]">
				<section class="min-w-0 overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-white/10">
					<div class="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-6">
						<div>
							<h2 class="text-sm font-semibold text-white">Latest errors</h2>
							<p class="mt-1 text-xs text-slate-500">The newest error found in each log file.</p>
						</div>
						<NuxtLink to="/logs?status=errors" class="text-xs font-semibold text-indigo-400 hover:text-indigo-300">View error logs</NuxtLink>
					</div>

					<ul v-if="latestErrors.length" role="list" class="divide-y divide-white/10">
						<li v-for="item in latestErrors" :key="item.file.name" class="group px-5 py-4 transition hover:bg-white/[0.025] sm:px-6">
							<div class="flex items-start gap-3">
								<span class="mt-1.5 size-2 shrink-0 rounded-full bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.45)]" />
								<div class="min-w-0 flex-1">
									<div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
										<NuxtLink :to="logEntryLink(item.file.name, item.error.lineNumber)" class="font-semibold text-slate-300 hover:text-white">{{ item.file.name }}</NuxtLink>
										<span>#{{ item.error.lineNumber }}</span>
										<span v-if="item.error.timestamp">{{ formatTimestamp(item.error.timestamp) }}</span>
									</div>
									<p class="mt-2 line-clamp-2 text-sm leading-6 text-slate-200">{{ item.error.message }}</p>
									<div v-if="item.error.tracyLinks.length" class="mt-2 flex flex-wrap gap-2">
										<template v-for="link in item.error.tracyLinks" :key="link.file">
											<NuxtLink v-if="link.available" :to="`/tracy/${encodeURIComponent(link.file)}`" class="inline-flex items-center gap-1 rounded-md bg-rose-500/10 px-2 py-1 text-xs font-medium text-rose-300 ring-1 ring-rose-400/20 hover:bg-rose-500/15">
												<BugAntIcon class="size-3.5" aria-hidden="true" /> Tracy
											</NuxtLink>
											<span v-else class="rounded-md bg-white/5 px-2 py-1 text-xs text-slate-500 ring-1 ring-white/10">Tracy unavailable</span>
										</template>
									</div>
								</div>
								<ChevronRightIcon class="mt-1 size-4 shrink-0 text-slate-600 transition group-hover:text-slate-400" aria-hidden="true" />
							</div>
						</li>
					</ul>
					<div v-else class="px-6 py-14 text-center">
						<CheckCircleIcon class="mx-auto size-8 text-emerald-400" aria-hidden="true" />
						<p class="mt-3 text-sm font-semibold text-white">No errors found</p>
						<p class="mt-1 text-xs text-slate-500">The available log files contain no error-level entries.</p>
					</div>
				</section>

				<div class="min-w-0 space-y-6">
					<section class="min-w-0 overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-white/10">
						<div class="border-b border-white/10 px-5 py-4">
							<h2 class="text-sm font-semibold text-white">Recently updated</h2>
						</div>
						<ul role="list" class="divide-y divide-white/10">
							<li v-for="file in recentLogs" :key="file.name">
								<NuxtLink :to="`/logs/${encodeURIComponent(file.name)}`" class="flex items-center gap-3 px-5 py-3.5 transition hover:bg-white/[0.025]">
									<DocumentTextIcon class="size-5 shrink-0 text-sky-400" aria-hidden="true" />
									<div class="min-w-0 flex-1">
										<p class="truncate text-sm font-medium text-slate-200">{{ file.name }}</p>
										<p class="mt-0.5 truncate text-xs text-slate-500">{{ formatTimestamp(file.latestEntryAt ?? file.modifiedAt) }} · {{ file.entryCount ?? 0 }} entries</p>
									</div>
								</NuxtLink>
							</li>
						</ul>
					</section>

					<section class="min-w-0 overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-white/10">
						<div class="flex items-center justify-between border-b border-white/10 px-5 py-4">
							<h2 class="text-sm font-semibold text-white">Recent Tracy</h2>
							<NuxtLink to="/tracy" class="text-xs font-semibold text-indigo-400 hover:text-indigo-300">View all</NuxtLink>
						</div>
						<ul role="list" class="divide-y divide-white/10">
							<li v-for="file in recentTracy" :key="file.name">
								<NuxtLink :to="`/tracy/${encodeURIComponent(file.name)}`" class="flex items-start gap-3 px-5 py-3.5 transition hover:bg-white/[0.025]">
									<BugAntIcon class="mt-0.5 size-5 shrink-0 text-rose-400" aria-hidden="true" />
									<div class="min-w-0">
										<p class="truncate text-sm font-medium text-slate-200">{{ file.name }}</p>
										<p class="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{{ file.tracyTitle || 'Untitled Tracy snapshot' }}</p>
									</div>
								</NuxtLink>
							</li>
						</ul>
					</section>
				</div>
			</div>
		</template>
	</section>
</template>

<script setup lang="ts">
import { ArrowPathIcon, BugAntIcon, ChartBarSquareIcon, CheckCircleIcon, DocumentTextIcon, ExclamationTriangleIcon } from '@heroicons/vue/24/outline'
import { ChevronRightIcon } from '@heroicons/vue/20/solid'
import type { FileSummary } from '../types/api'

const { data, pending, error, refresh } = await useFetch<{ files: FileSummary[] }>('/api/files', {
	query: { kind: 'all' },
})

const files = computed(() => data.value?.files ?? [])
const logFiles = computed(() => files.value.filter((file) => file.kind === 'log'))
const tracyFiles = computed(() => files.value.filter((file) => file.kind === 'tracyHtml'))
const totalEntries = computed(() => logFiles.value.reduce((sum, file) => sum + (file.entryCount ?? 0), 0))
const totalErrors = computed(() => logFiles.value.reduce((sum, file) => sum + errorCount(file), 0))

const stats = computed(() => [
	{ name: 'Log files', value: logFiles.value.length.toLocaleString('en'), description: 'Available application logs', icon: DocumentTextIcon, iconClass: 'text-sky-400' },
	{ name: 'Parsed entries', value: totalEntries.value.toLocaleString('en'), description: 'Across all log files', icon: ChartBarSquareIcon, iconClass: 'text-indigo-400' },
	{ name: 'Errors', value: totalErrors.value.toLocaleString('en'), description: 'Error-level entries', icon: ExclamationTriangleIcon, iconClass: 'text-rose-400' },
	{ name: 'Tracy snapshots', value: tracyFiles.value.length.toLocaleString('en'), description: 'Available diagnostics', icon: BugAntIcon, iconClass: 'text-amber-400' },
])

const latestErrors = computed(() => logFiles.value
	.filter((file): file is FileSummary & { latestError: NonNullable<FileSummary['latestError']> } => Boolean(file.latestError))
	.map((file) => ({ file, error: file.latestError }))
	.sort((first, second) => Date.parse(second.error.timestamp ?? '') - Date.parse(first.error.timestamp ?? '')))
const recentLogs = computed(() => logFiles.value.slice(0, 5))
const recentTracy = computed(() => tracyFiles.value.slice(0, 3))

function errorCount(file: FileSummary) {
	return ['ERROR', 'CRITICAL', 'ALERT', 'EMERGENCY'].reduce((sum, level) => sum + (file.levelCounts?.[level] ?? 0), 0)
}

function logEntryLink(fileName: string, lineNumber: number) {
	return { path: `/logs/${encodeURIComponent(fileName)}`, query: { line: String(lineNumber) } }
}

function formatTimestamp(value: string) {
	return new Intl.DateTimeFormat('en-GB', {
		dateStyle: 'medium',
		timeStyle: 'short',
	}).format(new Date(value))
}
</script>
