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
  private selectedPhoto?: string
  address = ""
  district = ""
  emergencyName = ""
  emergencyPhone = ""
  error = ""
  constructor() {
    effect(() => {
      const user = this.auth.currentUser()
      const profile = this.auth.victimProfile()
      if (!user || !profile) return
      this.name = user.name
      this.cpf = formatCpf(user.cpf)
      this.phone = user.phone
      this.photo = user.photo ?? ""
      this.address = profile.address
      this.district = profile.district
      this.emergencyName = profile.emergencyContactName
      this.emergencyPhone = profile.emergencyContactPhone
    })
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
    }
    reader.readAsDataURL(file)
  }

  async toggleEdit(): Promise<void> {
    if (this.editing) {
      this.error = ""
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
      } catch (error) {
        console.error("Profile update failed.", error)
        this.error = error instanceof HttpErrorResponse
          ? error.error?.error ?? "Não foi possível acessar o servidor."
          : "Não foi possível salvar as alterações."
        return
      }
    }
    this.editing = !this.editing
  }
}
