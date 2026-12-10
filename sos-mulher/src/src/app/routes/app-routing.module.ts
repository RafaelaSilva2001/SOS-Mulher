import { NgModule } from "@angular/core"
import { PreloadAllModules, RouterModule, Routes } from "@angular/router"
import { AgentDashboardPage } from "../pages/painel-agente/agent-dashboard.page"
import { AgentTabsPage } from "../pages/abas-agente/agent-tabs.page"
import { LoginPage } from "../pages/acesso/login.page"
import { OccurrenceDetailPage } from "../pages/detalhe-ocorrencia/occurrence-detail.page"
import { ProfilePage } from "../pages/perfil/profile.page"
import { RegisterPage } from "../pages/cadastro/register.page"
import { SupportStatusPage } from "../pages/status-apoio/support-status.page"
import { TeamsPage } from "../pages/equipes/teams.page"
import { VictimHomePage } from "../pages/inicio-vitima/victim-home.page"
import { VictimTabsPage } from "../pages/abas-vitima/victim-tabs.page"

const routes: Routes = [
  { path: "acesso", component: LoginPage },
  { path: "cadastro", component: RegisterPage },
  {
    path: "vitima",
    component: VictimTabsPage,
    children: [
      { path: "inicio", component: VictimHomePage },
      { path: "perfil", component: ProfilePage },
      { path: "", pathMatch: "full", redirectTo: "inicio" },
    ],
  },
  {
    path: "agente",
    component: AgentTabsPage,
    children: [
      { path: "ocorrencias", component: AgentDashboardPage },
      { path: "ocorrencias/:id", component: OccurrenceDetailPage },
      { path: "equipes", component: TeamsPage },
      { path: "apoio", component: SupportStatusPage },
      { path: "", pathMatch: "full", redirectTo: "ocorrencias" },
    ],
  },
  { path: "", pathMatch: "full", redirectTo: "acesso" },
  { path: "**", redirectTo: "acesso" },
]

@NgModule({
  imports: [
    RouterModule.forRoot(routes, {
      preloadingStrategy: PreloadAllModules,
    }),
  ],
  exports: [RouterModule],
})
export class AppRoutingModule {}
