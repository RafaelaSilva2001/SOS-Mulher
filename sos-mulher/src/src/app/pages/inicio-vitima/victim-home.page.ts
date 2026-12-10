import { Component, computed, inject, OnInit, signal } from "@angular/core"
import { HttpErrorResponse } from "@angular/common/http"
import { Router } from "@angular/router"
import { AuthController } from "../../controllers/auth.controller"
import { OccurrenceController } from "../../controllers/occurrence.controller"

@Component({
  standalone: false,
  templateUrl: "./victim-home.page.html",
})
export class VictimHomePage implements OnInit {
  private readonly auth = inject(AuthController)
  private readonly occurrences = inject(OccurrenceController)
  private readonly router = inject(Router)

  readonly user = this.auth.currentUser
  readonly occurrence = this.occurrences.currentVictimOccurrence
  readonly loading = signal(false)
  readonly requesting = signal(false)
  readonly registrationSuccess = signal(false)
  readonly newCallReady = signal(false)
  readonly photoFailed = signal(false)
  readonly firstName = computed(() => this.user()?.name.split(" ")[0] ?? "")
  readonly nameInitials = computed(() => this.user()?.name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "?")
  private photoRetrying = false
  private refreshTimer?: number
  private occurrenceLoadInProgress = false
  error = ""

  ngOnInit(): void {
    if (sessionStorage.getItem("sos-mulher-cadastro-sucesso") === "1") {
      sessionStorage.removeItem("sos-mulher-cadastro-sucesso")
      this.registrationSuccess.set(true)
    }
  }

  ionViewWillEnter(): void {
    this.photoFailed.set(false)
    void this.refreshOccurrences(true)
    if (this.refreshTimer !== undefined) window.clearInterval(this.refreshTimer)
    this.refreshTimer = window.setInterval(() => void this.refreshOccurrences(false), 15000)
  }

  ionViewWillLeave(): void {
    if (this.refreshTimer !== undefined) window.clearInterval(this.refreshTimer)
    this.refreshTimer = undefined
  }

  async loadOccurrences(): Promise<void> {
    await this.refreshOccurrences(true)
  }

  async refreshPhoto(): Promise<void> {
    if (this.photoRetrying || this.photoFailed()) return
    const failedPhoto = this.user()?.photo
    if (!failedPhoto) {
      this.photoFailed.set(true)
      return
    }
    this.photoRetrying = true
    try {
      await this.auth.refreshSession()
      if (this.user()?.photo === failedPhoto) this.photoFailed.set(true)
      else this.photoFailed.set(false)
    } catch (error) {
      console.error("Não foi possível atualizar o acesso à foto do perfil.", error)
      this.photoFailed.set(true)
    } finally {
      this.photoRetrying = false
    }
  }

  private async refreshOccurrences(showLoading: boolean): Promise<void> {
    if (this.occurrenceLoadInProgress) return
    this.occurrenceLoadInProgress = true
    if (showLoading) this.loading.set(true)
    this.error = ""
    try {
      await this.occurrences.load()
    } catch (error: unknown) {
      console.error("Não foi possível carregar os chamados.", error)
      this.error = "Não foi possível carregar seus chamados. Verifique sua conexão e tente novamente."
    } finally {
      this.occurrenceLoadInProgress = false
      if (showLoading) this.loading.set(false)
    }
  }

  async requestHelp(): Promise<void> {
    const currentOccurrence = this.occurrence()
    if (
      this.requesting() ||
      (currentOccurrence && currentOccurrence.status !== "finished") ||
      (currentOccurrence?.status === "finished" && !this.newCallReady())
    ) return
    this.error = ""
    this.requesting.set(true)
    try {
      const occurrence = await this.occurrences.requestHelp()
      if (occurrence && occurrence.status !== "finished") this.newCallReady.set(false)
    } catch (error) {
      console.error("Falha ao solicitar ajuda.", error)
      this.error = error instanceof HttpErrorResponse
        ? error.error?.error ?? "Não foi possível acessar o servidor."
        : error instanceof Error ? error.message : "Não foi possível solicitar ajuda."
    } finally {
      this.requesting.set(false)
    }
  }

  prepareNewCall(): void {
    if (this.occurrence()?.status === "finished") this.newCallReady.set(true)
  }

  openProfile(): void {
    void this.router.navigateByUrl("/vitima/perfil")
  }

  statusLabel(status: string): string {
    if (status === "accepted") return "Equipe a caminho"
    if (status === "finished") return "Atendimento concluído"
    return "Alerta ativo"
  }

  statusTitle(status: string): string {
    if (status === "accepted") return "Equipe em deslocamento"
    if (status === "finished") return "Atendimento finalizado"
    return "Ajuda está a caminho"
  }

  statusDescription(status: string): string {
    if (status === "accepted") return "Uma equipe confirmou o chamado e está indo até você."
    if (status === "finished") return "A equipe confirmou a conclusão do atendimento."
    return "O endereço cadastrado no seu perfil foi enviado à central."
  }
}
