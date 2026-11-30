import { sveltekit } from "@sveltejs/kit/vite";
import { svelteSitemap } from 'svelte-sitemap/vite';
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => ({
    plugins: [
        sveltekit(),
        !loadEnv(mode, ".").VITE_STAGING && svelteSitemap({ domain: 'https://smmun.com', resetTime: true, ignore: ['registro/valladolidmun', 'privacidad'], changeFreq: 'monthly' })
    ]
}));
