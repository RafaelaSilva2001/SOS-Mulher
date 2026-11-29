import { readFileSync } from "node:fs"

const file = new URL("../src/src/environments/environment.production.ts", import.meta.url)
const source = readFileSync(file, "utf8")
const match = source.match(/apiBaseUrl:\s*["']([^"']*)["']/)
const value = match?.[1]

if (!value || value.includes("SEU_BACKEND_PUBLICO")) {
  console.error("Configure a URL HTTPS pública do backend em src/src/environments/environment.production.ts antes de sincronizar o Android.")
  process.exit(1)
}

try {
  const url = new URL(value)
  if (url.protocol !== "https:" || !url.hostname.includes(".") || !url.pathname.replace(/\/+$/, "").endsWith("/api")) {
    throw new Error("URL inválida")
  }
} catch {
  console.error("A URL da API Android deve ser HTTPS e terminar em /api.")
  process.exit(1)
}

console.log("URL HTTPS da API Android validada.")
