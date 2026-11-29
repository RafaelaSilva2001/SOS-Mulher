import { Component, inject } from "@angular/core"
import { HttpErrorResponse } from "@angular/common/http"
import { Router } from "@angular/router"
import { AuthController } from "../../controllers/auth.controller"
import { formatCpf, formatPhone } from "../../utils/masks"

@Component({
  standalone: false,
  templateUrl: "./register.page.html",
})
export class RegisterPage {
  private readonly auth = inject(AuthController)
  private readonly router = inject(Router)
  readonly formatCpf = formatCpf
  name = ""
  cpf = ""
  phone = ""
  address = ""
  district = ""
  emergencyName = ""
  emergencyPhone = ""
  password = ""
  photo?: string
  accepted = false
  error = ""
  submitting = false

  get canSubmit(): boolean {
    return Boolean(
      this.accepted
      && this.name.trim().length >= 3
      && this.cpf.replace(/\D/g, "").length === 11
      && this.phone.replace(/\D/g, "").length >= 10
      && this.address.trim()
      && this.district.trim()
      && this.emergencyName.trim()
      && this.emergencyPhone.replace(/\D/g, "").length >= 10
      && this.password.trim().length >= 6
    )
  }

  formatCpfValue(event: CustomEvent): string {
    return formatCpf(String(event.detail.value ?? ""))
  }

  formatPhoneValue(event: CustomEvent): string {
    return formatPhone(String(event.detail.value ?? ""))
  }

  selectPhoto(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0]
    if (!file) return
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      this.error = "Escolha uma foto JPEG, PNG ou WebP de até 5 MB."
      return
    }
    this.error = ""
    const reader = new FileReader()
    reader.onload = () => (this.photo = String(reader.result))
    reader.onerror = () => (this.error = "Não foi possível ler o arquivo de foto.")
    reader.readAsDataURL(file)
  }

  async submit(): Promise<void> {
    if (!this.canSubmit || this.submitting) return
    this.error = ""
    this.submitting = true
    try {
      await this.auth.registerVictim({
        name: this.name,
        cpf: this.cpf,
        phone: this.phone,
        password: this.password,
        photo: this.photo,
        address: this.address,
        district: this.district,
        emergencyContactName: this.emergencyName,
        emergencyContactPhone: this.emergencyPhone,
        accepted: true,
      })
      sessionStorage.setItem("sos-mulher-cadastro-sucesso", "1")
      await this.router.navigateByUrl("/vitima/inicio")
    } catch (error) {
      console.error("Falha ao concluir o cadastro.", error)
      const serverMessage = error instanceof HttpErrorResponse ? error.error?.error : undefined
      this.error = typeof serverMessage === "string"
        ? serverMessage
        : error instanceof HttpErrorResponse && error.status === 0
          ? "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente."
          : "Não foi possível concluir o cadastro. Tente novamente."
    } finally {
      this.submitting = false
    }
  }
}
