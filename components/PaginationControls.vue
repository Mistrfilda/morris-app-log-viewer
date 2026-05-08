<template>
	<nav v-if="pageCount > 1" class="flex items-center justify-between border-t border-slate-200 bg-white px-4 py-3 text-sm sm:px-6" aria-label="Pagination">
		<p class="text-slate-600">
			Showing
			<span class="font-semibold text-slate-950">{{ firstItem }}</span>
			to
			<span class="font-semibold text-slate-950">{{ lastItem }}</span>
			of
			<span class="font-semibold text-slate-950">{{ totalItems }}</span>
		</p>

		<div class="flex gap-2">
			<button
				type="button"
				class="rounded-xl bg-white px-3 py-2 font-semibold text-slate-700 shadow-xs ring-1 ring-slate-300 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
				:disabled="page <= 1"
				@click="$emit('change', page - 1)"
			>
				Previous
			</button>
			<button
				type="button"
				class="rounded-xl bg-white px-3 py-2 font-semibold text-slate-700 shadow-xs ring-1 ring-slate-300 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
				:disabled="page >= pageCount"
				@click="$emit('change', page + 1)"
			>
				Next
			</button>
		</div>
	</nav>
</template>

<script setup lang="ts">
const props = defineProps<{
	page: number
	pageSize: number
	totalItems: number
}>()

defineEmits<{
	change: [page: number]
}>()

const pageCount = computed(() => Math.ceil(props.totalItems / props.pageSize))
const firstItem = computed(() => Math.min((props.page - 1) * props.pageSize + 1, props.totalItems))
const lastItem = computed(() => Math.min(props.page * props.pageSize, props.totalItems))
</script>