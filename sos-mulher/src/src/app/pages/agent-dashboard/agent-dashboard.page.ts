import { Component, computed, inject, OnInit, signal } from "@angular/core"
import { Router } from "@angular/router"
import { OccurrenceController } from "../../controllers/occurrence.controller"
import { Occurrence, OccurrenceStatus, User } from "../../models/app.models"
import { AppDataService } from "../../services/app-data.service"
import { AuthController } from "../../controllers/auth.controller"
import { RealtimeService } from "../../services/realtime.service"

@Component({
  standalone: false,
  templateUrl: "./agent-dashboard.page.html",
})
export class AgentDashboardPage implements OnInit {
  private readonly occurrences = inject(OccurrenceController)
  readonly data = inject(AppDataService)
  private readonly auth = inject(AuthController)
  private readonly router = inject(Router)
  private readonly realtime = inject(RealtimeService)

  readonly filter = signal<OccurrenceStatus>("open")
  readonly user = this.auth.currentUser
  readonly alertMessage = signal("")
  readonly soundEnabled = signal(false)
  readonly loading = signal(false)
  readonly browserNotificationSupported = typeof Notification !== "undefined"
  error = ""
  private seenOccurrenceIds: Set<string> | null = null
  private fallbackTimer?: number
  private realtimeCleanup?: () => void
  private viewActive = false
  private alertTimer?: number
  private isRefreshing = false
  private testAudioTimer?: number
  private sirenAudio?: HTMLAudioElement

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
      console.error("Não foi possível carregar as equipes da central.", error)
      this.error = "Não foi possível carregar os dados da central."
    })
  }

  ionViewWillEnter(): void {
    this.viewActive = true
    void this.connectRealtime()
    void this.refreshOccurrences()
    this.fallbackTimer = window.setInterval(() => void this.refreshOccurrences(), 60000)
  }

  ionViewWillLeave(): void {
    this.viewActive = false
    if (this.fallbackTimer !== undefined) window.clearInterval(this.fallbackTimer)
    if (this.alertTimer !== undefined) window.clearTimeout(this.alertTimer)
    if (this.testAudioTimer !== undefined) window.clearTimeout(this.testAudioTimer)
    this.fallbackTimer = undefined
    this.realtimeCleanup?.()
    this.realtimeCleanup = undefined
    this.sirenAudio?.pause()
    this.alertTimer = undefined
    this.testAudioTimer = undefined
  }

  private async connectRealtime(): Promise<void> {
    try {
      const unsubscribe = await this.realtime.subscribeToOccurrenceUpdates(() => void this.refreshOccurrences())
      if (this.viewActive) this.realtimeCleanup = unsubscribe
      else unsubscribe()
    } catch (error) {
      console.warn("Não foi possível iniciar as atualizações em tempo real; a atualização de contingência continuará ativa.", error)
    }
  }

  private async refreshOccurrences(): Promise<void> {
    if (this.isRefreshing) return
    this.isRefreshing = true
    this.loading.set(true)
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
      console.error("Não foi possível atualizar os chamados da central.", error)
      this.error = "Não foi possível atualizar os chamados. Verifique a conexão."
    } finally {
      this.isRefreshing = false
      this.loading.set(false)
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

    if (this.soundEnabled()) this.playSiren()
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
        console.warn("Não foi possível exibir uma notificação do navegador.", error)
      }
    }
  }

  async enableNotifications(): Promise<void> {
    const soundActivation = this.activateSound()
    let permissionRequest: Promise<NotificationPermission> | undefined
    let notificationMessage = "Avisos visuais e sonoros ativados enquanto a central estiver aberta."

    if (this.browserNotificationSupported) {
      try {
        permissionRequest = Notification.requestPermission()
      } catch (error) {
        console.warn("Não foi possível solicitar a permissão para notificações do navegador.", error)
        notificationMessage = "As notificações do navegador estão indisponíveis neste ambiente."
      }
    }

    const soundActivated = await soundActivation
    if (permissionRequest) {
      try {
        const permission = await permissionRequest
        if (permission === "granted") {
          notificationMessage = "Avisos sonoros e notificações do navegador ativados."
        } else if (permission === "denied") {
          notificationMessage = "As notificações do navegador foram bloqueadas nas configurações."
        } else {
          notificationMessage = "Permita notificações do navegador para receber avisos do sistema."
        }
      } catch (error) {
        console.warn("Não foi possível solicitar a permissão para notificações do navegador.", error)
        notificationMessage = "As notificações do navegador estão indisponíveis neste ambiente."
      }
    }

    this.alertMessage.set(soundActivated
      ? notificationMessage
      : `${notificationMessage} O som não iniciou; verifique o volume e tente ativar os alertas novamente.`)
    if (this.alertTimer !== undefined) window.clearTimeout(this.alertTimer)
    this.alertTimer = window.setTimeout(() => this.alertMessage.set(""), 8000)
  }

  private async activateSound(): Promise<boolean> {
    try {
      const audio = this.sirenAudio ??= new Audio("/assets/audio/sirene-policial.mp3")
      audio.preload = "auto"
      audio.volume = 0.35
      await audio.play()
      this.soundEnabled.set(true)
      if (this.testAudioTimer !== undefined) window.clearTimeout(this.testAudioTimer)
      this.testAudioTimer = window.setTimeout(() => {
        audio.pause()
        audio.currentTime = 0
        audio.volume = 0.7
        this.testAudioTimer = undefined
      }, 1200)
      return true
    } catch (error) {
      this.soundEnabled.set(false)
      console.warn("Não foi possível iniciar o teste do áudio de alerta.", error)
      return false
    }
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
    if (this.testAudioTimer !== undefined) window.clearTimeout(this.testAudioTimer)
    this.testAudioTimer = undefined
    try {
      const audio = this.sirenAudio ??= new Audio("/assets/audio/sirene-policial.mp3")
      audio.volume = 0.7
      audio.pause()
      audio.currentTime = 0
      void audio.play().catch((error: unknown) => {
        this.soundEnabled.set(false)
        this.alertMessage.update((message) => `${message} O som não foi reproduzido; verifique as permissões do navegador.`)
        console.warn("Não foi possível reproduzir o áudio de alerta.", error)
      })
    } catch (error) {
      this.soundEnabled.set(false)
      this.alertMessage.update((message) => `${message} O som não foi reproduzido; verifique as permissões do navegador.`)
      console.warn("Não foi possível reproduzir o áudio de alerta.", error)
    }
  }
}
