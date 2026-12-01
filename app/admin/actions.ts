"use server"

import { revalidatePath, updateTag } from "next/cache"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { createAdminClient } from "@/lib/admin/supabase-admin"
import { checkCredentials, createSession, destroySession, requireAdmin } from "@/lib/admin/session"
import { getProductTable, type ProductField } from "@/lib/admin/product-schema"
import { TRANSLATIONS_CACHE_TAG, isLocale } from "@/lib/i18n/config"

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string }
export type LoginState = { error?: string } | undefined

const MAX_ATTEMPTS = 5
const WINDOW_SECONDS = 10 * 60
const MAX_USERNAME_LENGTH = 100

/**
 * Throttle keys. The IP comes from headers that Vercel sets itself (a client cannot forge them),
 * never from a client-supplied X-Forwarded-For entry. The username key keeps the limit effective
 * when the IP is unknown or rotates. Counters live in Postgres so they hold across serverless instances.
 */
async function throttleKeys(username: string) {
  const h = await headers()
  const ip = h.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || "unknown"
  return [`ip:${ip}`, `user:${username.toLowerCase()}`]
}

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").trim().slice(0, MAX_USERNAME_LENGTH)
  const password = String(formData.get("password") ?? "")
  if (!username || !password) return { error: "Enter your account and password." }

  const keys = await throttleKeys(username)
  const unavailable = { error: "The admin service is unavailable. Please try again shortly." }

  let supabase: ReturnType<typeof createAdminClient>
  try {
    supabase = createAdminClient()
  } catch {
    return unavailable
  }

  // Fail closed: if the throttle cannot be checked, do not allow password guessing.
  const { data: blocked, error: blockedError } = await supabase.rpc("admin_login_is_blocked", {
    p_keys: keys,
    p_max: MAX_ATTEMPTS,
  })
  if (blockedError) return unavailable
  if (blocked) return { error: "Too many attempts. Please wait a few minutes and try again." }

  let valid = false
  try {
    valid = await checkCredentials(username, password)
  } catch {
    return { error: "The admin service is unavailable. Please try again shortly." }
  }

  if (!valid) {
    await Promise.all(
      keys.map((key) => supabase.rpc("admin_login_register_failure", { p_key: key, p_window_seconds: WINDOW_SECONDS })),
    )
    return { error: "Incorrect account or password." }
  }

  await supabase.from("admin_login_attempts").delete().in("key", keys)
  await createSession(username)
  redirect("/admin")
}

export async function logoutAction() {
  await destroySession()
  redirect("/admin/login")
}

function coerce(field: ProductField, raw: unknown): { value: string | number | boolean | string[] | null } | { error: string } {
  if (field.type === "boolean") return { value: raw === true || raw === "true" }

  if (field.type === "images") {
    let parsed: unknown = []
    try {
      parsed = typeof raw === "string" ? JSON.parse(raw || "[]") : raw
    } catch {
      return { error: `${field.label} could not be read.` }
    }
    const urls = Array.isArray(parsed) ? parsed.filter((u): u is string => typeof u === "string" && /^https?:\/\//i.test(u)) : []
    return { value: Array.from(new Set(urls)) }
  }

  const text = typeof raw === "string" ? raw.trim() : raw == null ? "" : String(raw)
  if (text === "") {
    if (field.required) return { error: `${field.label} is required.` }
    return { value: null }
  }

  if (field.type === "number" || field.type === "integer") {
    const n = Number(text)
    if (!Number.isFinite(n)) return { error: `${field.label} must be a number.` }
    if (field.type === "integer" && !Number.isInteger(n)) return { error: `${field.label} must be a whole number.` }
    return { value: n }
  }

  if (field.type === "select" && !field.options?.some((o) => o.value === text)) {
    return { error: `${field.label} has an invalid value.` }
  }
  return { value: text }
}

export async function saveProductAction(
  table: string,
  id: string | null,
  values: Record<string, unknown>,
): Promise<ActionResult> {
  await requireAdmin()
  const config = getProductTable(table)
  if (!config) return { ok: false, error: "Unknown product table." }

  const payload: Record<string, string | number | boolean | string[] | null> = {}
  for (const field of config.fields) {
    if (field.showWhen && !field.showWhen.in.includes(String(values[field.showWhen.field] ?? ""))) {
      payload[field.name] = null
      continue
    }
    const result = coerce(field, values[field.name])
    if ("error" in result) return { ok: false, error: result.error }
    payload[field.name] = result.value
  }
  if (config.table === "chargers" || config.table === "batteries") {
    // voltage_v keeps the lowest supported voltage for older consumers of this column.
    payload.voltage_v = payload.voltage_option === "48" ? 48 : 36
  }
  if (payload.sort_order === null) payload.sort_order = 100
  payload.updated_at = new Date().toISOString()

  const supabase = createAdminClient()
  const query = id
    ? supabase.from(config.table).update(payload).eq("id", id).select("id").single()
    : supabase.from(config.table).insert(payload).select("id").single()
  const { data, error } = await query
  if (error) return { ok: false, error: error.message }

  revalidatePath("/admin")
  return { ok: true, id: (data as { id: string }).id }
}

export async function deleteProductAction(table: string, id: string): Promise<ActionResult> {
  await requireAdmin()
  const config = getProductTable(table)
  if (!config) return { ok: false, error: "Unknown product table." }

  const { error } = await createAdminClient().from(config.table).delete().eq("id", id)
  if (error) {
    const blocked = error.code === "23503"
    return {
      ok: false,
      error: blocked
        ? "This item is referenced by other records. Hide it from the configurator instead of deleting it."
        : error.message,
    }
  }
  revalidatePath("/admin")
  return { ok: true }
}

export type CableRouteInput = {
  defaultLengthMm: number
  minLengthMm: number | null
  maxLengthMm: number | null
  standardLengthsMm: number[]
  isActive: boolean
}

const isPositiveInt = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n > 0

export async function saveCableRouteAction(routeId: string, input: CableRouteInput): Promise<ActionResult> {
  await requireAdmin()
  if (typeof routeId !== "string" || routeId === "") return { ok: false, error: "Unknown cable." }

  const { defaultLengthMm, minLengthMm, maxLengthMm, isActive } = input
  const lengths = Array.from(new Set(Array.isArray(input.standardLengthsMm) ? input.standardLengthsMm : [])).sort((a, b) => a - b)

  if (!isPositiveInt(defaultLengthMm)) return { ok: false, error: "The nominal length must be a whole number of millimetres." }
  if (minLengthMm !== null && !isPositiveInt(minLengthMm)) return { ok: false, error: "The minimum length must be a whole number of millimetres." }
  if (maxLengthMm !== null && !isPositiveInt(maxLengthMm)) return { ok: false, error: "The maximum length must be a whole number of millimetres." }
  if (minLengthMm !== null && maxLengthMm !== null && minLengthMm > maxLengthMm) {
    return { ok: false, error: "The minimum length cannot be larger than the maximum length." }
  }
  if (lengths.length === 0 || !lengths.every(isPositiveInt)) {
    return { ok: false, error: "Add at least one standard length, as whole millimetres." }
  }
  if (!lengths.includes(defaultLengthMm)) return { ok: false, error: "The nominal length must also be one of the standard lengths." }
  if (minLengthMm !== null && lengths.some((mm) => mm < minLengthMm)) {
    return { ok: false, error: "A standard length is shorter than the minimum length." }
  }
  if (maxLengthMm !== null && lengths.some((mm) => mm > maxLengthMm)) {
    return { ok: false, error: "A standard length is longer than the maximum length." }
  }

  const supabase = createAdminClient()
  const { error: routeError } = await supabase
    .from("cable_routes")
    .update({
      default_length_mm: defaultLengthMm,
      min_length_mm: minLengthMm,
      max_length_mm: maxLengthMm,
      is_active: isActive === true,
      updated_at: new Date().toISOString(),
    })
    .eq("id", routeId)
  if (routeError) return { ok: false, error: routeError.message }

  const { data: existing, error: readError } = await supabase
    .from("cable_route_length_options")
    .select("id, length_mm")
    .eq("route_id", routeId)
  if (readError) return { ok: false, error: readError.message }

  const rows = (existing ?? []) as { id: string; length_mm: number }[]
  const removed = rows.filter((r) => !lengths.includes(r.length_mm)).map((r) => r.id)
  if (removed.length > 0) {
    const { error } = await supabase.from("cable_route_length_options").delete().in("id", removed)
    if (error) return { ok: false, error: error.message }
  }

  const known = new Map(rows.map((r) => [r.length_mm, r.id]))
  const added = lengths
    .filter((mm) => !known.has(mm))
    .map((mm) => ({ route_id: routeId, length_mm: mm, sort_order: (lengths.indexOf(mm) + 1) * 10, is_active: true }))
  if (added.length > 0) {
    const { error } = await supabase.from("cable_route_length_options").insert(added)
    if (error) return { ok: false, error: error.message }
  }

  for (const [mm, id] of known) {
    if (!lengths.includes(mm)) continue
    const { error } = await supabase
      .from("cable_route_length_options")
      .update({ sort_order: (lengths.indexOf(mm) + 1) * 10, is_active: true })
      .eq("id", id)
    if (error) return { ok: false, error: error.message }
  }

  revalidatePath("/admin")
  return { ok: true }
}

export type MotorControllerPair = { motorId: string; controllerId: string }

/** Replaces the full set of hub motor / controller compatibility pairs. */
export async function saveMotorControllerCompatibilityAction(pairs: MotorControllerPair[]): Promise<ActionResult> {
  await requireAdmin()
  if (!Array.isArray(pairs)) return { ok: false, error: "Invalid compatibility data." }

  const wanted = new Map<string, MotorControllerPair>()
  for (const pair of pairs) {
    if (typeof pair?.motorId !== "string" || typeof pair?.controllerId !== "string") {
      return { ok: false, error: "Invalid compatibility data." }
    }
    wanted.set(`${pair.motorId}:${pair.controllerId}`, { motorId: pair.motorId, controllerId: pair.controllerId })
  }

  const supabase = createAdminClient()
  const { data: existing, error: readError } = await supabase
    .from("motor_controller_compatibility")
    .select("id, motor_id, controller_id")
  if (readError) return { ok: false, error: readError.message }

  const rows = (existing ?? []) as { id: string; motor_id: string; controller_id: string }[]
  const known = new Set(rows.map((r) => `${r.motor_id}:${r.controller_id}`))
  const removed = rows.filter((r) => !wanted.has(`${r.motor_id}:${r.controller_id}`)).map((r) => r.id)
  const added = [...wanted.entries()]
    .filter(([key]) => !known.has(key))
    .map(([, p]) => ({ motor_id: p.motorId, controller_id: p.controllerId }))

  if (removed.length > 0) {
    const { error } = await supabase.from("motor_controller_compatibility").delete().in("id", removed)
    if (error) return { ok: false, error: error.message }
  }
  if (added.length > 0) {
    const { error } = await supabase.from("motor_controller_compatibility").insert(added)
    if (error) return { ok: false, error: error.message }
  }

  revalidatePath("/admin")
  return { ok: true }
}

export async function saveContentAction(entries: { key: string; value: string }[]): Promise<ActionResult> {
  await requireAdmin()
  if (!Array.isArray(entries) || entries.length === 0) return { ok: true }

  const supabase = createAdminClient()
  const stamp = new Date().toISOString()
  for (const entry of entries) {
    if (typeof entry.key !== "string" || typeof entry.value !== "string") {
      return { ok: false, error: "Invalid content entry." }
    }
    const { error } = await supabase
      .from("site_content")
      .update({ value: entry.value.trim(), updated_at: stamp })
      .eq("key", entry.key)
    if (error) return { ok: false, error: error.message }
  }
  revalidatePath("/admin")
  return { ok: true }
}

export async function saveInviteCodeAction(code: string): Promise<ActionResult> {
  await requireAdmin()
  const value = typeof code === "string" ? code.trim() : ""
  if (value.length < 4) return { ok: false, error: "The invite code must be at least 4 characters." }
  if (value.length > 64) return { ok: false, error: "The invite code is too long." }

  const { error } = await createAdminClient()
    .from("app_settings")
    .upsert({ key: "signup_invite_code", value, updated_at: new Date().toISOString() }, { onConflict: "key" })
  if (error) return { ok: false, error: error.message }

  revalidatePath("/admin")
  return { ok: true }
}

const MAX_TRANSLATION_LENGTH = 4000

/** An empty value removes the override so the bundled default applies again. */
export async function saveTranslationsAction(
  locale: string,
  entries: { source: string; value: string }[],
): Promise<ActionResult> {
  await requireAdmin()
  if (!isLocale(locale)) return { ok: false, error: "Unknown language." }
  if (!Array.isArray(entries) || entries.length === 0) return { ok: true }

  const upserts: { locale: string; source: string; value: string; updated_at: string }[] = []
  const removals: string[] = []
  const stamp = new Date().toISOString()

  for (const entry of entries) {
    if (typeof entry.source !== "string" || typeof entry.value !== "string" || entry.source.trim() === "") {
      return { ok: false, error: "Invalid translation entry." }
    }
    const value = entry.value.trim()
    if (value.length > MAX_TRANSLATION_LENGTH) return { ok: false, error: "A translation is too long." }
    if (value === "") removals.push(entry.source)
    else upserts.push({ locale, source: entry.source, value, updated_at: stamp })
  }

  const supabase = createAdminClient()
  if (upserts.length > 0) {
    const { error } = await supabase.from("site_translations").upsert(upserts, { onConflict: "locale,source" })
    if (error) return { ok: false, error: error.message }
  }
  if (removals.length > 0) {
    const { error } = await supabase.from("site_translations").delete().eq("locale", locale).in("source", removals)
    if (error) return { ok: false, error: error.message }
  }

  updateTag(TRANSLATIONS_CACHE_TAG)
  revalidatePath("/", "layout")
  return { ok: true }
}
