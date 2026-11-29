import { Component, inject } from "@angular/core"
import { HttpErrorResponse } from "@angular/common/http"
import { Router } from "@angular/router"
import { AuthController } from "../../controllers/auth.controller"
import { UserRole } from "../../models/app.models"
import { formatCpf, formatMatricula } from "../../utils/masks"

@Component({
  standalone: false,
  templateUrl: "./login.page.html",
})
export class LoginPage {
  private readonly auth = inject(AuthController)
  private readonly router = inject(Router)
  role: UserRole = "victim"
  identifier = ""
  password = ""
  error = ""
  submitting = false

  get canSubmit(): boolean {
    const identifier = this.role === "victim"
      ? this.identifier.replace(/\D/g, "").length === 11
      : /^[A-Z0-9][A-Z0-9._/-]{1,31}$/.test(formatMatricula(this.identifier))
    return identifier
      && this.password.trim().length >= 6
      && !this.submitting
  }

  selectRole(role: UserRole): void {
    this.role = role
    this.error = ""
    this.identifier = ""
  }

  formatIdentifier(event: CustomEvent): void {
    const value = String(event.detail.value ?? "")
    this.identifier = this.role === "victim" ? formatCpf(value) : formatMatricula(value)
  }

  async login(): Promise<void> {
    if (!this.canSubmit || this.submitting) return
    this.error = ""
    this.submitting = true
    try {
      if (!(await this.auth.login(this.role, this.identifier, this.password))) {
        this.error = this.role === "victim"
          ? "CPF ou senha inválidos."
          : "Matrícula ou senha inválidas."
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
