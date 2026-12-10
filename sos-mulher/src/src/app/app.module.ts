import { NgModule } from "@angular/core"
import { HTTP_INTERCEPTORS, HttpClientModule } from "@angular/common/http"
import { BrowserModule } from "@angular/platform-browser"
import { FormsModule } from "@angular/forms"
import { RouteReuseStrategy } from "@angular/router"
import { ActionNotificationInterceptor } from "./services/action-notification.interceptor"
import { IonicModule, IonicRouteStrategy } from "@ionic/angular"
import { AppComponent } from "./app.component"
import { AppRoutingModule } from "./routes/app-routing.module"
import { AgentDashboardPage } from "./pages/painel-agente/agent-dashboard.page"
import { AgentTabsPage } from "./pages/abas-agente/agent-tabs.page"
import { LoginPage } from "./pages/acesso/login.page"
import { OccurrenceDetailPage } from "./pages/detalhe-ocorrencia/occurrence-detail.page"
import { ProfilePage } from "./pages/perfil/profile.page"
import { RegisterPage } from "./pages/cadastro/register.page"
import { SupportStatusPage } from "./pages/status-apoio/support-status.page"
import { TeamsPage } from "./pages/equipes/teams.page"
import { VictimHomePage } from "./pages/inicio-vitima/victim-home.page"
import { VictimTabsPage } from "./pages/abas-vitima/victim-tabs.page"

@NgModule({
  declarations: [
    AppComponent,
    LoginPage,
    RegisterPage,
    VictimTabsPage,
    VictimHomePage,
    ProfilePage,
    AgentTabsPage,
    AgentDashboardPage,
    OccurrenceDetailPage,
    TeamsPage,
    SupportStatusPage,
  ],
  imports: [
    BrowserModule,
    FormsModule,
    HttpClientModule,
    IonicModule.forRoot({ mode: "md" }),
    AppRoutingModule,
  ],
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    { provide: HTTP_INTERCEPTORS, useClass: ActionNotificationInterceptor, multi: true },
  ],
  bootstrap: [AppComponent],
})
export class AppModule {}
