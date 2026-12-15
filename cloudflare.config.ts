// Config du Worker — remplace wrangler.toml depuis @astrojs/cloudflare 15 (blog#94).
// Généré par `cf migrate` (cf 1.1.0) puis commenté à la main ; deploy : `cf deploy --prebuilt`.
import { defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "blog-pixelium",
		compatibilityDate: "2026-10-13", // alignée sur pixelium-site
		compatibilityFlags: ["nodejs_compat"],
		workersDev: false,
		observability: {
			// Workers Logs (2026-08-16) : sans ce bloc, `observability` reste à null côté API
			// et rien n'est persisté. Le blog est du statique, donc peu de logs applicatifs,
			// mais c'est aussi ce qui rend une anomalie (404 en rafale, erreur d'asset)
			// visible.
			enabled: true,
		},
		assets: {
			// Sans ce réglage, une URL inconnue renvoie une 404 vide (0 o) alors que
			// 404.html existe (blog-pixelium#79).
			notFoundHandling: "404-page",
		},
		// Custom Domain (ex-`routes = [{ pattern, custom_domain = true }]` de wrangler.toml).
		domains: ["blog.pixelium.win"],
	},
});
