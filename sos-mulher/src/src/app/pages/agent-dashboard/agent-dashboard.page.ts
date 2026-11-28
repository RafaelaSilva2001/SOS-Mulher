import { Component, computed, inject, OnInit, signal } from "@angular/core"
import { Router } from "@angular/router"
import { OccurrenceController } from "../../controllers/occurrence.controller"
import { Occurrence, OccurrenceStatus, User } from "../../models/app.models"
import { AppDataService } from "../../services/app-data.service"
import { AuthController } from "../../controllers/auth.controller"

@Component({
  standalone: false,
  templateUrl: "./agent-dashboard.page.html",
})
export class AgentDashboardPage implements OnInit {
  private readonly occurrences = inject(OccurrenceController)
  readonly data = inject(AppDataService)
  private readonly auth = inject(AuthController)
  private readonly router = inject(Router)

  readonly filter = signal<OccurrenceStatus>("open")
  readonly user = this.auth.currentUser
  readonly alertMessage = signal("")
  readonly browserNotificationSupported = typeof Notification !== "undefined"
  error = ""
  private seenOccurrenceIds: Set<string> | null = null
  private pollTimer?: number
  private alertTimer?: number
  private isRefreshing = false
  private soundEnabled = false
  private audioContext?: AudioContext

  readonly visibleOccurrences = computed(() =>
    this.occurrences.byStatus(this.filter()),
  )
  readonly activeCount = computed(
    () => this.occurrences.occurrences().filter((item) => item.status !== "finished").length,
  )
  readonly finishedCount = computed(
    () => this.occurrences.occurrences().filter((item) => item.status === "finished").length,
  )

  ngOnInit(): void {
    void this.data.loadTeams().catch((error: unknown) => {
      console.error("Could not load agent teams.", error)
      this.error = "Não foi possível carregar os dados da central."
    })
  }

  ionViewWillEnter(): void {
    void this.refreshOccurrences()
    this.pollTimer = window.setInterval(() => void this.refreshOccurrences(), 8000)
  }

  ionViewWillLeave(): void {
    if (this.pollTimer !== undefined) window.clearInterval(this.pollTimer)
    if (this.alertTimer !== undefined) window.clearTimeout(this.alertTimer)
    this.pollTimer = undefined
    this.alertTimer = undefined
  }

  private async refreshOccurrences(): Promise<void> {
    if (this.isRefreshing) return
    this.isRefreshing = true
    try {
      await this.occurrences.load()
      this.error = ""
      const current = this.occurrences.occurrences()
      if (this.seenOccurrenceIds === null) {
        this.seenOccurrenceIds = new Set(current.map((item) => item.id))
        return
      }

      const newAlerts = current.filter(
        (item) => item.status === "open" && !this.seenOccurrenceIds?.has(item.id),
      )
      this.seenOccurrenceIds = new Set(current.map((item) => item.id))
      if (newAlerts.length > 0) this.notifyNewOccurrences(newAlerts)
    } catch (error) {
      console.error("Could not refresh agent occurrences.", error)
      this.error = "Não foi possível atualizar os chamados. Verifique a conexão."
    } finally {
      this.isRefreshing = false
    }
  }

  private notifyNewOccurrences(items: Occurrence[]): void {
    const first = items[0]
    const victimName = first.victim?.name ?? "Uma usuária"
    const message = items.length === 1
      ? `Novo chamado de emergência: ${victimName}.`
      : `${items.length} novos chamados de emergência.`

    this.alertMessage.set(message)
    if (this.alertTimer !== undefined) window.clearTimeout(this.alertTimer)
    this.alertTimer = window.setTimeout(() => this.alertMessage.set(""), 10000)

    if (this.soundEnabled) this.playSiren()
    if (this.browserNotificationSupported && Notification.permission === "granted") {
      try {
        const notification = new Notification("SOS Mulher — novo alerta", {
          body: message,
          tag: `sos-mulher-${first.id}`,
        })
        notification.onclick = () => {
          window.focus()
          this.open(first)
          notification.close()
        }
      } catch (error) {
        console.warn("Could not display a browser notification.", error)
      }
    }
  }

  async enableNotifications(): Promise<void> {
    this.soundEnabled = true
    try {
      this.audioContext ??= new AudioContext()
      await this.audioContext.resume()
    } catch (error) {
      console.warn("Audio alerts are not available in this browser.", error)
    }

    if (!this.browserNotificationSupported) {
      this.alertMessage.set("Avisos visuais e sonoros ativados enquanto a central estiver aberta.")
    } else {
      try {
        const permission = await Notification.requestPermission()
        if (permission === "granted") {
          this.alertMessage.set("Avisos sonoros e notificações do navegador ativados.")
        } else if (permission === "denied") {
          this.alertMessage.set("Som ativado. As notificações do navegador foram bloqueadas nas configurações.")
        } else {
          this.alertMessage.set("Som ativado. Permita notificações do navegador para receber avisos do sistema.")
        }
      } catch (error) {
        console.warn("Browser notification permission could not be requested.", error)
        this.alertMessage.set("Som ativado; notificações do navegador indisponíveis neste ambiente.")
      }
    }
    if (this.alertTimer !== undefined) window.clearTimeout(this.alertTimer)
    this.alertTimer = window.setTimeout(() => this.alertMessage.set(""), 8000)
  }

  changeFilter(event: CustomEvent): void {
    this.filter.set(event.detail.value as OccurrenceStatus)
  }

  victim(item: Occurrence): User | undefined {
    return item.victim
  }

  address(item: Occurrence): string {
    const profile = item.profile
    if (!profile) return "Endereço não informado"
    return [profile.address?.trim(), profile.district?.trim()].filter(Boolean).join(" · ") || "Endereço não informado"
  }

  label(status: OccurrenceStatus): string {
    if (status === "accepted") return "Equipe em deslocamento"
    if (status === "finished") return "Finalizado"
    return "Emergência"
  }

  emptyTitle(): string {
    if (this.filter() === "accepted") return "Nenhuma ocorrência com equipe"
    if (this.filter() === "finished") return "Nenhuma ocorrência finalizada"
    return "Nenhuma ocorrência em aberto"
  }

  open(item: Occurrence): void {
    void this.router.navigate(["/agente/ocorrencias", item.id])
  }

  playSiren(): void {
    try {
      this.audioContext ??= new AudioContext()
      const context = this.audioContext
      void context.resume()
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.connect(gain)
      gain.connect(context.destination)
      oscillator.type = "sawtooth"
      oscillator.frequency.setValueAtTime(620, context.currentTime)
      oscillator.frequency.linearRampToValueAtTime(940, context.currentTime + 0.5)
      gain.gain.setValueAtTime(0.0001, context.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.05)
      gain.gain.setValueAtTime(0.12, context.currentTime + 0.55)
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 1.1)
      oscillator.start()
      oscillator.stop(context.currentTime + 1.12)
      oscillator.onended = () => {
        oscillator.disconnect()
        gain.disconnect()
      }
    } catch (error) {
      console.warn("Could not play the emergency alert sound.", error)
    }
  }
}
