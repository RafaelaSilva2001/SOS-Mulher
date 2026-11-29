import { HttpClient, HttpHeaders } from "@angular/common/http"
import { inject, Injectable } from "@angular/core"
import { firstValueFrom } from "rxjs"
import { environment } from "../../environments/environment"
import {
  AuthSession,
  Occurrence,
  RegisterVictimInput,
  SupportRequest,
  Team,
  User,
  UserRole,
  VictimProfile,
} from "../models/app.models"

interface SessionProfile {
  user: User
  profile: VictimProfile | null
}

export interface CepLookup {
  cep: string
  address: string
  district: string
  city: string
  state: string
}

@Injectable({ providedIn: "root" })
export class ApiService {
  private readonly http = inject(HttpClient)
  private readonly baseUrl = environment.apiBaseUrl.replace(/\/+$/, "")

  login(role: UserRole, identifier: string, password: string): Promise<AuthSession> {
    const credentials = role === "victim"
      ? { role, cpf: identifier, password }
      : { role, registration: identifier, password }
    return firstValueFrom(
      this.http.post<AuthSession>(`${this.baseUrl}/auth/login`, credentials),
    )
  }

  register(input: RegisterVictimInput): Promise<AuthSession> {
    return firstValueFrom(this.http.post<AuthSession>(`${this.baseUrl}/auth/register`, input))
  }

  lookupCep(cep: string): Promise<CepLookup> {
    return firstValueFrom(
      this.http.get<CepLookup>(`${this.baseUrl}/cep/${encodeURIComponent(cep)}`),
    )
  }

  session(): Promise<SessionProfile> {
    return firstValueFrom(
      this.http.get<SessionProfile>(`${this.baseUrl}/auth/me`, { headers: this.authHeaders() }),
    )
  }

  updateProfile(
    changes: Partial<Pick<User, "name" | "phone" | "photo">> &
      Partial<Pick<VictimProfile, "address" | "district" | "emergencyContactName" | "emergencyContactPhone">>,
  ): Promise<SessionProfile> {
    return firstValueFrom(
      this.http.patch<SessionProfile>(`${this.baseUrl}/profile`, changes, {
        headers: this.authHeaders(),
      }),
    )
  }

  teams(): Promise<Team[]> {
    return firstValueFrom(
      this.http.get<Team[]>(`${this.baseUrl}/teams`, { headers: this.authHeaders() }),
    )
  }

  occurrences(): Promise<Occurrence[]> {
    return firstValueFrom(
      this.http.get<Occurrence[]>(`${this.baseUrl}/occurrences`, {
        headers: this.authHeaders(),
      }),
    )
  }

  realtimeTopic(): Promise<{ topic: string }> {
    return firstValueFrom(
      this.http.get<{ topic: string }>(`${this.baseUrl}/realtime/topic`, {
        headers: this.authHeaders(),
      }),
    )
  }

  createOccurrence(): Promise<Occurrence> {
    return firstValueFrom(
      this.http.post<Occurrence>(
        `${this.baseUrl}/occurrences`,
        {},
        { headers: this.authHeaders() },
      ),
    )
  }

  acceptOccurrence(id: string): Promise<Occurrence> {
    return firstValueFrom(
      this.http.patch<Occurrence>(
        `${this.baseUrl}/occurrences/${encodeURIComponent(id)}/accept`,
        {},
        { headers: this.authHeaders() },
      ),
    )
  }

  finishOccurrence(id: string): Promise<Occurrence> {
    return firstValueFrom(
      this.http.patch<Occurrence>(
        `${this.baseUrl}/occurrences/${encodeURIComponent(id)}/finish`,
        {},
        { headers: this.authHeaders() },
      ),
    )
  }

  requestSupport(): Promise<SupportRequest> {
    return firstValueFrom(
      this.http.post<SupportRequest>(
        `${this.baseUrl}/support-requests`,
        {},
        { headers: this.authHeaders() },
      ),
    )
  }

  private authHeaders(): HttpHeaders {
    const token = localStorage.getItem("sos-mulher-token")
    return token
      ? new HttpHeaders({ Authorization: `Bearer ${token}` })
      : new HttpHeaders()
  }
}
