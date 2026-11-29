import { supabaseAdminHeaders, supabaseUrl } from "./supabase-admin.js"

type Row = Record<string, unknown>

const restUrl = `${supabaseUrl}/rest/v1`

// O banco usa nomes em português; esta camada mantém os nomes esperados pela API do app.
const schemas: Record<string, { tabela: string; colunas: Record<string, string> }> = {
  teams: { tabela: "equipes", colunas: { id: "id", name: "nome", members: "membros", status: "status", base: "base" } },
  users: { tabela: "usuarios", colunas: { id: "id", role: "papel", name: "nome", cpf: "cpf", password_hash: "hash_senha", phone: "telefone", photo: "foto" } },
  victim_profiles: { tabela: "perfis_vitimas", colunas: { id: "id", user_id: "usuario_id", cep: "cep", address: "endereco", district: "bairro", city: "cidade", state: "uf", emergency_contact_name: "nome_contato_emergencia", emergency_contact_phone: "telefone_contato_emergencia" } },
  agents: { tabela: "agentes", colunas: { id: "id", user_id: "usuario_id", registration: "matricula", team_id: "equipe_id" } },
  occurrences: { tabela: "ocorrencias", colunas: { id: "id", victim_user_id: "usuario_vitima_id", status: "status", created_at: "criada_em", latitude: "latitude", longitude: "longitude", assigned_team_id: "equipe_designada_id", accepted_at: "aceita_em", finished_at: "finalizada_em" } },
  support_requests: { tabela: "solicitacoes_apoio", colunas: { id: "id", protocol: "protocolo", agent_user_id: "usuario_agente_id", status: "status", assigned_team_id: "equipe_designada_id", estimated_arrival_minutes: "minutos_estimados_chegada", distance_km: "distancia_km", created_at: "criada_em" } },
}

const valores: Record<string, Record<string, string>> = {
  "teams.status": { available: "disponivel", "en-route": "a_caminho", "in-service": "em_atendimento" },
  "users.role": { victim: "vitima", agent: "agente" },
  "occurrences.status": { open: "aberta", accepted: "aceita", finished: "finalizada" },
  "support_requests.status": { searching: "buscando", assigned: "atribuida" },
}
function translateValue(table: string, column: string, value: unknown, toPortuguese: boolean): unknown {
  if (typeof value !== "string") return value
  const map = valores[`${table}.${column}`]
  if (!map) return value
  if (toPortuguese) return map[value] ?? value
  return Object.entries(map).find(([, portuguese]) => portuguese === value)?.[0] ?? value
}

function schemaFor(table: string) {
  const schema = schemas[table]
  if (!schema) throw new Error(`Tabela não mapeada: ${table}`)
  return schema
}
function translateQuery(table: string, query: string): string {
  const columns = schemaFor(table).colunas
  return query.split("&").map((part) => {
    const separator = part.indexOf("=")
    if (separator < 0) return part
    const key = part.slice(0, separator)
    const value = part.slice(separator + 1)
    if (key === "select") return `${key}=${value.split(",").map((name) => columns[name] ?? name).join(",")}`
    if (key === "order") return `${key}=${value.split(",").map((order) => { const [column, ...suffix] = order.split("."); return [columns[column] ?? column, ...suffix].join(".") }).join(",")}`
    const operator = value.match(/^(eq|neq|gt|gte|lt|lte|like|ilike)\.(.*)$/)
    if (!operator) return `${columns[key] ?? key}=${value}`
    let filterValue = operator[2]
    try { filterValue = decodeURIComponent(filterValue) } catch { /* mantém o filtro original */ }
    const translated = translateValue(table, key, filterValue, true)
    return `${columns[key] ?? key}=${operator[1]}.${encodeURIComponent(String(translated))}`
  }).join("&")
}
function translateRow(table: string, row: Row): Row {
  const columns = schemaFor(table).colunas
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [columns[key] ?? key, translateValue(table, key, value, true)]))
}
function restoreRow<T>(table: string, row: Row): T {
  const reverse = Object.fromEntries(Object.entries(schemaFor(table).colunas).map(([english, portuguese]) => [portuguese, english]))
  return Object.fromEntries(Object.entries(row).map(([key, value]) => {
    const english = reverse[key] ?? key
    return [english, translateValue(table, english, value, false)]
  })) as T
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${restUrl}/${path}`, {
    ...init,
    headers: {
      ...supabaseAdminHeaders(),
      "Content-Type": "application/json",
      ...(init.body ? { Prefer: "return=representation" } : {}),
      ...init.headers,
    },
  })
  const text = await response.text()
  if (!response.ok) {
    const code = text.match(/"code"\s*:\s*"([A-Z0-9]+)"/)?.[1]
    console.error("Erro na API REST do Supabase", {
      status: response.status,
      resource: path.split("?")[0],
      ...(code ? { code } : {}),
    })
    throw new Error("Falha ao acessar o banco de dados.")
  }
  return (text ? JSON.parse(text) : null) as T
}

export async function selectRows<T>(table: string, query: string): Promise<T[]> {
  const schema = schemaFor(table)
  const rows = await request<Row[]>(`${schema.tabela}?${translateQuery(table, query)}`)
  return rows.map((row) => restoreRow<T>(table, row))
}
export async function insertRow<T>(table: string, values: Row): Promise<T> {
  const schema = schemaFor(table)
  const rows = await request<Row[]>(schema.tabela, { method: "POST", body: JSON.stringify(translateRow(table, values)) })
  if (!rows?.[0]) throw new Error("O banco não retornou o registro criado.")
  return restoreRow<T>(table, rows[0])
}
export async function updateRows<T>(table: string, query: string, values: Row): Promise<T[]> {
  const schema = schemaFor(table)
  const rows = await request<Row[]>(`${schema.tabela}?${translateQuery(table, query)}`, { method: "PATCH", body: JSON.stringify(translateRow(table, values)) })
  return rows.map((row) => restoreRow<T>(table, row))
}
export function eq(value: string): string { return `eq.${encodeURIComponent(value)}` }
