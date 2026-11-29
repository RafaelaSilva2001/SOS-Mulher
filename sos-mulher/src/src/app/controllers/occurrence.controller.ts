import { computed, inject, Injectable } from "@angular/core"
import { AuthController } from "./auth.controller"
import { ApiService } from "../services/api.service"
import { AppDataService } from "../services/app-data.service"
import { Occurrence, OccurrenceStatus } from "../models/app.models"

@Injectable({ providedIn: "root" })
export class OccurrenceController {
  private readonly api = inject(ApiService)
  private readonly data = inject(AppDataService)
  private readonly auth = inject(AuthController)

  readonly occurrences = this.data.occurrences
  readonly currentVictimOccurrence = computed(() => {
    const user = this.auth.currentUser()
    if (!user) return
    return this.occurrences().find(
      (item) => item.victimUserId === user.id && item.status !== "finished",
    ) ?? this.occurrences().find((item) => item.victimUserId === user.id)
  })

  load(): Promise<void> {
    return this.data.loadOccurrences()
  }

  byStatus(status: OccurrenceStatus): Occurrence[] {
    return this.occurrences().filter((item) => item.status === status)
  }

  async requestHelp(): Promise<Occurrence | undefined> {
    const user = this.auth.currentUser()
    if (!user || user.role !== "victim") return
    const active = this.occurrences().find(
      (item) => item.victimUserId === user.id && item.status !== "finished",
    )
    if (active) return active
    const occurrence = await this.api.createOccurrence()
    this.data.upsertOccurrence(occurrence)
    return occurrence
  }

  async accept(id: string): Promise<void> {
    this.data.upsertOccurrence(await this.api.acceptOccurrence(id))
    await this.data.loadTeams()
  }

  async finish(id: string): Promise<void> {
    this.data.upsertOccurrence(await this.api.finishOccurrence(id))
    await this.data.loadTeams()
  }
}
