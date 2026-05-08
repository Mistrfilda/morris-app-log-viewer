<template>
	<div class="min-h-screen bg-gradient-to-br from-blue-50 via-sky-50 to-slate-100">
		<header class="border-b border-blue-100 bg-white/90 shadow-sm backdrop-blur">
			<div class="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
				<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
					<div>
						<p class="text-base font-bold tracking-tight text-blue-950">Morris App Log Viewer</p>
						<p class="mt-0.5 text-xs text-slate-500">Read-only logs and Tracy snapshots</p>
					</div>

					<div class="grid grid-cols-1 sm:hidden">
						<select
							aria-label="Select section"
							class="col-start-1 row-start-1 w-full appearance-none rounded-xl bg-white py-2.5 pr-9 pl-3 text-base font-medium text-slate-900 outline-1 -outline-offset-1 outline-blue-200 focus:outline-2 focus:-outline-offset-2 focus:outline-blue-600"
							:value="currentPath"
							@change="navigateFromSelect"
						>
							<option v-for="item in navigation" :key="item.to" :value="item.to">{{ item.name }}</option>
						</select>
						<ChevronDownIcon class="pointer-events-none col-start-1 row-start-1 mr-3 size-5 self-center justify-self-end fill-slate-500" aria-hidden="true" />
					</div>

					<nav class="hidden sm:block" aria-label="Main navigation">
						<ul role="list" class="flex rounded-full bg-blue-50 p-1 text-sm font-semibold text-slate-600 ring-1 ring-blue-100">
							<li v-for="item in navigation" :key="item.to">
								<NuxtLink :to="item.to" :class="navigationClass(item.to)">{{ item.name }}</NuxtLink>
							</li>
						</ul>
					</nav>
				</div>
			</div>
		</header>

		<main class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
			<slot />
		</main>
	</div>
</template>

<script setup lang="ts">
import { ChevronDownIcon } from '@heroicons/vue/16/solid'

const route = useRoute()
const router = useRouter()

const navigation = [
	{ name: 'Logs', to: '/logs' },
	{ name: 'Tracy snapshots', to: '/tracy' },
]

const currentPath = computed(() => {
	const currentItem = navigation.find((item) => isCurrent(item.to))

	return currentItem?.to ?? '/logs'
})

function isCurrent(path: string) {
	return route.path === path || route.path.startsWith(`${path}/`)
}

function navigationClass(path: string) {
	const baseClass = 'inline-flex rounded-full px-4 py-2 transition'

	return isCurrent(path)
		? `${baseClass} bg-white text-blue-700 shadow-sm ring-1 ring-blue-100`
		: `${baseClass} text-slate-600 hover:bg-white hover:text-blue-950`
}

function navigateFromSelect(event: Event) {
	const target = event.target as HTMLSelectElement

	void router.push(target.value)
}
</script>