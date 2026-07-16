<template>
	<nav v-if="pageCount > 1" class="flex items-center justify-between border-t border-white/10 bg-white/[0.015] px-4 py-3 text-sm sm:px-5" aria-label="Pagination">
		<p class="text-xs text-slate-500 sm:text-sm">
			Showing
			<span class="font-semibold text-slate-200">{{ firstItem }}</span>
			to
			<span class="font-semibold text-slate-200">{{ lastItem }}</span>
			of
			<span class="font-semibold text-slate-200">{{ totalItems }}</span>
		</p>

		<div class="flex gap-2">
			<button
				type="button"
				class="rounded-lg bg-white/5 px-3 py-2 text-xs font-semibold text-slate-300 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm"
				:disabled="page <= 1"
				@click="$emit('change', page - 1)"
			>
				Previous
			</button>
			<button
				type="button"
				class="rounded-lg bg-white/5 px-3 py-2 text-xs font-semibold text-slate-300 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm"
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
