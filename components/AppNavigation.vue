<template>
	<div class="flex h-full grow flex-col gap-y-6 overflow-y-auto px-5 py-5">
		<div class="flex h-11 shrink-0 items-center gap-3 px-2">
			<div class="flex size-9 items-center justify-center rounded-xl bg-indigo-500 text-white shadow-lg shadow-indigo-950/50">
				<CommandLineIcon class="size-5" aria-hidden="true" />
			</div>
			<div>
				<p class="text-sm font-bold tracking-tight text-white">Morris</p>
				<p class="text-xs text-slate-500">Log workbench</p>
			</div>
		</div>

		<nav class="flex flex-1 flex-col">
			<ul role="list" class="flex flex-1 flex-col gap-y-7">
				<li>
					<p class="px-2 text-xs font-semibold uppercase tracking-wider text-slate-600">Workspace</p>
					<ul role="list" class="mt-2 space-y-1">
						<li v-for="item in navigation" :key="item.to">
							<NuxtLink :to="item.to" :class="navigationClass(item.to)" @click="$emit('navigate')">
								<component :is="item.icon" class="size-5 shrink-0" aria-hidden="true" />
								{{ item.name }}
							</NuxtLink>
						</li>
					</ul>
				</li>
				<li class="mt-auto rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/10">
					<div class="flex items-center gap-2 text-xs font-medium text-slate-300">
						<LockClosedIcon class="size-4 text-emerald-400" aria-hidden="true" />
						Read-only filesystem
					</div>
					<p class="mt-2 text-xs leading-5 text-slate-500">Files are read exclusively from the configured log directory.</p>
				</li>
			</ul>
		</nav>
	</div>
</template>

<script setup lang="ts">
import { BugAntIcon, ChartBarSquareIcon, CommandLineIcon, DocumentTextIcon, LockClosedIcon } from '@heroicons/vue/24/outline'

defineEmits<{ navigate: [] }>()

const route = useRoute()
const navigation = [
	{ name: 'Overview', to: '/', icon: ChartBarSquareIcon },
	{ name: 'Logs', to: '/logs', icon: DocumentTextIcon },
	{ name: 'Tracy snapshots', to: '/tracy', icon: BugAntIcon },
]

function isCurrent(path: string) {
	return path === '/' ? route.path === '/' : route.path === path || route.path.startsWith(`${path}/`)
}

function navigationClass(path: string) {
	const baseClass = 'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition'

	return isCurrent(path)
		? `${baseClass} bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-400/20`
		: `${baseClass} text-slate-400 hover:bg-white/5 hover:text-white`
}
</script>
