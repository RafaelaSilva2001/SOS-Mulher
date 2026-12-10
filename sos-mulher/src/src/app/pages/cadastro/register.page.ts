import { Component, inject } from "@angular/core"
import { HttpErrorResponse } from "@angular/common/http"
import { Router } from "@angular/router"
import { AuthController } from "../../controllers/auth.controller"
import { ApiService } from "../../services/api.service"
import { formatCep, formatCpf, formatPhone, onlyDigits } from "../../utils/masks"

@Component({
  standalone: false,
  templateUrl: "./register.page.html",
})
export class RegisterPage {
  private readonly auth = inject(AuthController)
  private readonly api = inject(ApiService)
  private readonly router = inject(Router)
  private cepLookupRequest = 0
  private lastRequestedCep = ""
  readonly formatCpf = formatCpf
  name = ""
  cpf = ""
  cep = ""
  city = ""
  state = ""
  cepLoading = false
  cepError = ""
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
      && this.cep.replace(/\D/g, "").length === 8
      && this.city.trim().length > 0
      && this.state === "PE"
      && !this.cepLoading
      && !this.cepError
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

  async lookupAddressFromCep(event: CustomEvent): Promise<void> {
    const digits = onlyDigits(String(event.detail.value ?? "")).slice(0, 8)
    this.cep = formatCep(digits)

    if (digits.length !== 8) {
      this.cepLookupRequest++
      this.lastRequestedCep = ""
      this.cepLoading = false
      this.cepError = ""
      this.city = ""
      this.state = ""
      this.clearAutofilledAddress()
      return
    }

    if (digits === this.lastRequestedCep) return
    this.lastRequestedCep = digits
    const requestId = ++this.cepLookupRequest
    this.cepLoading = true
    this.cepError = ""
    this.city = ""
    this.state = ""
    this.clearAutofilledAddress()

    try {
      const location = await this.api.lookupCep(digits)
      if (requestId !== this.cepLookupRequest) return
      this.city = location.city
      this.state = location.state
      if (location.address) {
        this.address = location.address
        this.autofilledAddress = location.address
      }
      if (location.district) {
        this.district = location.district
        this.autofilledDistrict = location.district
      }
    } catch (error) {
      if (requestId !== this.cepLookupRequest) return
      this.lastRequestedCep = ""
      this.cepError = error instanceof HttpErrorResponse
        ? error.error?.error ?? "Não foi possível consultar o CEP. Tente novamente."
        : "Não foi possível consultar o CEP. Tente novamente."
    } finally {
      if (requestId === this.cepLookupRequest) this.cepLoading = false
    }
  }

  formatPhoneValue(event: CustomEvent): string {
    return formatPhone(String(event.detail.value ?? ""))
  }

  private autofilledAddress = ""
  private autofilledDistrict = ""

  private clearAutofilledAddress(): void {
    if (this.address === this.autofilledAddress) this.address = ""
    if (this.district === this.autofilledDistrict) this.district = ""
    this.autofilledAddress = ""
    this.autofilledDistrict = ""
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
        cep: this.cep,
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
