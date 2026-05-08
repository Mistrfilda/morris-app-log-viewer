<template>
	<div class="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-rose-100">
		<div class="overflow-x-auto">
			<div class="inline-block min-w-full align-middle">
				<table class="min-w-full divide-y divide-rose-100">
					<thead class="bg-rose-50/80">
						<tr>
							<th scope="col" class="py-4 pr-3 pl-6 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Name</th>
							<th scope="col" class="px-3 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Title</th>
							<th scope="col" class="px-3 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Inferred date</th>
							<th scope="col" class="px-3 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Modified</th>
							<th scope="col" class="px-3 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Size</th>
							<th scope="col" class="py-4 pr-6 pl-3"><span class="sr-only">Open</span></th>
						</tr>
					</thead>
					<tbody class="divide-y divide-slate-100 bg-white">
						<tr v-for="file in pagedFiles" :key="file.name" class="transition hover:bg-rose-50/50">
							<td class="py-5 pr-3 pl-6 text-sm font-medium whitespace-nowrap text-slate-950">
								<div class="flex items-center gap-3">
									<div class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-rose-100">
										<BugAntIcon class="size-5" aria-hidden="true" />
									</div>
									<div>
										<p>{{ file.name }}</p>
										<p class="mt-0.5 text-xs font-normal text-slate-500">Sandbox preview available</p>
									</div>
								</div>
							</td>
							<td class="max-w-xl px-3 py-5 text-sm text-slate-600">
								<p class="line-clamp-2">{{ file.tracyTitle || 'Untitled Tracy snapshot' }}</p>
							</td>
							<td class="px-3 py-5 text-sm whitespace-nowrap text-slate-500">{{ file.inferredDate || '—' }}</td>
							<td class="px-3 py-5 text-sm whitespace-nowrap text-slate-500">{{ formatDate(file.modifiedAt) }}</td>
							<td class="px-3 py-5 text-sm whitespace-nowrap text-slate-500">{{ formatBytes(file.sizeBytes) }}</td>
							<td class="py-5 pr-6 pl-3 text-right text-sm whitespace-nowrap">
								<NuxtLink :to="`/tracy/${encodeURIComponent(file.name)}`" class="inline-flex items-center rounded-full bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-600">
									Open<span class="sr-only">, {{ file.name }}</span>
								</NuxtLink>
							</td>
						</tr>
						<tr v-if="files.length === 0">
							<td colspan="6" class="px-6 py-12 text-center text-sm text-slate-500">No Tracy snapshots found in `LOG_DIRECTORY`.</td>
						</tr>
					</tbody>
				</table>
			</div>
		</div>
		<PaginationControls :page="page" :page-size="pageSize" :total-items="files.length" @change="page = $event" />
	</div>
</template>

<script setup lang="ts">
import { BugAntIcon } from '@heroicons/vue/24/outline'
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
</script>