<template>
	<section class="space-y-8">
		<div class="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
			<div class="bg-gradient-to-r from-indigo-50 via-white to-sky-50 p-6 sm:p-8">
				<div class="sm:flex sm:items-end sm:justify-between">
					<div>
						<p class="text-sm font-semibold uppercase tracking-wide text-indigo-600">Log overview</p>
						<h2 class="mt-2 text-2xl font-bold tracking-tight text-slate-950">Log files</h2>
						<p class="mt-2 max-w-2xl text-sm/6 text-slate-600">A browsable list of `.log` files from `LOG_DIRECTORY` including size, modification time, and parsed severity counts.</p>
					</div>
					<div class="mt-5 rounded-2xl bg-white/80 px-4 py-3 text-sm text-slate-600 shadow-xs ring-1 ring-slate-200 sm:mt-0">
						<span class="font-semibold text-slate-950">{{ logFiles.length }}</span> files · <span class="font-semibold text-slate-950">{{ formatBytes(totalSizeBytes) }}</span>
					</div>
				</div>

				<dl class="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
					<div v-for="stat in stats" :key="stat.name" class="rounded-2xl bg-white/85 px-5 py-4 shadow-xs ring-1 ring-slate-200">
						<dt class="text-sm font-medium text-slate-500">{{ stat.name }}</dt>
						<dd class="mt-1 text-2xl font-bold tracking-tight text-slate-950">{{ stat.value }}</dd>
					</div>
				</dl>
			</div>
		</div>

		<p v-if="pending" class="rounded-2xl bg-white p-6 text-sm text-slate-600 shadow-sm ring-1 ring-slate-200">Loading log files…</p>
		<p v-else-if="error" class="rounded-2xl bg-red-50 p-6 text-sm font-medium text-red-700 ring-1 ring-red-100">Failed to load log files.</p>
		<FileTable v-else :files="logFiles" />
	</section>
</template>

<script setup lang="ts">
import type { FileSummary } from '../../types/api'

const { data, pending, error } = await useFetch<{ files: FileSummary[] }>('/api/files', {
	query: { kind: 'log' },
})

const logFiles = computed(() => data.value?.files ?? [])
const totalSizeBytes = computed(() => logFiles.value.reduce((sum, file) => sum + file.sizeBytes, 0))
const totalLogEntries = computed(() => logFiles.value.reduce((sum, file) => sum + Object.values(file.levelCounts ?? {}).reduce((levelSum, count) => levelSum + count, 0), 0))
const errorFiles = computed(() => logFiles.value.filter((file) => (file.levelCounts?.ERROR ?? 0) > 0 || (file.levelCounts?.CRITICAL ?? 0) > 0).length)

const stats = computed(() => [
	{ name: 'Parsed entries', value: totalLogEntries.value.toLocaleString('en') },
	{ name: 'Files with errors', value: errorFiles.value.toLocaleString('en') },
	{ name: 'Total size', value: formatBytes(totalSizeBytes.value) },
])

function formatBytes(bytes: number) {
	return new Intl.NumberFormat('en', {
		maximumFractionDigits: 1,
		style: 'unit',
		unit: 'kilobyte',
	}).format(bytes / 1024)
}
</script>