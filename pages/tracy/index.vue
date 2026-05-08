<template>
	<section class="space-y-8">
		<div class="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-rose-100">
			<div class="bg-gradient-to-r from-rose-100 via-red-50 to-orange-100 p-6 sm:p-8">
				<div class="sm:flex sm:items-end sm:justify-between">
					<div>
						<p class="text-sm font-semibold uppercase tracking-wide text-rose-600">Exception snapshots</p>
						<h2 class="mt-2 text-2xl font-bold tracking-tight text-slate-950">Tracy snapshots</h2>
						<p class="mt-2 max-w-2xl text-sm/6 text-slate-600">A list of Tracy `.html` snapshots from `LOG_DIRECTORY` with extracted error titles and safe preview links.</p>
					</div>
					<div class="mt-5 rounded-2xl bg-white/85 px-4 py-3 text-sm text-slate-600 shadow-xs ring-1 ring-rose-100 sm:mt-0">
						<span class="font-semibold text-slate-950">{{ tracyFiles.length }}</span> snapshots · <span class="font-semibold text-slate-950">{{ formatBytes(totalSizeBytes) }}</span>
					</div>
				</div>

				<dl class="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
					<div v-for="stat in stats" :key="stat.name" class="rounded-2xl bg-white/90 px-5 py-4 shadow-xs ring-1 ring-rose-100">
						<dt class="text-sm font-medium text-slate-500">{{ stat.name }}</dt>
						<dd class="mt-1 text-2xl font-bold tracking-tight text-slate-950">{{ stat.value }}</dd>
					</div>
				</dl>
			</div>
		</div>

		<p v-if="pending" class="rounded-2xl bg-white p-6 text-sm text-slate-600 shadow-sm ring-1 ring-slate-200">Loading Tracy snapshots…</p>
		<p v-else-if="error" class="rounded-2xl bg-red-50 p-6 text-sm font-medium text-red-700 ring-1 ring-red-100">Failed to load Tracy snapshots.</p>
		<TracyFileTable v-else :files="tracyFiles" />
	</section>
</template>

<script setup lang="ts">
import type { FileSummary } from '../../types/api'

const { data, pending, error } = await useFetch<{ files: FileSummary[] }>('/api/tracy')

const tracyFiles = computed(() => data.value?.files ?? [])
const totalSizeBytes = computed(() => tracyFiles.value.reduce((sum, file) => sum + file.sizeBytes, 0))
const titledFiles = computed(() => tracyFiles.value.filter((file) => file.tracyTitle).length)

const stats = computed(() => [
	{ name: 'Snapshots', value: tracyFiles.value.length.toLocaleString('en') },
	{ name: 'With title', value: titledFiles.value.toLocaleString('en') },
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