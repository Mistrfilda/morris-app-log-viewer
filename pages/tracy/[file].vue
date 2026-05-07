<template>
	<section class="space-y-6">
		<div class="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
			<div class="bg-gradient-to-r from-slate-950 via-rose-950 to-amber-950 p-6 text-white sm:p-8">
				<NuxtLink to="/tracy" class="inline-flex items-center text-sm font-semibold text-rose-200 hover:text-white">← Back to Tracy snapshots</NuxtLink>

				<div class="mt-6 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
					<div>
						<p class="text-sm font-semibold uppercase tracking-wide text-rose-200">Sandbox preview</p>
						<h2 class="mt-2 break-words text-2xl font-bold tracking-tight text-white sm:text-3xl">{{ fileName }}</h2>
						<p v-if="data?.file.tracyTitle" class="mt-3 max-w-4xl text-sm/6 text-slate-300">{{ data.file.tracyTitle }}</p>
					</div>

					<div v-if="data" class="rounded-2xl bg-white/10 p-4 text-sm ring-1 ring-white/15">
						<p class="text-slate-300">Snapshot size</p>
						<p class="mt-1 text-2xl font-bold text-white">{{ formatBytes(data.file.sizeBytes) }}</p>
					</div>
				</div>
			</div>
		</div>

		<p v-if="pending" class="rounded-2xl bg-white p-6 text-sm text-slate-600 shadow-sm ring-1 ring-slate-200">Loading Tracy metadata…</p>
		<p v-else-if="error" class="rounded-2xl bg-red-50 p-6 text-sm font-medium text-red-700 ring-1 ring-red-100">Failed to load Tracy snapshot.</p>
		<div v-else class="space-y-4">
			<div class="rounded-3xl bg-amber-50 p-5 text-sm text-amber-900 shadow-sm ring-1 ring-amber-100 sm:flex sm:items-center sm:justify-between sm:gap-6">
				<div>
					<p class="font-semibold">Preview is sandboxed</p>
					<p class="mt-1 text-amber-800/80">Tracy HTML can contain sensitive diagnostic data, so it is rendered through a restricted endpoint.</p>
				</div>
				<a :href="rawUrl" target="_blank" rel="noreferrer" class="mt-4 inline-flex rounded-xl bg-amber-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-800 sm:mt-0">Open raw HTML fallback</a>
			</div>

			<div class="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
				<div class="border-b border-slate-100 bg-slate-50/70 px-5 py-4">
					<p class="text-sm font-semibold text-slate-950">Tracy HTML preview</p>
					<p class="mt-1 text-xs text-slate-500">Sandboxed iframe loaded from the safe raw endpoint.</p>
				</div>
				<iframe :src="rawUrl" sandbox="" title="Tracy HTML preview" class="h-[75vh] w-full bg-white" />
			</div>
		</div>
	</section>
</template>

<script setup lang="ts">
import type { FileSummary } from '../../types/api'

const route = useRoute()
const fileName = computed(() => String(route.params.file))
const rawUrl = computed(() => `/api/tracy/${encodeURIComponent(fileName.value)}/raw`)

const { data, pending, error } = await useFetch<{ file: FileSummary }>(() => `/api/tracy/${encodeURIComponent(fileName.value)}/meta`)

function formatBytes(bytes: number) {
	return new Intl.NumberFormat('en', {
		maximumFractionDigits: 1,
		style: 'unit',
		unit: 'kilobyte',
	}).format(bytes / 1024)
}
</script>