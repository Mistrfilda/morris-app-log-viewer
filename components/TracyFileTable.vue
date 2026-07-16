<template>
	<div class="overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-white/10">
		<div class="hidden overflow-x-auto sm:block">
			<table class="min-w-full divide-y divide-white/10">
				<thead class="bg-white/[0.025]">
					<tr>
						<th v-for="column in columns" :key="column.key" scope="col" :aria-sort="sort === column.key ? (direction === 'asc' ? 'ascending' : 'descending') : 'none'" class="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
							<button type="button" class="group inline-flex items-center gap-1.5 hover:text-slate-300" @click="$emit('sort', column.key)">
								{{ column.label }}
								<ChevronDownIcon :class="sort === column.key ? [direction === 'asc' ? 'rotate-180' : '', 'text-indigo-400'] : 'text-slate-700 group-hover:text-slate-500'" class="size-4 transition" aria-hidden="true" />
							</button>
						</th>
						<th scope="col" class="py-3.5 pr-5 pl-3"><span class="sr-only">Open</span></th>
					</tr>
				</thead>
				<tbody class="divide-y divide-white/10">
					<tr v-for="file in pagedFiles" :key="file.name" class="group transition hover:bg-white/[0.025]">
						<td class="py-4 pr-3 pl-5 text-sm">
							<div class="flex items-center gap-3">
								<div class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-rose-400/10 text-rose-400 ring-1 ring-rose-400/15">
									<BugAntIcon class="size-5" aria-hidden="true" />
								</div>
								<NuxtLink :to="`/tracy/${encodeURIComponent(file.name)}`" class="font-semibold text-slate-200 group-hover:text-white">{{ file.name }}</NuxtLink>
							</div>
						</td>
						<td class="max-w-lg px-4 py-4 text-sm text-slate-400"><p class="line-clamp-2">{{ file.tracyTitle || 'Untitled Tracy snapshot' }}</p></td>
						<td class="px-4 py-4 text-sm whitespace-nowrap text-slate-400">{{ file.inferredDate || '—' }}</td>
						<td class="px-4 py-4 text-sm whitespace-nowrap text-slate-400">{{ formatDate(file.modifiedAt) }}</td>
						<td class="px-4 py-4 text-sm whitespace-nowrap text-slate-400">{{ formatBytes(file.sizeBytes) }}</td>
						<td class="py-4 pr-5 pl-3 text-right">
							<NuxtLink :to="`/tracy/${encodeURIComponent(file.name)}`" class="inline-flex rounded-lg bg-white/5 p-2 text-slate-400 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white">
								<span class="sr-only">Open {{ file.name }}</span>
								<ChevronRightIcon class="size-4" aria-hidden="true" />
							</NuxtLink>
						</td>
					</tr>
				</tbody>
			</table>
		</div>

		<ul role="list" class="divide-y divide-white/10 sm:hidden">
			<li v-for="file in pagedFiles" :key="file.name">
				<NuxtLink :to="`/tracy/${encodeURIComponent(file.name)}`" class="flex items-start gap-3 px-4 py-4 transition hover:bg-white/[0.025]">
					<div class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-rose-400/10 text-rose-400 ring-1 ring-rose-400/15">
						<BugAntIcon class="size-5" aria-hidden="true" />
					</div>
					<div class="min-w-0 flex-1">
						<p class="break-words text-sm font-semibold text-slate-200">{{ file.name }}</p>
						<p class="mt-1 line-clamp-2 text-xs leading-5 text-slate-400">{{ file.tracyTitle || 'Untitled Tracy snapshot' }}</p>
						<p class="mt-2 text-xs text-slate-600">{{ formatDate(file.modifiedAt) }} · {{ formatBytes(file.sizeBytes) }}</p>
					</div>
					<ChevronRightIcon class="mt-1 size-4 shrink-0 text-slate-600" aria-hidden="true" />
				</NuxtLink>
			</li>
		</ul>

		<div v-if="files.length === 0" class="px-6 py-14 text-center">
			<DocumentMagnifyingGlassIcon class="mx-auto size-8 text-slate-600" aria-hidden="true" />
			<p class="mt-3 text-sm font-semibold text-white">No Tracy snapshots found</p>
			<p class="mt-1 text-xs text-slate-500">Adjust the current search.</p>
		</div>

		<PaginationControls :page="page" :page-size="pageSize" :total-items="files.length" @change="page = $event" />
	</div>
</template>

<script setup lang="ts">
import { ChevronDownIcon, ChevronRightIcon } from '@heroicons/vue/20/solid'
import { BugAntIcon, DocumentMagnifyingGlassIcon } from '@heroicons/vue/24/outline'
import type { FileSummary } from '../types/api'

export type TracyFileSort = 'name' | 'title' | 'date' | 'modified' | 'size'

const props = defineProps<{
	files: FileSummary[]
	sort: TracyFileSort
	direction: 'asc' | 'desc'
}>()

defineEmits<{ sort: [key: TracyFileSort] }>()

const columns: Array<{ key: TracyFileSort, label: string }> = [
	{ key: 'name', label: 'File' },
	{ key: 'title', label: 'Title' },
	{ key: 'date', label: 'Inferred date' },
	{ key: 'modified', label: 'Modified' },
	{ key: 'size', label: 'Size' },
]
const pageSize = 20
const page = ref(1)
const pagedFiles = computed(() => props.files.slice((page.value - 1) * pageSize, page.value * pageSize))

watch(() => props.files, () => {
	page.value = 1
})

function formatBytes(bytes: number) {
	return new Intl.NumberFormat('en', { maximumFractionDigits: 1, style: 'unit', unit: 'kilobyte' }).format(bytes / 1024)
}

function formatDate(value: string) {
	return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}
</script>
