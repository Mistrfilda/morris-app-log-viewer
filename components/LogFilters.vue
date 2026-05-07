<template>
	<form class="mt-6 overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200" @submit.prevent="submitFilters">
		<div class="border-b border-slate-100 bg-slate-50/70 px-5 py-4 sm:px-6">
			<p class="text-sm font-semibold text-slate-950">Filter log entries</p>
			<p class="mt-1 text-xs text-slate-500">Search text, severity level, and timestamp range are applied server-side.</p>
		</div>

		<div class="grid gap-4 p-5 md:grid-cols-5 sm:p-6">
			<div class="md:col-span-2">
				<label for="log-search" class="block text-sm/6 font-semibold text-slate-900">Search</label>
				<div class="mt-2 grid grid-cols-1">
					<input id="log-search" v-model="localFilters.q" type="search" name="q" class="col-start-1 row-start-1 block w-full rounded-xl bg-white py-2.5 pr-3 pl-10 text-base text-slate-900 shadow-xs outline-1 -outline-offset-1 outline-slate-300 placeholder:text-slate-400 focus:outline-2 focus:-outline-offset-2 focus:outline-indigo-600 sm:pl-9 sm:text-sm/6" placeholder="Gemini, requestId, error…" />
					<MagnifyingGlassIcon class="pointer-events-none col-start-1 row-start-1 ml-3 size-5 self-center text-slate-400 sm:size-4" aria-hidden="true" />
				</div>
			</div>

			<div>
				<label for="log-level" class="block text-sm/6 font-semibold text-slate-900">Level</label>
				<select id="log-level" v-model="localFilters.level" name="level" class="mt-2 block w-full rounded-xl bg-white py-2.5 pr-8 pl-3 text-base text-slate-900 shadow-xs outline-1 -outline-offset-1 outline-slate-300 focus:outline-2 focus:-outline-offset-2 focus:outline-indigo-600 sm:text-sm/6">
					<option value="">All levels</option>
					<option v-for="level in levels" :key="level" :value="level">{{ level }}</option>
				</select>
			</div>

			<div>
				<label for="log-from" class="block text-sm/6 font-semibold text-slate-900">From</label>
				<input id="log-from" v-model="localFilters.from" type="datetime-local" name="from" class="mt-2 block w-full rounded-xl bg-white py-2.5 pr-3 pl-3 text-base text-slate-900 shadow-xs outline-1 -outline-offset-1 outline-slate-300 focus:outline-2 focus:-outline-offset-2 focus:outline-indigo-600 sm:text-sm/6" />
			</div>

			<div>
				<label for="log-to" class="block text-sm/6 font-semibold text-slate-900">To</label>
				<input id="log-to" v-model="localFilters.to" type="datetime-local" name="to" class="mt-2 block w-full rounded-xl bg-white py-2.5 pr-3 pl-3 text-base text-slate-900 shadow-xs outline-1 -outline-offset-1 outline-slate-300 focus:outline-2 focus:-outline-offset-2 focus:outline-indigo-600 sm:text-sm/6" />
			</div>

			<div class="flex items-end gap-3 md:col-span-5">
				<button type="submit" class="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600">Apply filters</button>
				<button type="button" class="rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-xs ring-1 ring-slate-300 ring-inset transition hover:bg-slate-50" @click="clearFilters">Clear</button>
			</div>
		</div>
	</form>
</template>

<script setup lang="ts">
import { MagnifyingGlassIcon } from '@heroicons/vue/16/solid'

export interface LogFilterState {
	q: string
	level: string
	from: string
	to: string
}

const props = defineProps<{
	levels: string[]
	modelValue: LogFilterState
}>()

const emit = defineEmits<{
	'update:modelValue': [value: LogFilterState]
	submit: [value: LogFilterState]
}>()

const localFilters = reactive<LogFilterState>({ ...props.modelValue })

watch(
	() => props.modelValue,
	(value) => Object.assign(localFilters, value),
)

function submitFilters() {
	const filters = { ...localFilters }

	emit('update:modelValue', filters)
	emit('submit', filters)
}

function clearFilters() {
	Object.assign(localFilters, { q: '', level: '', from: '', to: '' })
	submitFilters()
}
</script>