import { Component, inject } from "@angular/core"
import { HttpErrorResponse } from "@angular/common/http"
import { Router } from "@angular/router"
import { AuthController } from "../../controllers/auth.controller"
import { UserRole } from "../../models/app.models"
import { formatCpf } from "../../utils/masks"

@Component({
  standalone: false,
  templateUrl: "./login.page.html",
})
export class LoginPage {
  private readonly auth = inject(AuthController)
  private readonly router = inject(Router)
  role: UserRole = "victim"
  cpf = ""
  password = ""
  error = ""
  submitting = false

  get canSubmit(): boolean {
    return this.cpf.replace(/\D/g, "").length === 11
      && this.password.trim().length >= 6
      && !this.submitting
  }

  selectRole(role: UserRole): void {
    this.error = ""
    this.cpf = ""
  }

  maskCpf(event: CustomEvent): void {
    this.cpf = formatCpf(String(event.detail.value ?? ""))
  }

  async login(): Promise<void> {
    if (!this.canSubmit || this.submitting) return
    this.error = ""
    this.submitting = true
    try {
      if (!(await this.auth.login(this.role, this.cpf, this.password))) {
        this.error = "CPF ou senha não encontrados para este perfil."
        return
      }
      await this.router.navigateByUrl(
        this.role === "victim" ? "/vitima/inicio" : "/agente/ocorrencias",
      )
    } catch (error) {
      console.error("Falha ao entrar.", error)
      this.error = error instanceof HttpErrorResponse
        ? error.error?.error ?? "Não foi possível acessar o servidor."
        : "Não foi possível concluir o login."
    } finally {
      this.submitting = false
    }
  }

}
