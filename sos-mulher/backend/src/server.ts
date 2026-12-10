import "dotenv/config"
import { randomUUID } from "node:crypto"
import { resolve } from "node:path"
import { fileURLToPath } from "node:url"
import express from "express"
import { rateLimit } from "express-rate-limit"
import helmet from "helmet"
import bcrypt from "bcryptjs"
import { z } from "zod"
import { eq, insertRow, selectRows, updateRows } from "./database.js"
import { issueToken, requireAuth, requireRole } from "./auth.js"
import type { AuthUser, OccurrenceStatus, TeamStatus } from "./types.js"
import { broadcastOccurrenceChange, occurrenceRealtimeTopic } from "./realtime.js"
import { ensurePrivateProfilePhotoBucket, InvalidPhotoError, signedPhotoUrl, uploadProfilePhoto } from "./storage.js"

const app = express()
const port = Number(process.env.PORT ?? 3000)
const host = process.env.HOST ?? "0.0.0.0"
app.disable("x-powered-by")
app.use("/api", helmet())
const capacitorOrigins = new Set(
  (process.env.CORS_ORIGINS ?? "https://localhost,http://localhost")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
)
app.use((request, response, next) => {
  const origin = request.headers.origin
  if (origin && capacitorOrigins.has(origin)) {
    response.setHeader("Access-Control-Allow-Origin", origin)
    response.setHeader("Vary", "Origin")
    response.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
    response.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization")
  }
  if (request.method === "OPTIONS") { response.status(204).end(); return }
  next()
})
app.use(express.json({ limit: "7mb" }))

class HttpError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}
const cpfSchema = z.string().transform((value) => value.replace(/\D/g, "")).refine((value) => value.length === 11, "CPF inválido.")
const cepSchema = z.string().transform((value) => value.replace(/\D/g, "")).refine((value) => value.length === 8, "CEP inválido.")
const registrationLoginSchema = z.string().trim().transform((value) => value.replace(/\s+/g, "").toUpperCase()).refine((value) => /^[A-Z0-9][A-Z0-9._/-]{1,31}$/.test(value), "Matrícula inválida.")
const phoneSchema = z.string().min(8).max(30)
const photoSchema = z.string().max(7_000_000).nullable().optional()
const registrationSchema = z.object({ name: z.string().trim().min(2).max(120), cpf: cpfSchema, cep: cepSchema, phone: phoneSchema, password: z.string().min(8).max(128), photo: photoSchema, address: z.string().trim().max(200).default(""), district: z.string().trim().max(100).default(""), emergencyContactName: z.string().trim().max(120).default(""), emergencyContactPhone: z.string().max(30).default(""), accepted: z.literal(true) })
const loginSchema = z.discriminatedUnion("role", [
  z.object({ role: z.literal("victim"), cpf: cpfSchema, password: z.string().min(1).max(128) }),
  z.object({ role: z.literal("agent"), registration: registrationLoginSchema, password: z.string().min(1).max(128) }),
])
const profileSchema = z.object({ name: z.string().trim().min(2).max(120).optional(), phone: phoneSchema.optional(), photo: photoSchema, address: z.string().trim().max(200).optional(), district: z.string().trim().max(100).optional(), emergencyContactName: z.string().trim().max(120).optional(), emergencyContactPhone: z.string().max(30).optional() }).refine((value) => Object.keys(value).length > 0, "Informe ao menos um campo.")
const parse = <T>(schema: z.ZodType<T>, body: unknown): T => { const result = schema.safeParse(body); if (!result.success) throw new HttpError(400, result.error.issues[0]?.message ?? "Dados inválidos."); return result.data }
const userFields = "id,role,name,phone,photo"
const victimLoginFields = `${userFields},cpf,password_hash`
const agentLoginFields = `${userFields},password_hash`
const profileFields = "id,user_id,cep,address,district,city,state,emergency_contact_name,emergency_contact_phone"
type DbUser = AuthUser & { cpf?: string | null; password_hash?: string }
type DbProfile = { id: string; user_id: string; cep: string | null; address: string; district: string; city: string; state: string; emergency_contact_name: string; emergency_contact_phone: string }
type DbOccurrence = { id: string; victim_user_id: string; status: OccurrenceStatus; created_at: string; assigned_team_id?: string; accepted_at?: string; finished_at?: string }
const userById = async (id: string, includeCpf = false) => (await selectRows<DbUser>("users", `select=${includeCpf ? `${userFields},cpf` : userFields}&id=${eq(id)}&limit=1`))[0]
const victimProfileByUserId = async (id: string) => (await selectRows<DbProfile>("victim_profiles", `select=${profileFields}&user_id=${eq(id)}&limit=1`))[0]
const formatProfile = (p?: DbProfile) => p ? ({ id: p.id, userId: p.user_id, cep: p.cep ?? undefined, address: p.address, district: p.district, city: p.city, state: p.state, emergencyContactName: p.emergency_contact_name, emergencyContactPhone: p.emergency_contact_phone }) : null
const formatUser = async (u: DbUser, includeCpf = false): Promise<AuthUser> => {
  let photo: string | undefined
  try { photo = await signedPhotoUrl(u.photo) }
  catch { console.warn("Não foi possível gerar o link temporário da foto; os demais dados foram mantidos.") }
  return { id: u.id, role: u.role, name: u.name, ...(includeCpf && u.role === "victim" && u.cpf ? { cpf: u.cpf } : {}), phone: u.phone, photo }
}
const sessionResponse = async (u: DbUser) => ({ token: issueToken({ id: u.id, role: u.role, name: u.name, phone: u.phone }), user: await formatUser(u, u.role === "victim"), profile: u.role === "victim" ? formatProfile(await victimProfileByUserId(u.id)) : null })
async function savePhotoForUser(userId: string, photo: string | null | undefined): Promise<string | null | undefined> {
  if (photo == null) return photo
  if (photo.startsWith("data:")) {
    try { return await uploadProfilePhoto(userId, photo) }
    catch (error) {
      if (error instanceof InvalidPhotoError) throw new HttpError(400, error.message)
      throw new HttpError(503, "Não foi possível armazenar a foto com segurança.")
    }
  }
  if (photo.startsWith(`${userId}/`) && !photo.includes("..") && !photo.includes("\\")) return photo
  throw new HttpError(400, "Selecione uma nova foto para atualizar a imagem do perfil.")
}
const occurrenceResponse = async (o: DbOccurrence, includeVictim = false) => {
  const result = { id: o.id, victimUserId: o.victim_user_id, status: o.status, createdAt: o.created_at, assignedTeamId: o.assigned_team_id, acceptedAt: o.accepted_at, finishedAt: o.finished_at } as Record<string, unknown>
  if (includeVictim) { const victim = await userById(o.victim_user_id); result.victim = victim ? await formatUser(victim) : null; result.profile = formatProfile(await victimProfileByUserId(o.victim_user_id)) }
  return result
}
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false })
const cepLookupLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: "draft-8", legacyHeaders: false })
app.get("/api/health", (_req, res) => res.json({ status: "ok", database: "supabase" }))

interface ViaCepResponse {
  logradouro?: string
  bairro?: string
  localidade?: string
  uf?: string
  erro?: boolean
}

async function lookupCep(value: string) {
  const cep = value.replace(/\D/g, "")
  if (!/^\d{8}$/.test(cep)) throw new HttpError(400, "CEP inválido.")

  let response: Response
  try {
    response = await fetch(`https://viacep.com.br/ws/${cep}/json/`, {
      signal: AbortSignal.timeout(5000),
    })
  } catch (error) {
    console.error("Falha ao consultar o ViaCEP.", error)
    throw new HttpError(503, "Serviço de consulta de CEP indisponível. Tente novamente.")
  }
  if (!response.ok) throw new HttpError(503, "Serviço de consulta de CEP indisponível. Tente novamente.")

  let result: ViaCepResponse
  try {
    result = await response.json() as ViaCepResponse
  } catch (error) {
    console.error("Resposta inválida do ViaCEP.", error)
    throw new HttpError(502, "Não foi possível interpretar a resposta do serviço de CEP.")
  }
  if (result.erro || !result.localidade || !result.uf) throw new HttpError(404, "CEP não encontrado.")
  if (result.uf !== "PE") throw new HttpError(400, "Por enquanto, o cadastro atende apenas endereços de Pernambuco.")

  return {
    cep,
    address: result.logradouro?.trim() ?? "",
    district: result.bairro?.trim() ?? "",
    city: result.localidade,
    state: result.uf,
  }
}

app.get("/api/cep/:cep", cepLookupLimiter, async (req, res) => {
  const cep = z.string().regex(/^\d{8}$/).parse(req.params.cep)
  res.json(await lookupCep(cep))
})

app.post("/api/auth/register", authLimiter, async (req, res) => {
  const input = parse(registrationSchema, req.body)
  const location = await lookupCep(input.cep)
  const duplicate = await selectRows<DbUser>("users", `select=id&cpf=${eq(input.cpf)}&limit=1`)
  if (duplicate.length) throw new HttpError(409, "Já existe uma conta cadastrada com este CPF.")
  const id = randomUUID(); const photo = await savePhotoForUser(id, input.photo)
  const user = await insertRow<DbUser>("users", { id, role: "victim", name: input.name, cpf: input.cpf, password_hash: bcrypt.hashSync(input.password, 12), phone: input.phone, photo: photo ?? null })
  await insertRow("victim_profiles", { id: randomUUID(), user_id: user.id, cep: location.cep, address: input.address, district: input.district, city: location.city, state: location.state, emergency_contact_name: input.emergencyContactName, emergency_contact_phone: input.emergencyContactPhone })
  res.status(201).json(await sessionResponse(user))
})
app.post("/api/auth/login", authLimiter, async (req, res) => {
  const input = parse(loginSchema, req.body)
  let row: DbUser | undefined
  if (input.role === "victim") {
    row = (await selectRows<DbUser>("users", `select=${victimLoginFields}&cpf=${eq(input.cpf)}&role=${eq("victim")}&limit=1`))[0]
  } else {
    const agent = (await selectRows<{ user_id: string }>("agents", `select=user_id&registration=${eq(input.registration)}&limit=1`))[0]
    if (agent) row = (await selectRows<DbUser>("users", `select=${agentLoginFields}&id=${eq(agent.user_id)}&role=${eq("agent")}&limit=1`))[0]
  }
  if (!row || !bcrypt.compareSync(input.password, row.password_hash ?? "")) throw new HttpError(401, "Identificador ou senha inválidos.")
  res.json(await sessionResponse(row))
})
app.get("/api/auth/me", requireAuth, async (req, res) => { const sessionUser = req.authUser!; const user = await userById(sessionUser.id, sessionUser.role === "victim"); if (!user) throw new HttpError(401, "Sessão inválida."); res.json({ user: await formatUser(user, sessionUser.role === "victim"), profile: user.role === "victim" ? formatProfile(await victimProfileByUserId(user.id)) : null }) })
app.patch("/api/profile", requireAuth, requireRole("victim"), async (req, res) => {
  const input = parse(profileSchema, req.body); const id = req.authUser!.id
  const users: Record<string, unknown> = {}; for (const f of ["name", "phone"] as const) if (f in input) users[f] = input[f] ?? null
  if ("photo" in input) users.photo = await savePhotoForUser(id, input.photo) ?? null
  const profile: Record<string, unknown> = {}; const map: Record<string, keyof typeof input> = { address: "address", district: "district", emergency_contact_name: "emergencyContactName", emergency_contact_phone: "emergencyContactPhone" }
  for (const [column, field] of Object.entries(map)) if (field in input) profile[column] = input[field]
  if (Object.keys(users).length) await updateRows("users", `id=${eq(id)}`, users)
  if (Object.keys(profile).length) await updateRows("victim_profiles", `user_id=${eq(id)}`, profile)
  const user = await userById(id); res.json({ user: user ? await formatUser(user) : null, profile: formatProfile(await victimProfileByUserId(id)) })
})
app.get("/api/teams", requireAuth, requireRole("agent"), async (_req, res) => {
  const rows = await selectRows<{ id: string; name: string; members: string[]; status: TeamStatus; base: string }>("teams", "select=id,name,members,status,base&order=name")
  res.json(rows)
})
app.get("/api/realtime/topic", requireAuth, requireRole("agent"), (_req, res) => {
  res.json({ topic: occurrenceRealtimeTopic() })
})
app.get("/api/occurrences", requireAuth, async (req, res) => {
  const user = req.authUser!; const query = user.role === "victim" ? `select=*&victim_user_id=${eq(user.id)}` : "select=*"
  const rows = await selectRows<DbOccurrence>("occurrences", `${query}&order=created_at.desc`)
  res.json(await Promise.all(rows.map((o) => occurrenceResponse(o, user.role === "agent"))))
})
app.post("/api/occurrences", requireAuth, requireRole("victim"), async (req, res) => {
  const user = req.authUser!; const profile = await victimProfileByUserId(user.id)
  if (!profile?.address?.trim()) throw new HttpError(400, "Cadastre o endereço da vítima no perfil antes de solicitar ajuda.")
  const active = await selectRows<DbOccurrence>("occurrences", `select=id&victim_user_id=${eq(user.id)}&status=neq.finished&limit=1`)
  if (active.length) throw new HttpError(409, "Você já tem um chamado ativo.")
  const row = await insertRow<DbOccurrence>("occurrences", { id: randomUUID(), victim_user_id: user.id, status: "open", created_at: new Date().toISOString(), latitude: null, longitude: null })
  void broadcastOccurrenceChange()
  res.status(201).json(await occurrenceResponse(row))
})
app.patch("/api/occurrences/:id/accept", requireAuth, requireRole("agent"), async (req, res) => {
  const id = z.string().uuid().parse(req.params.id); const occurrence = (await selectRows<DbOccurrence>("occurrences", `select=*&id=${eq(id)}&limit=1`))[0]
  if (!occurrence) throw new HttpError(404, "Ocorrência não encontrada."); if (occurrence.status !== "open") throw new HttpError(409, "A ocorrência não está mais em aberto.")
  const team = (await selectRows<{ id: string }>("teams", "select=id&status=eq.available&order=id&limit=1"))[0]; if (!team) throw new HttpError(409, "Não há equipes disponíveis no momento.")
  const acceptedAt = new Date().toISOString(); const updated = await updateRows<DbOccurrence>("occurrences", `id=${eq(id)}&status=eq.open`, { status: "accepted", assigned_team_id: team.id, accepted_at: acceptedAt })
  if (!updated.length) throw new HttpError(409, "A ocorrência não está mais em aberto.")
  await updateRows("teams", `id=${eq(team.id)}`, { status: "en-route" }); void broadcastOccurrenceChange(); res.json(await occurrenceResponse(updated[0], true))
})
app.patch("/api/occurrences/:id/finish", requireAuth, requireRole("agent"), async (req, res) => {
  const id = z.string().uuid().parse(req.params.id); const occurrence = (await selectRows<DbOccurrence>("occurrences", `select=*&id=${eq(id)}&limit=1`))[0]
  if (!occurrence) throw new HttpError(404, "Ocorrência não encontrada."); if (occurrence.status !== "accepted") throw new HttpError(409, "A ocorrência não está em atendimento.")
  const updated = await updateRows<DbOccurrence>("occurrences", `id=${eq(id)}&status=eq.accepted`, { status: "finished", finished_at: new Date().toISOString() })
  if (!updated.length) throw new HttpError(409, "A ocorrência não está em atendimento.")
  if (occurrence.assigned_team_id) await updateRows("teams", `id=${eq(occurrence.assigned_team_id)}`, { status: "available" })
  void broadcastOccurrenceChange()
  res.json(await occurrenceResponse(updated[0], true))
})
app.post("/api/support-requests", requireAuth, requireRole("agent"), async (req, res) => {
  const agent = req.authUser!; const previous = (await selectRows<Record<string, unknown>>("support_requests", `select=id,protocol,status,assigned_team_id,estimated_arrival_minutes,distance_km&agent_user_id=${eq(agent.id)}&order=created_at.desc&limit=1`))[0]
  if (previous) { res.json({ protocol: previous.protocol, status: previous.status, assignedTeamId: previous.assigned_team_id, estimatedArrivalMinutes: previous.estimated_arrival_minutes, distanceKm: previous.distance_km }); return }
  const team = (await selectRows<{ id: string }>("teams", "select=id&status=eq.available&order=id&limit=1"))[0]; if (!team) throw new HttpError(409, "Não há equipes disponíveis no momento.")
  const id = randomUUID(); const protocol = `AP-${new Date().getFullYear()}-${id.slice(0, 4).toUpperCase()}`
  await insertRow("support_requests", { id, protocol, agent_user_id: agent.id, status: "assigned", assigned_team_id: team.id, estimated_arrival_minutes: 4, distance_km: 1.8, created_at: new Date().toISOString() })
  await updateRows("teams", `id=${eq(team.id)}`, { status: "en-route" })
  res.status(201).json({ protocol, status: "assigned", assignedTeamId: team.id, estimatedArrivalMinutes: 4, distanceKm: 1.8 })
})

const frontendDirectory = fileURLToPath(new URL("../../www/", import.meta.url))
app.use(express.static(frontendDirectory))
app.use((request, response, next) => {
  if (request.method !== "GET" || request.path === "/api" || request.path.startsWith("/api/")) {
    next()
    return
  }
  response.sendFile(resolve(frontendDirectory, "index.html"), (error) => {
    if (error) next(error)
  })
})
app.use((_req, _res, next) => next(new HttpError(404, "Rota não encontrada.")))
app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (error instanceof HttpError) { res.status(error.status).json({ error: error.message }); return }
  if (error instanceof z.ZodError) { res.status(400).json({ error: error.issues[0]?.message ?? "Dados inválidos." }); return }
  if (error instanceof SyntaxError && "body" in error) { res.status(400).json({ error: "JSON inválido." }); return }
  console.error(error); res.status(500).json({ error: "Erro interno do servidor." })
})

const server = app.listen(port, host, () => console.log(`SOS Mulher disponível em ${host}:${port}`))
void ensurePrivateProfilePhotoBucket().then(
  () => console.log("Bucket privado de fotos do Supabase verificado."),
  () => console.warn("Bucket privado de fotos não pôde ser verificado; o servidor continua disponível."),
)
function shutdown(): void { server.close(() => process.exit(0)) }
process.on("SIGINT", shutdown); process.on("SIGTERM", shutdown)
