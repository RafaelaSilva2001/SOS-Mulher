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
  readonly firstName = computed(() => this.user()?.name.split(" ")[0] ?? "")
  error = ""

  ngOnInit(): void {
    if (sessionStorage.getItem("sos-mulher-cadastro-sucesso") === "1") {
      sessionStorage.removeItem("sos-mulher-cadastro-sucesso")
      this.registrationSuccess.set(true)
    }
    void this.loadOccurrences()
  }

  async loadOccurrences(): Promise<void> {
    this.loading.set(true)
    this.error = ""
    try {
      await this.occurrences.load()
    } catch (error: unknown) {
      console.error("Não foi possível carregar os chamados.", error)
      this.error = "Não foi possível carregar seus chamados. Verifique sua conexão e tente novamente."
    } finally {
      this.loading.set(false)
    }
  }

  async requestHelp(): Promise<void> {
    if (this.requesting() || this.occurrence()) return
    this.error = ""
    this.requesting.set(true)
    try {
      await this.occurrences.requestHelp()
    } catch (error) {
      console.error("Falha ao solicitar ajuda.", error)
      this.error = error instanceof HttpErrorResponse
        ? error.error?.error ?? "Não foi possível acessar o servidor."
        : error instanceof Error ? error.message : "Não foi possível solicitar ajuda."
    } finally {
      this.requesting.set(false)
    }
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
