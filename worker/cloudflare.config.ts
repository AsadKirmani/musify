import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "musify-delete-api",
		compatibilityDate: "2026-12-26",
		entrypoint: "src/index.ts",
		env: {
			FIREBASE_PROJECT_ID: bindings.text("musi-fy"),
			CLOUDINARY_CLOUD_NAME: bindings.text("dkhoayayq"),
			ALLOWED_ORIGINS: bindings.text("http://localhost:5173,http://localhost:4173,https://musi-fy.web.app,https://musi-fy.firebaseapp.com"),
		},
	},
});
