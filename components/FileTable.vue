<template>
	<div class="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-blue-100">
		<div class="overflow-x-auto">
			<div class="inline-block min-w-full align-middle">
				<table class="min-w-full divide-y divide-blue-100">
					<thead class="bg-blue-50/80">
						<tr>
							<th scope="col" class="py-4 pr-3 pl-6 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Name</th>
							<th scope="col" class="px-3 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Modified</th>
							<th scope="col" class="px-3 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Size</th>
							<th scope="col" class="px-3 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Levels</th>
							<th scope="col" class="py-4 pr-6 pl-3"><span class="sr-only">Open</span></th>
						</tr>
					</thead>
					<tbody class="divide-y divide-slate-100 bg-white">
						<tr v-for="file in pagedFiles" :key="file.name" class="transition hover:bg-blue-50/50">
							<td class="py-5 pr-3 pl-6 text-sm font-medium whitespace-nowrap text-slate-950">
								<div class="flex items-center gap-3">
									<div class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
										<DocumentTextIcon class="size-5" aria-hidden="true" />
									</div>
									<div>
										<p>{{ file.name }}</p>
										<p class="mt-0.5 text-xs font-normal text-slate-500">{{ entryCount(file).toLocaleString('en') }} parsed entries</p>
									</div>
								</div>
							</td>
							<td class="px-3 py-5 text-sm whitespace-nowrap text-slate-500">{{ formatDate(file.modifiedAt) }}</td>
							<td class="px-3 py-5 text-sm whitespace-nowrap text-slate-500">{{ formatBytes(file.sizeBytes) }}</td>
							<td class="px-3 py-5 text-sm text-slate-500">
								<div class="flex flex-wrap gap-1.5">
									<span v-for="(count, level) in file.levelCounts" :key="level" :class="levelClass(String(level))">
										{{ level }} {{ count }}
									</span>
									<span v-if="!file.levelCounts || Object.keys(file.levelCounts).length === 0" class="text-slate-400">—</span>
								</div>
							</td>
							<td class="py-5 pr-6 pl-3 text-right text-sm whitespace-nowrap">
								<NuxtLink :to="`/logs/${encodeURIComponent(file.name)}`" class="inline-flex items-center rounded-full bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-600">
									Open<span class="sr-only">, {{ file.name }}</span>
								</NuxtLink>
							</td>
						</tr>
						<tr v-if="files.length === 0">
							<td colspan="5" class="px-6 py-12 text-center text-sm text-slate-500">No log files found in `LOG_DIRECTORY`.</td>
						</tr>
					</tbody>
				</table>
			</div>
		</div>
		<PaginationControls :page="page" :page-size="pageSize" :total-items="files.length" @change="page = $event" />
	</div>
</template>

<script setup lang="ts">
import { DocumentTextIcon } from '@heroicons/vue/24/outline'
import type { FileSummary } from '../types/api'

const props = defineProps<{
	files: FileSummary[]
}>()

const pageSize = 20
const page = ref(1)
const pagedFiles = computed(() => props.files.slice((page.value - 1) * pageSize, page.value * pageSize))

watch(() => props.files, () => {
	page.value = 1
})

function formatBytes(bytes: number) {
	return new Intl.NumberFormat('en', {
		maximumFractionDigits: 1,
		style: 'unit',
		unit: 'kilobyte',
	}).format(bytes / 1024)
}

function formatDate(value: string) {
	return new Intl.DateTimeFormat('cs-CZ', {
		dateStyle: 'medium',
		timeStyle: 'short',
	}).format(new Date(value))
}

function entryCount(file: FileSummary) {
	return Object.values(file.levelCounts ?? {}).reduce((sum, count) => sum + count, 0)
}

function levelClass(level: string) {
	const baseClass = 'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset'

	if (level === 'ERROR' || level === 'CRITICAL') {
		return `${baseClass} bg-red-50 text-red-700 ring-red-600/10`
	}

	if (level === 'WARNING') {
		return `${baseClass} bg-amber-50 text-amber-700 ring-amber-600/20`
	}

	if (level === 'INFO') {
		return `${baseClass} bg-emerald-50 text-emerald-700 ring-emerald-600/10`
	}

	return `${baseClass} bg-blue-50 text-blue-700 ring-blue-700/10`
}
</script>