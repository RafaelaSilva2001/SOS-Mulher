import { Component, computed, inject } from "@angular/core"
import { HttpErrorResponse } from "@angular/common/http"
import { Router } from "@angular/router"
import { SupportController } from "../../controllers/support.controller"
import { AppDataService } from "../../services/app-data.service"

@Component({
  standalone: false,
  templateUrl: "./support-status.page.html",
})
export class SupportStatusPage {
  readonly support = inject(SupportController)
  readonly data = inject(AppDataService)
  private readonly router = inject(Router)
  error = ""
  readonly assignedTeam = computed(() => {
    const teamId = this.support.request().assignedTeamId
    return this.data.teams().find((team) => team.id === teamId)
  })
  constructor() {
    if (this.support.request().status === "idle") {
      void this.support.requestSupport().catch((error: unknown) => {
        console.error("Não foi possível solicitar apoio.", error)
        this.error = error instanceof HttpErrorResponse
          ? error.error?.error ?? "Não foi possível acessar o servidor."
          : "Não foi possível solicitar apoio."
      })
    }
  }

  back(): void {
    void this.router.navigateByUrl("/agente/equipes")
  }
}
