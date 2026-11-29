import { Component, computed, inject, OnInit } from "@angular/core"
import { HttpErrorResponse } from "@angular/common/http"
import { ActivatedRoute, Router } from "@angular/router"
import { AlertController } from "@ionic/angular"
import { OccurrenceController } from "../../controllers/occurrence.controller"

@Component({
  standalone: false,
  templateUrl: "./occurrence-detail.page.html",
})
export class OccurrenceDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly occurrences = inject(OccurrenceController)
  private readonly alertController = inject(AlertController)
  private readonly id = this.route.snapshot.paramMap.get("id") ?? ""
  error = ""
  readonly occurrence = computed(() =>
    this.occurrences.occurrences().find((item) => item.id === this.id),
  )
  readonly victim = computed(() => this.occurrence()?.victim)
  readonly profile = computed(() => this.occurrence()?.profile)

  ngOnInit(): void {
    void this.occurrences.load().catch((error: unknown) => {
      console.error("Não foi possível carregar os detalhes do chamado.", error)
      this.error = "Não foi possível carregar os detalhes do chamado."
    })
  }

  statusLabel(status: string): string {
    if (status === "accepted") return "Equipe em deslocamento"
    if (status === "finished") return "Atendimento finalizado"
    return "Emergência ativa"
  }

  async accept(id: string): Promise<void> {
    await this.updateStatus(() => this.occurrences.accept(id))
  }

  async finish(id: string): Promise<void> {
    await this.updateStatus(() => this.occurrences.finish(id))
  }

  async confirmFinish(id: string): Promise<void> {
    const alert = await this.alertController.create({
      header: "Encerrar atendimento?",
      message: "Confirme somente depois que o atendimento estiver concluído.",
      buttons: [
        { text: "Continuar atendimento", role: "cancel" },
        { text: "Encerrar atendimento", role: "confirm" },
      ],
    })
    await alert.present()
    const { role } = await alert.onDidDismiss()
    if (role === "confirm") await this.finish(id)
  }

  private async updateStatus(update: () => Promise<void>): Promise<void> {
    this.error = ""
    try {
      await update()
    } catch (error) {
      console.error("Não foi possível atualizar o status do chamado.", error)
      this.error = error instanceof HttpErrorResponse
        ? error.error?.error ?? "Não foi possível acessar o servidor."
        : "Não foi possível atualizar o chamado."
    }
  }

  back(): void {
    void this.router.navigateByUrl("/agente/ocorrencias")
  }
}
