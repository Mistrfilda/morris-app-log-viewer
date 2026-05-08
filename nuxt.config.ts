export default defineNuxtConfig({
	app: {
		head: {
			link: [
				{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
			],
		},
	},
	compatibilityDate: '2026-05-07',
	css: ['~/assets/css/main.css'],
	modules: ['@nuxtjs/tailwindcss'],
	typescript: {
		typeCheck: true,
	},
})