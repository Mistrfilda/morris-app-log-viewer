<template>
	<form class="rounded-2xl bg-slate-900 p-4 ring-1 ring-white/10" @submit.prevent="submitFilters">
		<div class="flex flex-col gap-4">
			<div class="flex flex-col gap-3 lg:flex-row lg:items-center">
				<div class="grid min-w-0 flex-1 grid-cols-1">
					<input id="log-search" v-model="localFilters.q" type="search" name="q" class="col-start-1 row-start-1 block w-full rounded-xl bg-white/5 py-2.5 pr-3 pl-10 text-sm text-white outline-none ring-1 ring-white/10 placeholder:text-slate-600 focus:ring-2 focus:ring-indigo-500" placeholder="Search messages, context, IDs…" />
					<MagnifyingGlassIcon class="pointer-events-none col-start-1 row-start-1 ml-3 size-4 self-center text-slate-500" aria-hidden="true" />
				</div>

				<div class="flex max-w-full overflow-x-auto rounded-xl bg-white/[0.025] p-1 ring-1 ring-white/10" aria-label="Severity filter">
					<button type="button" :class="!localFilters.level ? activeLevelClass : inactiveLevelClass" @click="selectLevel('')">All</button>
					<button v-for="level in levels" :key="level" type="button" :class="localFilters.level === level ? activeLevelClass : inactiveLevelClass" @click="selectLevel(level)">{{ level }}</button>
				</div>

				<button type="button" :class="showAdvanced ? 'bg-indigo-500/15 text-indigo-300 ring-indigo-400/20' : 'bg-white/5 text-slate-400 ring-white/10 hover:bg-white/10 hover:text-white'" class="inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ring-1 transition" @click="showAdvanced = !showAdvanced">
					<AdjustmentsHorizontalIcon class="size-4" aria-hidden="true" />
					Time range
				</button>

				<button type="submit" class="rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-950/50 transition hover:bg-indigo-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400">Apply</button>
			</div>

			<div v-if="showAdvanced" class="grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-2 lg:max-w-2xl">
				<label class="block text-xs font-medium text-slate-400">
					From
					<input v-model="localFilters.from" type="datetime-local" name="from" class="mt-2 block w-full rounded-xl bg-white/5 px-3 py-2.5 text-sm text-white outline-none ring-1 ring-white/10 focus:ring-2 focus:ring-indigo-500" />
				</label>
				<label class="block text-xs font-medium text-slate-400">
					To
					<input v-model="localFilters.to" type="datetime-local" name="to" class="mt-2 block w-full rounded-xl bg-white/5 px-3 py-2.5 text-sm text-white outline-none ring-1 ring-white/10 focus:ring-2 focus:ring-indigo-500" />
				</label>
			</div>

			<div v-if="hasFilters" class="flex items-center justify-between border-t border-white/10 pt-3 text-xs text-slate-500">
				<span>Active filters are stored in the URL.</span>
				<button type="button" class="font-semibold text-slate-300 hover:text-white" @click="clearFilters">Clear all</button>
			</div>
		</div>
	</form>
</template>

<script setup lang="ts">
import { MagnifyingGlassIcon } from '@heroicons/vue/20/solid'
import { AdjustmentsHorizontalIcon } from '@heroicons/vue/24/outline'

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
const showAdvanced = ref(Boolean(props.modelValue.from || props.modelValue.to))
const activeLevelClass = 'whitespace-nowrap rounded-lg bg-slate-700 px-3 py-2 text-xs font-semibold text-white shadow-sm'
const inactiveLevelClass = 'whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold text-slate-400 transition hover:text-white'
const hasFilters = computed(() => Boolean(localFilters.q || localFilters.level || localFilters.from || localFilters.to))

watch(() => props.modelValue, (value) => {
	Object.assign(localFilters, value)
	showAdvanced.value ||= Boolean(value.from || value.to)
})

function selectLevel(level: string) {
	localFilters.level = level
	submitFilters()
}

function submitFilters() {
	const filters = { ...localFilters }

	emit('update:modelValue', filters)
	emit('submit', filters)
}

function clearFilters() {
	Object.assign(localFilters, { q: '', level: '', from: '', to: '' })
	showAdvanced.value = false
	submitFilters()
}
</script>
