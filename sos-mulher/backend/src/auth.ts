import type { NextFunction, Request, Response } from "express"
import { randomBytes } from "node:crypto"
import jwt from "jsonwebtoken"
import { selectRows, eq } from "./database.js"
import type { AuthUser, UserRole } from "./types.js"

const configuredSecret = process.env.JWT_SECRET
if (process.env.NODE_ENV === "production" && (!configuredSecret || configuredSecret.length < 32)) {
  throw new Error("JWT_SECRET must contain at least 32 characters in production.")
}
const jwtSecret = configuredSecret ?? randomBytes(32).toString("hex")
export function issueToken(user: AuthUser): string {
  return jwt.sign({ sub: user.id, role: user.role }, jwtSecret, { expiresIn: "8h" })
}

export async function requireAuth(request: Request, response: Response, next: NextFunction): Promise<void> {
  const authorization = request.header("authorization")
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : undefined
  if (!token) { response.status(401).json({ error: "Autenticação necessária." }); return }
  try {
    const payload = jwt.verify(token, jwtSecret)
    if (typeof payload === "string" || typeof payload.sub !== "string") { response.status(401).json({ error: "Sessão inválida." }); return }
    const rows = await selectRows<AuthUser>("users", `select=id,role,name,cpf,phone,photo&id=${eq(payload.sub)}&limit=1`)
    if (!rows[0]) { response.status(401).json({ error: "Sessão inválida." }); return }
    request.authUser = rows[0]
    next()
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) { response.status(401).json({ error: "Sessão inválida ou expirada." }); return }
    next(error)
  }
}

export function requireRole(...roles: UserRole[]) {
  return (request: Request, response: Response, next: NextFunction): void => {
    if (!request.authUser || !roles.includes(request.authUser.role)) { response.status(403).json({ error: "Acesso não autorizado." }); return }
    next()
  }
}
