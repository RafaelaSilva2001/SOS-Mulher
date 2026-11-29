import { Injectable, inject } from "@angular/core"
import { createClient, type RealtimeChannel } from "@supabase/supabase-js"
import { ApiService } from "./api.service"
import { supabaseConfig } from "../config/supabase.config"

@Injectable({ providedIn: "root" })
export class RealtimeService {
  private readonly api = inject(ApiService)
  private readonly client = createClient(supabaseConfig.url, supabaseConfig.publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    realtime: { params: { eventsPerSecond: 5 } },
  })

  async subscribeToOccurrenceUpdates(onUpdate: () => void): Promise<() => void> {
    const { topic } = await this.api.realtimeTopic()
    let lastRefreshAt = 0
    const channel: RealtimeChannel = this.client
      .channel(topic, { config: { private: false } })
      .on("broadcast", { event: "atualizacao" }, () => {
        const now = Date.now()
        if (now - lastRefreshAt < 1000) return
        lastRefreshAt = now
        onUpdate()
      })
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.warn("Não foi possível conectar ao canal de atualização em tempo real.")
        }
      })

    return () => { void this.client.removeChannel(channel) }
  }
}
