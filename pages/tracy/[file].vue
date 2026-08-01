<template>
	<section class="mx-auto max-w-[96rem] space-y-5">
		<header class="rounded-2xl bg-slate-900 p-5 ring-1 ring-white/10 sm:p-6">
			<NuxtLink :to="backLink" class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-white">
				<ArrowLeftIcon class="size-3.5" aria-hidden="true" /> {{ backLabel }}
			</NuxtLink>

			<div class="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
				<div class="flex min-w-0 items-start gap-3">
					<div class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-400/10 text-rose-400 ring-1 ring-rose-400/15">
						<BugAntIcon class="size-5" aria-hidden="true" />
					</div>
					<div class="min-w-0">
						<p class="text-xs font-semibold uppercase tracking-wider text-rose-400">Sandboxed diagnostic</p>
						<h1 class="mt-1 break-words text-xl font-bold tracking-tight text-white sm:text-2xl">{{ fileName }}</h1>
						<p v-if="data?.file.tracyTitle" class="mt-2 max-w-4xl text-sm leading-6 text-slate-400">{{ data.file.tracyTitle }}</p>
					</div>
				</div>

				<div v-if="data" class="flex flex-wrap items-center justify-end gap-2">
					<div class="rounded-xl bg-white/[0.025] px-3 py-2 text-right ring-1 ring-white/10">
						<p class="text-[10px] uppercase tracking-wider text-slate-600">Snapshot size</p>
						<p class="mt-0.5 text-sm font-semibold text-white">{{ formatBytes(data.file.sizeBytes) }}</p>
					</div>
					<a v-if="data.markdown" :href="markdownUrl" target="_blank" rel="noreferrer" class="inline-flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2.5 text-xs font-semibold text-slate-300 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white">
						<DocumentTextIcon class="size-4" aria-hidden="true" /> Open Markdown
					</a>
					<a v-if="data.markdown" :href="markdownDownloadUrl" download class="inline-flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2.5 text-xs font-semibold text-slate-300 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white">
						<ArrowDownTrayIcon class="size-4" aria-hidden="true" /> Download .md
					</a>
					<a :href="rawUrl" target="_blank" rel="noreferrer" class="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-3 py-2.5 text-xs font-semibold text-white shadow-sm shadow-rose-950/40 transition hover:bg-rose-400">
						<ArrowTopRightOnSquareIcon class="size-4" aria-hidden="true" /> Open isolated HTML
					</a>
				</div>
			</div>
		</header>

		<div v-if="pending" class="rounded-2xl bg-slate-900 px-6 py-14 text-center text-sm text-slate-500 ring-1 ring-white/10">Loading Tracy metadata…</div>
		<div v-else-if="error" class="rounded-2xl bg-rose-500/10 p-5 text-sm text-rose-300 ring-1 ring-rose-400/20">Failed to load the Tracy snapshot.</div>
		<template v-else>
			<div class="flex items-start gap-3 rounded-2xl bg-amber-400/5 p-4 ring-1 ring-amber-400/15">
				<ShieldCheckIcon class="mt-0.5 size-5 shrink-0 text-amber-300" aria-hidden="true" />
				<div>
					<p class="text-sm font-semibold text-amber-200">Restricted preview</p>
					<p class="mt-1 text-xs leading-5 text-amber-200/60">Scripts and external resources are blocked. The raw fallback uses the same content sandbox policy when opened separately.</p>
				</div>
			</div>

			<div class="overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-white/10">
				<div class="flex items-center justify-between border-b border-white/10 px-4 py-3 sm:px-5">
					<div>
						<p class="text-sm font-semibold text-white">Tracy HTML preview</p>
						<p class="mt-0.5 text-xs text-slate-500">Rendered in a sandboxed iframe from the validated file endpoint.</p>
					</div>
					<span class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400/10 px-2 py-1 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-400/20"><LockClosedIcon class="size-3" aria-hidden="true" /> Sandboxed</span>
				</div>
				<iframe :src="rawUrl" sandbox="" title="Tracy HTML preview" class="h-[75vh] min-h-[34rem] w-full bg-white" />
			</div>
		</template>
	</section>
</template>

<script setup lang="ts">
import { ArrowLeftIcon } from '@heroicons/vue/20/solid'
import { ArrowDownTrayIcon, ArrowTopRightOnSquareIcon, BugAntIcon, DocumentTextIcon, LockClosedIcon, ShieldCheckIcon } from '@heroicons/vue/24/outline'
import type { TracyMetaResponse } from '../../types/api'

const route = useRoute()
const fileName = computed(() => String(route.params.file))
const rawUrl = computed(() => `/api/tracy/${encodeURIComponent(fileName.value)}/raw`)
const markdownUrl = computed(() => `/api/tracy/${encodeURIComponent(fileName.value)}/markdown`)
const markdownDownloadUrl = computed(() => `${markdownUrl.value}?download=1`)
const returnTo = computed(() => readReturnTo(route.query.returnTo))
const backLink = computed(() => returnTo.value ?? '/tracy')
const backLabel = computed(() => returnTo.value ? 'Log detail' : 'Tracy snapshots')
const { data, pending, error } = await useFetch<TracyMetaResponse>(() => `/api/tracy/${encodeURIComponent(fileName.value)}/meta`)

function formatBytes(bytes: number) {
	return new Intl.NumberFormat('en', { maximumFractionDigits: 1, style: 'unit', unit: 'kilobyte' }).format(bytes / 1024)
}

function readReturnTo(value: unknown) {
	if (typeof value === 'string' && value.startsWith('/logs/') && !value.startsWith('//')) return value

	return undefined
}
</script>
