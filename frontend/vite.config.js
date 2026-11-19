import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwind from "@tailwindcss/vite"

export default defineConfig({
  base: "/assets/app/",
  plugins: [react(), tailwind()],
  build: { outDir: "../ortho/web/app", emptyOutDir: true },
})
