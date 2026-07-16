<template>
	<TransitionRoot :show="open" as="template" appear @after-leave="query = ''">
		<Dialog class="relative z-50" @close="$emit('close')">
			<TransitionChild as="template" enter="ease-out duration-200" enter-from="opacity-0" enter-to="opacity-100" leave="ease-in duration-150" leave-from="opacity-100" leave-to="opacity-0">
				<div class="fixed inset-0 bg-slate-950/80 backdrop-blur-sm" />
			</TransitionChild>

			<div class="fixed inset-0 overflow-y-auto p-4 pt-[12vh] sm:p-6 sm:pt-[15vh]">
				<TransitionChild as="template" enter="ease-out duration-200" enter-from="scale-95 opacity-0" enter-to="scale-100 opacity-100" leave="ease-in duration-150" leave-from="scale-100 opacity-100" leave-to="scale-95 opacity-0">
					<DialogPanel class="mx-auto max-w-2xl overflow-hidden rounded-2xl bg-slate-900 shadow-2xl ring-1 ring-white/10">
						<Combobox @update:model-value="navigateToFile">
							<div class="grid grid-cols-1 border-b border-white/10">
								<ComboboxInput
									class="col-start-1 row-start-1 h-14 w-full bg-transparent pr-14 pl-12 text-base text-white outline-none placeholder:text-slate-500"
									placeholder="Search log files and Tracy snapshots…"
									@change="query = $event.target.value"
								/>
								<MagnifyingGlassIcon class="pointer-events-none col-start-1 row-start-1 ml-4 size-5 self-center text-slate-500" aria-hidden="true" />
								<kbd class="col-start-1 row-start-1 mr-4 self-center justify-self-end rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-xs text-slate-500">Esc</kbd>
							</div>

							<ComboboxOptions v-if="filteredFiles.length" static class="max-h-96 scroll-py-3 overflow-y-auto p-2">
								<div v-for="group in groupedFiles" :key="group.name" class="mt-2 first:mt-0">
									<p class="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-slate-500">{{ group.name }}</p>
									<ComboboxOption v-for="file in group.files" :key="file.name" v-slot="{ active }" :value="file" as="template">
										<li :class="[active ? 'bg-indigo-500/15 text-white' : 'text-slate-300', 'flex cursor-default items-center gap-3 rounded-xl px-3 py-3']">
											<component :is="file.kind === 'log' ? DocumentTextIcon : BugAntIcon" :class="file.kind === 'log' ? 'text-sky-400' : 'text-rose-400'" class="size-5 shrink-0" aria-hidden="true" />
											<div class="min-w-0 flex-1">
												<p class="truncate text-sm font-medium">{{ file.name }}</p>
												<p v-if="file.tracyTitle" class="mt-0.5 truncate text-xs text-slate-500">{{ file.tracyTitle }}</p>
											</div>
											<ChevronRightIcon v-if="active" class="size-4 shrink-0 text-slate-500" aria-hidden="true" />
										</li>
									</ComboboxOption>
								</div>
							</ComboboxOptions>

							<div v-else-if="status === 'pending'" class="px-6 py-14 text-center text-sm text-slate-400">Loading files…</div>
							<div v-else class="px-6 py-14 text-center">
								<DocumentMagnifyingGlassIcon class="mx-auto size-7 text-slate-600" aria-hidden="true" />
								<p class="mt-3 text-sm font-semibold text-white">No files found</p>
								<p class="mt-1 text-xs text-slate-500">Try another file name or Tracy title.</p>
							</div>
						</Combobox>
					</DialogPanel>
				</TransitionChild>
			</div>
		</Dialog>
	</TransitionRoot>
</template>

<script setup lang="ts">
import {
	Combobox,
	ComboboxInput,
	ComboboxOption,
	ComboboxOptions,
	Dialog,
	DialogPanel,
	TransitionChild,
	TransitionRoot,
} from '@headlessui/vue'
import { ChevronRightIcon, MagnifyingGlassIcon } from '@heroicons/vue/20/solid'
import { BugAntIcon, DocumentMagnifyingGlassIcon, DocumentTextIcon } from '@heroicons/vue/24/outline'
import type { FileSummary } from '../types/api'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()
const router = useRouter()
const query = ref('')
const { data, status, execute } = await useLazyFetch<{ files: FileSummary[] }>('/api/files', {
	query: { kind: 'all' },
	immediate: false,
})

watch(() => props.open, (open) => {
	if (open && status.value === 'idle') {
		void execute()
	}
})

const filteredFiles = computed(() => {
	const files = data.value?.files ?? []
	const normalizedQuery = query.value.trim().toLowerCase()

	if (!normalizedQuery) {
		return files.slice(0, 12)
	}

	return files.filter((file) => `${file.name} ${file.tracyTitle ?? ''}`.toLowerCase().includes(normalizedQuery)).slice(0, 20)
})

const groupedFiles = computed(() => [
	{ name: 'Logs', files: filteredFiles.value.filter((file) => file.kind === 'log') },
	{ name: 'Tracy snapshots', files: filteredFiles.value.filter((file) => file.kind === 'tracyHtml') },
].filter((group) => group.files.length > 0))

async function navigateToFile(file: FileSummary | null) {
	if (!file) {
		return
	}

	emit('close')
	await router.push(file.kind === 'log'
		? `/logs/${encodeURIComponent(file.name)}`
		: `/tracy/${encodeURIComponent(file.name)}`)
}
</script>
