import type { Config } from 'tailwindcss'

export default <Partial<Config>>{
	content: [
		'./app.vue',
		'./components/**/*.{vue,js,ts}',
		'./layouts/**/*.vue',
		'./pages/**/*.vue',
	],
	theme: {
		extend: {},
	},
	plugins: [],
}