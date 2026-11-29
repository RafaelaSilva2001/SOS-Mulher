import { createHmac } from "node:crypto"
import { supabaseAdminHeaders, supabaseApiKey, supabaseUrl } from "./supabase-admin.js"

const topic = `sos-mulher-ocorrencias-${createHmac("sha256", supabaseApiKey).update("sos-mulher/realtime/ocorrencias/v1").digest("hex")}`

export function occurrenceRealtimeTopic(): string {
  return topic
}

/** Envia somente um sinal vazio. Os dados continuam acessíveis exclusivamente pela API autenticada. */
export async function broadcastOccurrenceChange(): Promise<void> {
  try {
    const endpoint = `${supabaseUrl}/realtime/v1/api/broadcast/${encodeURIComponent(topic)}/events/atualizacao`
    const response = await fetch(endpoint, {
      method: "POST",
      headers: supabaseAdminHeaders({ "Content-Type": "application/json" }),
      body: "{}",
    })
    if (!response.ok) console.warn("Falha ao enviar sinal Realtime de ocorrência.", response.status)
  } catch {
    // O Realtime é uma otimização; a consulta autenticada periódica serve como contingência.
    console.warn("Realtime indisponível no momento; a atualização periódica permanece ativa.")
  }
}
