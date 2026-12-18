// Builds models and variants from the existing motors / controllers rows.
// Run after 001_catalog_layers.sql. Needs the `pg` package and POSTGRES_URL in the environment.
// Idempotent: only rows without a model_id are touched; legacy columns are never modified.
import pg from "pg"

const normalizeKey = (s) => String(s ?? "").normalize("NFKC").toLowerCase().replace(/\s*-\s*/g, "-").replace(/\s+/g, " ").trim()
const display = (s) => {
  const t = String(s ?? "").replace(/\s*-\s*/g, "-").replace(/\s+/g, " ").trim()
  return t
    .split("-")
    .map((w) => (/\d/.test(w) ? w.toUpperCase() : w.toLowerCase()))
    .join("-")
    .replace(/^./, (c) => c.toUpperCase())
}
const baseName = (legacy) => normalizeKey(legacy).split("-")[0].toUpperCase()

const PROTOCOL = { CAN: "CAN bus", UART: "UART" }
const POSITION = { front: "Front", rear: "Rear" }
const motorKey = (r) =>
  [r.voltage_v, r.rated_power_w ?? "", r.communication_protocol ?? "", r.drive_position ?? "", r.pedal_sensing ?? "", r.frame_opening_mm ?? ""].join("|")
const motorLabel = (r) =>
  [
    `${r.voltage_v}V`,
    r.rated_power_w != null ? `${r.rated_power_w}W` : null,
    r.communication_protocol ? (PROTOCOL[r.communication_protocol] ?? r.communication_protocol) : null,
    r.drive_position ? POSITION[r.drive_position] : null,
  ]
    .filter(Boolean)
    .join(" · ")
const controllerKey = (r) => [r.voltage_v, r.rated_power_w ?? "", r.communication_protocol ?? ""].join("|")

const client = new pg.Client({
  connectionString: process.env.POSTGRES_URL.replace(/[?&]sslmode=[^&]*/, "").replace(/[?&]supa=[^&]*/, ""),
  ssl: { rejectUnauthorized: false },
})
await client.connect()

async function migrate({ table, modelTable, keyFn, labelFn, typeColumn, modelType }) {
  const { rows } = await client.query(`select * from ${table} where model_id is null order by sort_order, model`)
  const groups = new Map()
  for (const r of rows) {
    const key = normalizeKey(baseName(r.model))
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(r)
  }
  for (const [key, list] of groups) {
    const pick = (f) => list.map((r) => r[f]).find((v) => v != null && v !== "" && !(Array.isArray(v) && v.length === 0))
    const name = display(baseName(list[0].model))
    const type = modelType(list)
    const cols = ["name", "name_key", typeColumn, "image_url", "image_path", "image_urls", "datasheet_url", "short_description", "is_active", "sort_order"]
    const vals = [name, key, type, pick("image_url") ?? null, pick("image_path") ?? null, pick("image_urls") ?? [], pick("datasheet_url") ?? null, pick("short_description") ?? null, list.some((r) => r.is_active), Math.min(...list.map((r) => r.sort_order))]
    if (table === "motors") {
      cols.push("is_recommended")
      vals.push(list.some((r) => r.is_recommended))
    }
    const placeholders = cols.map((_, i) => `$${i + 1}`).join(",")
    const { rows: m } = await client.query(
      `insert into ${modelTable} (${cols.join(",")}) values (${placeholders})
       on conflict (name_key) do update set updated_at = ${modelTable}.updated_at returning id`,
      vals,
    )
    for (const r of list) {
      await client.query(`update ${table} set model_id = $1, variant_key = $2, variant_label = $3 where id = $4`, [m[0].id, keyFn(r), labelFn(r), r.id])
    }
    console.log(`${table}: model ${name} <- ${list.length} variant(s)`)
  }
}

try {
  await client.query("begin")
  await migrate({
    table: "motors",
    modelTable: "motor_models",
    keyFn: motorKey,
    labelFn: motorLabel,
    typeColumn: "motor_type",
    modelType: (l) => l[0].motor_type,
  })
  await migrate({
    table: "controllers",
    modelTable: "controller_models",
    keyFn: controllerKey,
    labelFn: (r) => [`${r.voltage_v}V`, r.rated_power_w != null ? `${r.rated_power_w}W` : null, r.communication_protocol ? (PROTOCOL[r.communication_protocol] ?? r.communication_protocol) : null].filter(Boolean).join(" · "),
    typeColumn: "compatible_motor_type",
    modelType: (l) => l[0].compatible_motor_type,
  })
  await client.query("commit")
} catch (e) {
  await client.query("rollback")
  console.error("Rolled back:", e.message)
  process.exitCode = 1
} finally {
  await client.end()
}
