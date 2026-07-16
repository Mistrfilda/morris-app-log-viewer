<template>
	<div class="min-h-screen bg-slate-950 text-slate-100">
		<TransitionRoot as="template" :show="sidebarOpen">
			<Dialog class="relative z-40 lg:hidden" @close="sidebarOpen = false">
				<TransitionChild as="template" enter="transition-opacity ease-linear duration-200" enter-from="opacity-0" enter-to="opacity-100" leave="transition-opacity ease-linear duration-200" leave-from="opacity-100" leave-to="opacity-0">
					<div class="fixed inset-0 bg-slate-950/80 backdrop-blur-sm" />
				</TransitionChild>

				<div class="fixed inset-0 flex">
					<TransitionChild as="template" enter="transition ease-in-out duration-200 transform" enter-from="-translate-x-full" enter-to="translate-x-0" leave="transition ease-in-out duration-200 transform" leave-from="translate-x-0" leave-to="-translate-x-full">
						<DialogPanel class="relative flex w-full max-w-xs flex-1 flex-col bg-slate-900 ring-1 ring-white/10">
							<div class="absolute top-0 left-full flex w-16 justify-center pt-5">
								<button type="button" class="-m-2.5 p-2.5 text-slate-300" @click="sidebarOpen = false">
									<span class="sr-only">Close navigation</span>
									<XMarkIcon class="size-6" aria-hidden="true" />
								</button>
							</div>
							<AppNavigation @navigate="sidebarOpen = false" />
						</DialogPanel>
					</TransitionChild>
				</div>
			</Dialog>
		</TransitionRoot>

		<aside class="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-white/10 bg-slate-900 lg:flex lg:flex-col">
			<AppNavigation />
		</aside>

		<div class="lg:pl-64">
			<header class="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-white/10 bg-slate-950/90 px-4 backdrop-blur sm:px-6 lg:px-8">
				<button type="button" class="-m-2.5 p-2.5 text-slate-400 hover:text-white lg:hidden" @click="sidebarOpen = true">
					<span class="sr-only">Open navigation</span>
					<Bars3Icon class="size-6" aria-hidden="true" />
				</button>

				<div class="h-6 w-px bg-white/10 lg:hidden" aria-hidden="true" />
				<p class="hidden text-sm font-semibold text-white sm:block">{{ currentSection }}</p>

				<button type="button" class="ml-auto flex w-full max-w-md items-center gap-3 rounded-xl bg-white/5 px-3 py-2 text-left text-sm text-slate-400 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-slate-300" @click="commandOpen = true">
					<MagnifyingGlassIcon class="size-4 shrink-0" aria-hidden="true" />
					<span class="truncate">Search files and Tracy snapshots</span>
					<kbd class="ml-auto hidden rounded border border-white/10 bg-slate-900 px-1.5 py-0.5 text-[11px] text-slate-500 sm:inline">⌘K</kbd>
				</button>

				<div class="hidden items-center gap-2 text-xs text-slate-500 xl:flex">
					<span class="size-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]" />
					Read-only
				</div>
			</header>

			<main class="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
				<slot />
			</main>
		</div>

		<AppCommandPalette :open="commandOpen" @close="commandOpen = false" />
	</div>
</template>

<script setup lang="ts">
import { Dialog, DialogPanel, TransitionChild, TransitionRoot } from '@headlessui/vue'
import { Bars3Icon, MagnifyingGlassIcon, XMarkIcon } from '@heroicons/vue/24/outline'

const route = useRoute()
const sidebarOpen = ref(false)
const commandOpen = ref(false)

const currentSection = computed(() => {
	if (route.path.startsWith('/logs')) {
		return 'Logs'
	}

	if (route.path.startsWith('/tracy')) {
		return 'Tracy snapshots'
	}

	return 'Overview'
})

function handleShortcut(event: KeyboardEvent) {
	if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
		event.preventDefault()
		commandOpen.value = true
	}
}

onMounted(() => window.addEventListener('keydown', handleShortcut))
onBeforeUnmount(() => window.removeEventListener('keydown', handleShortcut))
</script>
