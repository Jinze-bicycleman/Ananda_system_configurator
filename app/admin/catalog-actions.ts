"use server"

import { revalidatePath } from "next/cache"
import { createAdminClient } from "@/lib/admin/supabase-admin"
import { requireAdmin } from "@/lib/admin/session"
import { LAYERS, VARIANT_FIELDS, buildVariantKey, buildVariantLabel, type LayerKind } from "@/lib/admin/catalog-layers"
import { formatDisplay, normalizeKey } from "@/lib/text-normalize"

export type CatalogResult = { ok: true; id?: string; count?: number } | { ok: false; error: string }

type Values = Record<string, unknown>

const num = (raw: unknown): number | null | "bad" => {
  if (raw === null || raw === undefined || String(raw).trim() === "") return null
  const n = Number(raw)
  return Number.isFinite(n) ? n : "bad"
}

function dbError(error: { code?: string; message: string }): string {
  if (error.code === "23505") return "A record with the same name or the same combination already exists."
  if (error.code === "23503") return "This record is referenced by other records. Hide it instead of deleting it."
  return error.message
}

export async function saveModelAction(kind: LayerKind, id: string | null, values: Values): Promise<CatalogResult> {
  await requireAdmin()
  const layer = LAYERS[kind]
  if (!layer) return { ok: false, error: "Unknown catalog." }

  const name = formatDisplay(String(values.name ?? ""))
  if (!name) return { ok: false, error: "Model name is required." }
  const type = String(values.type ?? "")
  if (!layer.typeOptions.some((o) => o.value === type)) return { ok: false, error: "Choose a motor type." }

  const images = Array.isArray(values.image_urls)
    ? (values.image_urls as unknown[]).filter((u): u is string => typeof u === "string" && /^https?:\/\//i.test(u))
    : []
  const sort = num(values.sort_order)
  if (sort === "bad") return { ok: false, error: "Display order must be a number." }

  const payload: Record<string, unknown> = {
    name,
    name_key: normalizeKey(name),
    [layer.typeColumn]: type,
    image_url: typeof values.image_url === "string" && values.image_url ? values.image_url : null,
    image_urls: Array.from(new Set(images)),
    short_description: String(values.short_description ?? "").trim() || null,
    datasheet_url: String(values.datasheet_url ?? "").trim() || null,
    is_active: values.is_active === true,
    sort_order: sort ?? 100,
    updated_at: new Date().toISOString(),
  }
  if (kind === "motors") payload.is_recommended = values.is_recommended === true

  const supabase = createAdminClient()
  const query = id
    ? supabase.from(layer.modelTable).update(payload).eq("id", id).select("id").single()
    : supabase.from(layer.modelTable).insert(payload).select("id").single()
  const { data, error } = await query
  if (error) return { ok: false, error: dbError(error) }

  // Keep the legacy columns on variant rows in step with the model.
  if (id) {
    const sync: Record<string, unknown> = { model: name, [layer.typeColumn]: type === "both" ? "hub" : type }
    await supabase.from(layer.variantTable).update(sync).eq("model_id", id)
  }
  revalidatePath("/admin")
  return { ok: true, id: (data as { id: string }).id }
}

export async function deleteModelAction(kind: LayerKind, id: string): Promise<CatalogResult> {
  await requireAdmin()
  const layer = LAYERS[kind]
  if (!layer) return { ok: false, error: "Unknown catalog." }
  const supabase = createAdminClient()
  const { count } = await supabase.from(layer.variantTable).select("id", { count: "exact", head: true }).eq("model_id", id)
  if ((count ?? 0) > 0) return { ok: false, error: "Delete this model's variants first, or hide the model instead." }
  const { error } = await supabase.from(layer.modelTable).delete().eq("id", id)
  if (error) return { ok: false, error: dbError(error) }
  revalidatePath("/admin")
  return { ok: true }
}

function buildVariantPayload(
  kind: LayerKind,
  modelType: string,
  values: Values,
): { payload: Record<string, unknown> } | { error: string } {
  const isHub = modelType === "hub"
  const payload: Record<string, unknown> = {}
  for (const f of VARIANT_FIELDS[kind]) {
    if (f.hubOnly && !isHub) {
      payload[f.name] = f.type === "boolean" ? false : null
      continue
    }
    const raw = values[f.name]
    switch (f.type) {
      case "boolean":
        payload[f.name] = raw === true
        break
      case "tags": {
        const list = Array.isArray(raw) ? raw : []
        const nums = list.map(Number)
        if (nums.some((n) => !Number.isInteger(n) || n <= 0)) return { error: `${f.label} must be whole, positive numbers.` }
        payload[f.name] = Array.from(new Set(nums)).sort((a, b) => a - b)
        break
      }
      case "number":
      case "integer":
      case "frame": {
        const n = num(raw)
        if (n === "bad") return { error: `${f.label} must be a number.` }
        if (n !== null && f.type !== "number" && !Number.isInteger(n)) return { error: `${f.label} must be a whole number.` }
        payload[f.name] = n
        break
      }
      case "select": {
  const text = f.name === "communication_protocol" && /^can$/i.test(String(raw ?? "").trim()) ? "CAN bus" : String(raw ?? "").trim()
  if (!text) {
  if (f.required) return { error: `${f.label} is required.` }
          payload[f.name] = null
          break
        }
        if (!f.options?.some((o) => o.value === text)) return { error: `${f.label} has an invalid value.` }
        payload[f.name] = f.name === "voltage_v" ? Number(text) : text
        break
      }
      default: {
        const text = String(raw ?? "").trim()
        payload[f.name] = text ? formatDisplay(text) : null
      }
    }
  }
  if (payload.sort_order === null) payload.sort_order = 100
  return { payload }
}

async function loadModel(kind: LayerKind, modelId: string) {
  const layer = LAYERS[kind]
  const { data } = await createAdminClient().from(layer.modelTable).select(`id, name, ${layer.typeColumn}`).eq("id", modelId).single()
  if (!data) return null
  const row = data as unknown as Record<string, string>
  return { id: row.id, name: row.name, type: row[layer.typeColumn] }
}

function finishVariant(kind: LayerKind, model: { id: string; name: string; type: string }, payload: Record<string, unknown>) {
  const layer = LAYERS[kind]
  payload.model_id = model.id
  payload.model = model.name
  payload[layer.typeColumn] = model.type === "both" ? "hub" : model.type
  payload.variant_key = buildVariantKey(kind, payload)
  if (!payload.variant_label) payload.variant_label = buildVariantLabel(payload) || null
  payload.updated_at = new Date().toISOString()
  return payload
}

export async function saveVariantAction(kind: LayerKind, modelId: string, id: string | null, values: Values): Promise<CatalogResult> {
  await requireAdmin()
  const layer = LAYERS[kind]
  if (!layer) return { ok: false, error: "Unknown catalog." }
  const model = await loadModel(kind, modelId)
  if (!model) return { ok: false, error: "Model not found." }

  const built = buildVariantPayload(kind, model.type, values)
  if ("error" in built) return { ok: false, error: built.error }
  const payload = finishVariant(kind, model, built.payload)

  const supabase = createAdminClient()
  const query = id
    ? supabase.from(layer.variantTable).update(payload).eq("id", id).eq("model_id", modelId).select("id").single()
    : supabase.from(layer.variantTable).insert(payload).select("id").single()
  const { data, error } = await query
  if (error) return { ok: false, error: dbError(error) }
  revalidatePath("/admin")
  return { ok: true, id: (data as { id: string }).id }
}

export async function deleteVariantAction(kind: LayerKind, id: string): Promise<CatalogResult> {
  await requireAdmin()
  const layer = LAYERS[kind]
  if (!layer) return { ok: false, error: "Unknown catalog." }
  const { error } = await createAdminClient().from(layer.variantTable).delete().eq("id", id)
  if (error) return { ok: false, error: dbError(error) }
  revalidatePath("/admin")
  return { ok: true }
}

export type GenerateInput = {
  voltages: string[]
  ratedPowers: string[]
  protocols: string[]
  driveWhich: string[]
  frameOpenings: string[]
  pedalSensing: string[]
}

/** Creates one row per combination; combinations that already exist are skipped. */
export async function generateVariantsAction(kind: LayerKind, modelId: string, input: GenerateInput): Promise<CatalogResult> {
  await requireAdmin()
  const layer = LAYERS[kind]
  if (!layer) return { ok: false, error: "Unknown catalog." }
  const model = await loadModel(kind, modelId)
  if (!model) return { ok: false, error: "Model not found." }
  const isHub = kind === "motors" && model.type === "hub"

  const pick = (list: string[] | undefined, fallback: (string | null)[]) => (Array.isArray(list) && list.length ? list : fallback)
  const voltages = pick(input.voltages, [])
  if (voltages.length === 0) return { ok: false, error: "Pick at least one voltage." }
  const powers = pick(input.ratedPowers, [null])
  const protocols = pick(input.protocols, [null])
  const drives = isHub ? pick(input.driveWhich, []) : [null]
  if (isHub && drives.length === 0) return { ok: false, error: "Pick at least one drive position." }
  const frames = isHub ? pick(input.frameOpenings, [null]) : [null]
  const pedals = kind === "motors" ? pick(input.pedalSensing, [null]) : [null]

  if (voltages.length * powers.length * protocols.length * drives.length * frames.length * pedals.length > 200) {
    return { ok: false, error: "That would create more than 200 variants. Narrow the selection." }
  }

  const supabase = createAdminClient()
  const { data: existing } = await supabase.from(layer.variantTable).select("variant_key").eq("model_id", modelId)
  const known = new Set((existing ?? []).map((r) => (r as { variant_key: string }).variant_key))

  const rows: Record<string, unknown>[] = []
  for (const v of voltages) for (const p of powers) for (const c of protocols) for (const d of drives) for (const f of frames) for (const ps of pedals) {
    const power = p === null ? null : Number(p)
    const frame = f === null ? null : Number(f)
    if ((power !== null && !Number.isInteger(power)) || (frame !== null && !Number.isInteger(frame))) {
      return { ok: false, error: "Power and frame opening must be whole numbers." }
    }
    const row: Record<string, unknown> = {
      voltage_v: Number(v),
      rated_power_w: power,
      communication_protocol: c,
      drive_position: d,
      frame_opening_mm: frame,
      is_active: true,
      sort_order: 100,
    }
    if (kind === "motors") {
      row.pedal_sensing = ps
      row.speed_limits_kmh = []
      row.integrated_torque_sensor = false
    }
    finishVariant(kind, model, row)
    if (!known.has(String(row.variant_key))) {
      known.add(String(row.variant_key))
      rows.push(row)
    }
  }
  if (rows.length === 0) return { ok: true, count: 0 }
  const { error } = await supabase.from(layer.variantTable).insert(rows)
  if (error) return { ok: false, error: dbError(error) }
  revalidatePath("/admin")
  return { ok: true, count: rows.length }
}
