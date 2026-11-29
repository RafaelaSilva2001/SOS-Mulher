import { HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest, HttpResponse } from "@angular/common/http"
import { inject, Injectable } from "@angular/core"
import { ToastController } from "@ionic/angular"
import { catchError, Observable, tap, throwError } from "rxjs"

interface ActionFeedback {
  success: string
  failure: string
}

function feedbackFor(request: HttpRequest<unknown>): ActionFeedback | null {
  const method = request.method.toUpperCase()
  const path = request.url.split(/[?#]/, 1)[0].toLowerCase()

  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return null
  if (method === "POST" && /\/auth\/login\/?$/.test(path)) return null

  if (method === "POST" && /\/auth\/register\/?$/.test(path)) {
    return { success: "Cadastro realizado com sucesso.", failure: "Não foi possível concluir o cadastro." }
  }
  if (method === "PATCH" && /\/profile\/?$/.test(path)) {
    return { success: "Alterações do perfil salvas.", failure: "Não foi possível atualizar o perfil." }
  }
  if (method === "POST" && /\/occurrences\/?$/.test(path)) {
    return { success: "Chamado registrado com sucesso.", failure: "Não foi possível registrar o chamado." }
  }
  if (method === "PATCH" && /\/occurrences\/[^/]+\/accept\/?$/.test(path)) {
    return { success: "Chamado aceito com sucesso.", failure: "Não foi possível aceitar o chamado." }
  }
  if (method === "PATCH" && /\/occurrences\/[^/]+\/finish\/?$/.test(path)) {
    return { success: "Atendimento finalizado com sucesso.", failure: "Não foi possível finalizar o atendimento." }
  }
  if (method === "POST" && /\/support-requests\/?$/.test(path)) {
    return { success: "Pedido de apoio registrado.", failure: "Não foi possível registrar o pedido de apoio." }
  }
  if (method === "DELETE") {
    return { success: "Item excluído com sucesso.", failure: "Não foi possível excluir o item." }
  }
  if (method === "POST") {
    return { success: "Cadastro realizado com sucesso.", failure: "Não foi possível concluir o cadastro." }
  }
  if (method === "PUT" || method === "PATCH") {
    return { success: "Alterações salvas com sucesso.", failure: "Não foi possível salvar as alterações." }
  }

  return null
}

@Injectable()
export class ActionNotificationInterceptor implements HttpInterceptor {
  private readonly toastController = inject(ToastController)

  intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    const feedback = feedbackFor(request)
    if (!feedback) return next.handle(request)

    return next.handle(request).pipe(
      tap((event) => {
        if (event instanceof HttpResponse && event.ok) {
          this.showToast(feedback.success, "success")
        }
      }),
      catchError((error: unknown) => {
        const message = error instanceof HttpErrorResponse &&
            typeof error.error?.error === "string"
          ? error.error.error
          : feedback.failure
        this.showToast(message, "danger")
        return throwError(() => error)
      }),
    )
  }

  private showToast(message: string, color: "success" | "danger"): void {
    void this.toastController.create({
      message,
      color,
      duration: 3500,
      position: "top",
      buttons: [{ text: "Fechar", role: "cancel" }],
      cssClass: "action-feedback-toast",
    }).then((toast) => toast.present()).catch((error: unknown) => {
      console.error("Não foi possível exibir a notificação da ação.", error)
    })
  }
}
