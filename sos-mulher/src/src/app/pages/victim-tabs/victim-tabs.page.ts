import { Component, inject } from "@angular/core"
import { Router } from "@angular/router"
import { AuthController } from "../../controllers/auth.controller"

@Component({
  standalone: false,
  templateUrl: "./victim-tabs.page.html",
})
export class VictimTabsPage {
  private readonly auth = inject(AuthController)
  private readonly router = inject(Router)

  logout(): void {
    this.auth.logout()
    void this.router.navigateByUrl("/acesso")
  }
}
