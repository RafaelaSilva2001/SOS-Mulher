import { Component, effect, inject } from "@angular/core"
import { HttpErrorResponse } from "@angular/common/http"
import { AuthController } from "../../controllers/auth.controller"
import { formatCpf, formatPhone } from "../../utils/masks"

@Component({
  standalone: false,
  templateUrl: "./profile.page.html",
})
export class ProfilePage {
  private readonly auth = inject(AuthController)
  editing = false
  name = ""
  cpf = ""
  phone = ""
  photo = ""
  photoFailed = false
  private photoRetrying = false
  private selectedPhoto?: string
  address = ""
  district = ""
  emergencyName = ""
  emergencyPhone = ""
  error = ""
  saving = false
  private editSnapshot?: { name: string; phone: string; photo: string; address: string; district: string; emergencyName: string; emergencyPhone: string }

  get nameInitials(): string {
    return this.name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "?"
  }

  constructor() {
    effect(() => {
      const user = this.auth.currentUser()
      const profile = this.auth.victimProfile()
      if (!user || !profile) return
      if (this.photo !== (user.photo ?? "")) this.photoFailed = false
      this.name = user.name
      this.cpf = formatCpf(user.cpf ?? "")
      this.phone = user.phone
      this.photo = user.photo ?? ""
      this.address = profile.address
      this.district = profile.district
      this.emergencyName = profile.emergencyContactName
      this.emergencyPhone = profile.emergencyContactPhone
    })
  }

  ionViewWillEnter(): void {
    this.photoFailed = false
  }

  maskPhone(event: CustomEvent): string {
    return formatPhone(String(event.detail.value ?? ""))
  }

  selectPhoto(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0]
    if (!file) return
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      this.error = "Escolha uma foto JPEG, PNG ou WebP de até 5 MB."
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      this.selectedPhoto = String(reader.result)
      this.photo = this.selectedPhoto
      this.photoFailed = false
    }
    reader.readAsDataURL(file)
  }

  async refreshPhoto(): Promise<void> {
    if (this.photoRetrying || this.photoFailed) return
    const failedPhoto = this.photo
    this.photoRetrying = true
    try {
      await this.auth.refreshSession()
      if (this.photo === failedPhoto) this.photoFailed = true
    } catch (error) {
      console.error("Não foi possível atualizar o acesso à foto do perfil.", error)
      this.photoFailed = true
    } finally {
      this.photoRetrying = false
    }
  }

  async toggleEdit(): Promise<void> {
    if (!this.editing) {
      this.editSnapshot = {
        name: this.name, phone: this.phone, photo: this.photo, address: this.address,
        district: this.district, emergencyName: this.emergencyName, emergencyPhone: this.emergencyPhone,
      }
      this.editing = true
      this.error = ""
      return
    }
    if (this.editing) {
      this.error = ""
      this.saving = true
      try {
        await this.auth.updateVictim(
          { name: this.name, phone: this.phone, photo: this.selectedPhoto },
          {
          address: this.address,
          district: this.district,
          emergencyContactName: this.emergencyName,
          emergencyContactPhone: this.emergencyPhone,
          },
        )
        this.selectedPhoto = undefined
        this.editSnapshot = undefined
      } catch (error) {
        console.error("Falha ao atualizar o perfil.", error)
        this.error = error instanceof HttpErrorResponse
          ? error.error?.error ?? "Não foi possível acessar o servidor."
          : "Não foi possível salvar as alterações."
        return
      } finally {
        this.saving = false
      }
    }
    this.editing = !this.editing
  }

  cancelEdit(): void {
    if (this.editSnapshot) {
      this.name = this.editSnapshot.name
      this.phone = this.editSnapshot.phone
      this.photo = this.editSnapshot.photo
      this.address = this.editSnapshot.address
      this.district = this.editSnapshot.district
      this.emergencyName = this.editSnapshot.emergencyName
      this.emergencyPhone = this.editSnapshot.emergencyPhone
    }
    this.selectedPhoto = undefined
    this.editSnapshot = undefined
    this.error = ""
    this.editing = false
  }
}
