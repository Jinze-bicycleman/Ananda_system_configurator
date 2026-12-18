"use client"

import useSWR from "swr"
import { createClient } from "@/lib/supabase/client"

export type MotorRow = {
  id: string
  model: string
  motor_type: "mid_drive" | "hub"
  torque_nm: number | null
  rated_power_w: number | null
  peak_power_w: number | null
  weight_kg: number | null
  size: string | null
  voltage_v: number
  controller_requirement: "integrated" | "external"
  pedal_sensing: string | null
  communication_protocol: string | null
  image_url: string | null
  image_path: string | null
  image_urls: string[] | null
  datasheet_url: string | null
  short_description: string | null
  is_recommended: boolean
  is_active: boolean
  sort_order: number
  rpm: number | null
  max_efficiency: string | null
  noise_grade_db: number | null
  waterproof: string | null
  color: string | null
  construction: string | null
  light_drive_capacity: string | null
  sensor_description: string | null
  shaft_interface: string | null
  mounting_interface: string | null
  drivetrain_efficiency: number | null
  /** Hub motors only; null while unconfigured in the admin page. */
  drive_position: "front" | "rear" | null
  integrated_torque_sensor: boolean | null
  /** Variant layer. `model` is the model name; `display_name` adds the variant label. */
  model_id: string | null
  variant_label: string | null
  display_name: string
  /** Speed limits (km/h) the software versions of this variant can be set to. */
  speed_limits_kmh: number[]
  /** Hub motors: frame opening width in mm. */
  frame_opening_mm: number | null
}

/** "M7200 · 48V · 250W · CAN bus" */
export function variantDisplayName(modelName: string, variantLabel: string | null | undefined) {
  return variantLabel ? `${modelName} · ${variantLabel}` : modelName
}

/** Normalised protocol key: "can" / "uart" (anything containing both gives both). */
export function protocolKeys(raw: string | null | undefined): ("can" | "uart")[] {
  const v = (raw ?? "").toLowerCase()
  return (["can", "uart"] as const).filter((p) => v.includes(p))
}

/** True when either side is unspecified, or they share a protocol. */
export function protocolsMatch(a: string | null | undefined, b: string | null | undefined) {
  const ka = protocolKeys(a)
  const kb = protocolKeys(b)
  if (ka.length === 0 || kb.length === 0) return true
  return ka.some((k) => kb.includes(k))
}

export type ControllerRow = {
  id: string
  model_id?: string | null
  variant_label?: string | null
  display_name?: string
  model: string
  compatible_motor_type: "hub" | "mid_drive"
  voltage_v: number
  rated_power_w: number | null
  peak_power_w: number | null
  rated_current_a: number | null
  peak_current_a: number | null
  communication_protocol: string | null
  connection_type: string | null
  size: string | null
  weight_kg: number | null
  image_url: string | null
  image_path: string | null
  image_urls: string[] | null
  datasheet_url: string | null
  short_description: string | null
  is_active: boolean
  sort_order: number
}

export type HmiDisplayRow = {
  id: string
  model: string
  size: string | null
  bluetooth: boolean
  weight_kg: number | null
  has_4g: boolean
  has_gps: boolean
  display_material: string | null
  connection_type: string | null
  voltage_v: number | null
  communication_protocol: string | null
  mounting_position: string | null
  certifications: string | null
  image_url: string | null
  image_path: string | null
  image_urls: string[] | null
  datasheet_url: string | null
  short_description: string | null
  is_active: boolean
  sort_order: number
}

export type BatteryRow = {
  id: string
  model: string
  /** Rated capacity. For 36V & 48V batteries this is the 36V value. */
  capacity_ah: number | null
  /** Rated capacity at 48V, only for 36V & 48V batteries. */
  capacity_ah_secondary: number | null
  /** Energy. For 36V & 48V batteries this is the 36V value. */
  capacity_wh: number | null
  /** Energy at 48V, only for 36V & 48V batteries. */
  capacity_wh_secondary: number | null
  weight_kg: number | null
  size: string | null
  voltage_v: number
  /** "36", "48" or "36_48" (supports both platforms). Falls back to voltage_v when missing. */
  voltage_option: string | null
  max_continuous_discharge_current_a: number | null
  /** Max discharge current at 48V, only for 36V & 48V batteries. */
  max_continuous_discharge_current_secondary_a: number | null
  normal_discharge_current_a: number | null
  /** Normal discharge current at 48V, only for 36V & 48V batteries. */
  normal_discharge_current_secondary_a: number | null
  communication_protocol: string | null
  communication_protocols: string[] | null
  length_mm: number | null
  width_mm: number | null
  height_mm: number | null
  safety_certificate: string | null
  image_url: string | null
  image_path: string | null
  image_urls: string[] | null
  datasheet_url: string | null
  short_description: string | null
  is_active: boolean
  sort_order: number
}

const MOTOR_COLUMNS =
  "id, model, motor_type, torque_nm, rated_power_w, peak_power_w, weight_kg, size, voltage_v, controller_requirement, pedal_sensing, communication_protocol, image_url, image_path, image_urls, datasheet_url, short_description, is_recommended, is_active, sort_order, rpm, max_efficiency, noise_grade_db, waterproof, color, construction, light_drive_capacity, sensor_description, shaft_interface, mounting_interface, drivetrain_efficiency, drive_position, integrated_torque_sensor"

const CONTROLLER_COLUMNS =
  "id, model, compatible_motor_type, voltage_v, rated_power_w, peak_power_w, rated_current_a, peak_current_a, communication_protocol, connection_type, size, weight_kg, image_url, image_path, image_urls, datasheet_url, short_description, is_active, sort_order"

const HMI_COLUMNS =
  "id, model, size, bluetooth, weight_kg, has_4g, has_gps, display_material, connection_type, voltage_v, communication_protocol, mounting_position, certifications, image_url, image_path, image_urls, datasheet_url, short_description, is_active, sort_order"

const BATTERY_COLUMNS =
  "id, model, capacity_ah, capacity_ah_secondary, capacity_wh, capacity_wh_secondary, weight_kg, size, voltage_v, voltage_option, max_continuous_discharge_current_a, max_continuous_discharge_current_secondary_a, normal_discharge_current_a, normal_discharge_current_secondary_a, communication_protocol, communication_protocols, length_mm, width_mm, height_mm, safety_certificate, image_url, image_path, image_urls, datasheet_url, short_description, is_active, sort_order"

type ModelRow = {
  id: string
  name: string
  image_url: string | null
  image_path: string | null
  image_urls: string[] | null
  datasheet_url: string | null
  short_description: string | null
  is_active: boolean
  is_recommended?: boolean
  sort_order: number
}

const MODEL_COLUMNS = "id, name, image_url, image_path, image_urls, datasheet_url, short_description, is_active, sort_order"

/** Model-level pictures, datasheet and description win over the variant's own copies. */
function mergeModel<T extends Record<string, unknown>>(variant: T, model: ModelRow | undefined): T {
  if (!model) return variant
  const hasImages = Boolean(model.image_url || model.image_path || (model.image_urls && model.image_urls.length))
  return {
    ...variant,
    ...(hasImages ? { image_url: model.image_url, image_path: model.image_path, image_urls: model.image_urls } : {}),
    datasheet_url: model.datasheet_url ?? variant.datasheet_url ?? null,
    short_description: model.short_description ?? variant.short_description ?? null,
  }
}

async function fetchMotors(): Promise<MotorRow[]> {
  const supabase = createClient()
  const [variants, models] = await Promise.all([
    supabase.from("motors").select(`${MOTOR_COLUMNS}, model_id, variant_label, speed_limits_kmh, frame_opening_mm`).eq("is_active", true).order("sort_order"),
    supabase.from("motor_models").select(`${MODEL_COLUMNS}, is_recommended`).eq("is_active", true),
  ])
  if (variants.error) throw variants.error
  if (models.error) throw models.error
  const byId = new Map((models.data as unknown as ModelRow[]).map((m) => [m.id, m]))
  const rows: MotorRow[] = []
  for (const raw of (variants.data ?? []) as unknown as MotorRow[]) {
    const model = raw.model_id ? byId.get(raw.model_id) : undefined
    if (raw.model_id && !model) continue
    const merged = mergeModel(raw as unknown as Record<string, unknown>, model) as unknown as MotorRow
    const name = model?.name ?? raw.model
    rows.push({
      ...merged,
      model: name,
      display_name: variantDisplayName(name, raw.variant_label),
      speed_limits_kmh: raw.speed_limits_kmh ?? [],
      is_recommended: model?.is_recommended ?? raw.is_recommended,
    })
  }
  return rows
}

async function fetchControllers(): Promise<ControllerRow[]> {
  const supabase = createClient()
  const [variants, models] = await Promise.all([
    supabase.from("controllers").select(`${CONTROLLER_COLUMNS}, model_id, variant_label`).eq("is_active", true).order("sort_order"),
    supabase.from("controller_models").select(MODEL_COLUMNS).eq("is_active", true),
  ])
  if (variants.error) throw variants.error
  if (models.error) throw models.error
  const byId = new Map((models.data as unknown as ModelRow[]).map((m) => [m.id, m]))
  const rows: ControllerRow[] = []
  for (const raw of (variants.data ?? []) as unknown as ControllerRow[]) {
    const model = raw.model_id ? byId.get(raw.model_id) : undefined
    if (raw.model_id && !model) continue
    const merged = mergeModel(raw as unknown as Record<string, unknown>, model) as unknown as ControllerRow
    const name = model?.name ?? raw.model
    rows.push({ ...merged, model: name, display_name: variantDisplayName(name, raw.variant_label) })
  }
  return rows
}

async function fetchDisplays(): Promise<HmiDisplayRow[]> {
  const supabase = createClient()
  const { data, error } = await supabase.from("hmi_displays").select(HMI_COLUMNS).eq("is_active", true).order("sort_order")
  if (error) throw error
  return (data ?? []) as unknown as HmiDisplayRow[]
}

async function fetchBatteries(): Promise<BatteryRow[]> {
  const supabase = createClient()
  const { data, error } = await supabase.from("batteries").select(BATTERY_COLUMNS).eq("is_active", true).order("sort_order")
  if (error) throw error
  return (data ?? []) as unknown as BatteryRow[]
}

export function useMotors() {
  const { data, isLoading, error } = useSWR<MotorRow[]>("ananda-motors", fetchMotors)
  return { motors: data ?? [], isLoading, error }
}

export function useControllers() {
  const { data, isLoading, error } = useSWR<ControllerRow[]>("ananda-controllers", fetchControllers)
  return { controllers: data ?? [], isLoading, error }
}

export function useDisplays() {
  const { data, isLoading, error } = useSWR<HmiDisplayRow[]>("ananda-hmi-displays", fetchDisplays)
  return { displays: data ?? [], isLoading, error }
}

export function useBatteries() {
  const { data, isLoading, error } = useSWR<BatteryRow[]>("ananda-batteries", fetchBatteries)
  return { batteries: data ?? [], isLoading, error }
}

/** Voltage platforms a battery supports, e.g. [36], [48] or [36, 48]. */
export function batteryVoltages(battery: Pick<BatteryRow, "voltage_v" | "voltage_option">): number[] {
  const option = battery.voltage_option || String(battery.voltage_v)
  if (option === "36_48") return [36, 48]
  return [Number(option) || battery.voltage_v]
}

export function batterySupportsVoltage(battery: Pick<BatteryRow, "voltage_v" | "voltage_option">, voltagePlatform: number | null) {
  return voltagePlatform != null && batteryVoltages(battery).includes(voltagePlatform)
}

/** "36V" or "36V / 48V" */
export function batteryVoltageLabel(battery: Pick<BatteryRow, "voltage_v" | "voltage_option">) {
  return batteryVoltages(battery).map((v) => `${v}V`).join(" / ")
}

type BatteryVoltageFields = Pick<BatteryRow, "voltage_v" | "voltage_option">

/**
 * A per-platform battery value (first = 36V or the only voltage, second = 48V) as text:
 * the value for the given platform, or every platform's value when none is given.
 */
function batteryValueLabel(
  battery: BatteryVoltageFields,
  values: [number | null, number | null],
  unit: string,
  voltagePlatform?: number | null,
): string | null {
  const voltages = batteryVoltages(battery)
  if (voltages.length === 1) return values[0] != null ? `${values[0]}${unit}` : null
  if (voltagePlatform != null) {
    const value = values[voltages.indexOf(voltagePlatform)]
    return value != null ? `${value}${unit}` : null
  }
  const known = voltages.map((voltage, i) => ({ voltage, value: values[i] })).filter((r) => r.value != null)
  return known.length ? known.map((r) => `${r.value}${unit} @ ${r.voltage}V`).join(" / ") : null
}

/** Max discharge current for the platform, or for every platform when none is given. */
export function batteryDischargeLabel(
  battery: BatteryVoltageFields & Pick<BatteryRow, "max_continuous_discharge_current_a" | "max_continuous_discharge_current_secondary_a">,
  voltagePlatform?: number | null,
): string | null {
  return batteryValueLabel(battery, [battery.max_continuous_discharge_current_a, battery.max_continuous_discharge_current_secondary_a], "A", voltagePlatform)
}

/** Normal (nominal) discharge current for the platform, or for every platform when none is given. */
export function batteryNormalDischargeLabel(
  battery: BatteryVoltageFields & Pick<BatteryRow, "normal_discharge_current_a" | "normal_discharge_current_secondary_a">,
  voltagePlatform?: number | null,
): string | null {
  return batteryValueLabel(battery, [battery.normal_discharge_current_a, battery.normal_discharge_current_secondary_a], "A", voltagePlatform)
}

/** Rated capacity (Ah) for the platform, or for every platform when none is given. */
export function batteryCapacityAhLabel(
  battery: BatteryVoltageFields & Pick<BatteryRow, "capacity_ah" | "capacity_ah_secondary">,
  voltagePlatform?: number | null,
): string | null {
  return batteryValueLabel(battery, [battery.capacity_ah, battery.capacity_ah_secondary], "Ah", voltagePlatform)
}

/** Energy capacity (Wh) for the platform, or for every platform when none is given. */
export function batteryEnergyWhLabel(
  battery: BatteryVoltageFields & Pick<BatteryRow, "capacity_wh" | "capacity_wh_secondary">,
  voltagePlatform?: number | null,
): string | null {
  return batteryValueLabel(battery, [battery.capacity_wh, battery.capacity_wh_secondary], "Wh", voltagePlatform)
}

const driveTypeToMotorType: Record<"mid" | "hub", MotorRow["motor_type"]> = {
  mid: "mid_drive",
  hub: "hub",
}

export function usePackageMotors(
  driveType: "mid" | "hub" | null,
  voltagePlatform: number | null,
  hubDrivePosition: "front" | "rear" | null = null,
  limits: { ratedPowerW?: number | null; speedLimitKmh?: number | null } = {},
) {
  const { motors, isLoading, error } = useMotors()
  const filtered =
    driveType && voltagePlatform
      ? motors.filter(
          (m) =>
            m.motor_type === driveTypeToMotorType[driveType] &&
            m.voltage_v === voltagePlatform &&
            (driveType !== "hub" || (hubDrivePosition != null && m.drive_position === hubDrivePosition)) &&
            // Regulation: a variant above the market's rated power, or one that cannot be limited low enough, is hidden.
            (limits.ratedPowerW == null || m.rated_power_w == null || m.rated_power_w <= limits.ratedPowerW) &&
            (limits.speedLimitKmh == null || m.speed_limits_kmh.length === 0 || m.speed_limits_kmh.some((v) => v <= limits.speedLimitKmh!)),
        )
      : []
  return { motors: filtered, isLoading, error }
}

export type MotorModelGroup = { modelId: string; name: string; variants: MotorRow[] }

/** Groups matching variants under their model. Models with no matching variant never appear. */
export function groupMotorsByModel(motors: MotorRow[]): MotorModelGroup[] {
  const groups = new Map<string, MotorModelGroup>()
  for (const m of motors) {
    const key = m.model_id ?? m.id
    const group = groups.get(key) ?? { modelId: key, name: m.model, variants: [] }
    group.variants.push(m)
    groups.set(key, group)
  }
  return [...groups.values()]
}

/** Speed limits selectable for a variant under the market's speed limit. */
export function selectableSpeedLimits(motor: MotorRow | null, regulationLimitKmh: number | null) {
  if (!motor) return []
  return motor.speed_limits_kmh.filter((v) => regulationLimitKmh == null || v <= regulationLimitKmh).sort((a, b) => a - b)
}

export type MotorControllerPair = { motor_id: string; controller_id: string }

async function fetchMotorControllerCompatibility(): Promise<MotorControllerPair[]> {
  const supabase = createClient()
  const { data, error } = await supabase.from("motor_controller_compatibility").select("motor_id, controller_id")
  if (error) throw error
  return (data ?? []) as MotorControllerPair[]
}

export function useMotorControllerCompatibility() {
  const { data, isLoading, error } = useSWR<MotorControllerPair[]>("ananda-motor-controller-compat", fetchMotorControllerCompatibility)
  return { pairs: data ?? [], isLoading, error }
}

/** Controller ids the admin has explicitly marked compatible with a motor. Nothing is assumed. */
export function compatibleControllerIdsFor(pairs: MotorControllerPair[], motorId: string | null): string[] {
  if (!motorId) return []
  return pairs.filter((p) => p.motor_id === motorId).map((p) => p.controller_id)
}

export function useCompatibleControllers(motor: MotorRow | null) {
  const { controllers, isLoading, error } = useControllers()
  const filtered = motor
    ? controllers.filter(
        (c) =>
          c.compatible_motor_type === motor.motor_type &&
          c.voltage_v === motor.voltage_v &&
          protocolsMatch(c.communication_protocol, motor.communication_protocol),
      )
    : []
  return { controllers: filtered, isLoading, error }
}

export const RIDER_INTERFACE_LABEL = "Rider Interface (Display)"

// Chargers are loaded from the database by `useCatalogSync` (lib/catalog-sync.ts),
// which fills this array in place. A charger may support more than one battery
// voltage, with its own output current for each.
export type ChargerRating = { voltage: number; currentA: number | null }
export type ChargerOption = { id: string; model: string; ratings: ChargerRating[]; description: string }
export type ChargingPortOption = { id: string; model: string; description: string }

export const CHARGERS: ChargerOption[] = []

/** "36V" or "36V / 48V" */
export function chargerVoltageLabel(charger: ChargerOption) {
  return charger.ratings.map((r) => `${r.voltage}V`).join(" / ")
}

/** "2A" for one voltage, "5A @ 36V / 4.5A @ 48V" for two. */
export function chargerCurrentLabel(charger: ChargerOption) {
  const known = charger.ratings.filter((r) => r.currentA != null)
  if (known.length === 0) return ""
  if (charger.ratings.length === 1) return `${known[0].currentA}A`
  return known.map((r) => `${r.currentA}A @ ${r.voltage}V`).join(" / ")
}

export const CHARGING_PORTS: ChargingPortOption[] = [
  { id: "port-xlr", model: "XLR 3-Pin", description: "Standard round XLR charging port" },
  { id: "port-gx16", model: "GX16 Aviation", description: "Compact aviation-style charging port" },
]

export function chargersForVoltage(voltagePlatform: number | null) {
  return voltagePlatform ? CHARGERS.filter((c) => c.ratings.some((r) => r.voltage === voltagePlatform)) : []
}

// Product rows carry two possible image fields (`image_url`, `image_path`),
// but data entry hasn't been consistent about which one holds a usable
// absolute URL — some rows (e.g. DF130/DF237/DC240 displays) have a broken
// relative placeholder in `image_url` while the real Supabase Storage URL is
// in `image_path`. Prefer whichever field is actually a usable absolute URL.
export function resolveImageUrl(...candidates: (string | null | undefined)[]): string | null {
  for (const candidate of candidates) {
    if (candidate && /^https?:\/\//i.test(candidate)) return candidate
  }
  return null
}

/**
 * Every usable image for a product, in display order and de-duplicated.
 * The gallery pop-up pages through this list, so adding a new image column
 * or an `images` array to a table only requires passing it in here.
 */
export function productImages(...candidates: (string | null | undefined | (string | null | undefined)[])[]): string[] {
  const urls: string[] = []
  for (const candidate of candidates.flat()) {
    const url = resolveImageUrl(candidate)
    if (url && !urls.includes(url)) urls.push(url)
  }
  return urls
}

// Motor-specific assistance modes (Eco/Trail/Sport/Turbo/Boost multipliers),
// used by the Climbing Ability panel. Falls back to the seeded 1x-5x
// defaults if a motor has no rows (should not normally happen post-seed).
export type MotorAssistModeRow = {
  id: string
  motor_id: string
  mode_key: string
  display_label: string
  assistance_multiplier: number
  sort_order: number
}

const DEFAULT_ASSIST_MODES: Omit<MotorAssistModeRow, "id" | "motor_id">[] = [
  { mode_key: "eco", display_label: "Eco", assistance_multiplier: 1.0, sort_order: 10 },
  { mode_key: "trail", display_label: "Trail", assistance_multiplier: 2.0, sort_order: 20 },
  { mode_key: "sport", display_label: "Sport", assistance_multiplier: 3.0, sort_order: 30 },
  { mode_key: "turbo", display_label: "Turbo", assistance_multiplier: 4.0, sort_order: 40 },
  { mode_key: "boost", display_label: "Boost", assistance_multiplier: 5.0, sort_order: 50 },
]

async function fetchMotorAssistModes(motorId: string): Promise<MotorAssistModeRow[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from("motor_assist_modes")
    .select("id, motor_id, mode_key, display_label, assistance_multiplier, sort_order")
    .eq("motor_id", motorId)
    .eq("is_active", true)
    .order("sort_order")
  if (error) throw error
  return (data ?? []) as unknown as MotorAssistModeRow[]
}

export function useMotorAssistModes(motorId: string | null) {
  const { data, isLoading, error } = useSWR<MotorAssistModeRow[]>(
    motorId ? ["ananda-motor-assist-modes", motorId] : null,
    () => fetchMotorAssistModes(motorId as string),
  )
  const modes =
    data && data.length > 0
      ? data
      : motorId
        ? DEFAULT_ASSIST_MODES.map((m, i) => ({ ...m, id: `default-${i}`, motor_id: motorId }))
        : []
  return { modes, isLoading, error }
}

// Preset cable-length options for the mid-drive System Diagram connections
// (battery-to-motor, sensors, display, remote, accessories).
export type CableLengthOptionRow = {
  id: string
  connection_key: string
  length_mm: number
  label: string | null
  is_default: boolean
  sort_order: number
}

async function fetchCableLengthOptions(): Promise<CableLengthOptionRow[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from("cable_length_options")
    .select("id, connection_key, length_mm, label, is_default, sort_order")
    .eq("is_active", true)
    .order("sort_order")
  if (error) throw error
  return (data ?? []) as unknown as CableLengthOptionRow[]
}

export function useCableLengthOptions() {
  const { data, isLoading, error } = useSWR<CableLengthOptionRow[]>("ananda-cable-length-options", fetchCableLengthOptions)
  return { options: data ?? [], isLoading, error }
}

export function cableLengthOptionsFor(options: CableLengthOptionRow[], connectionKey: string) {
  return options.filter((o) => o.connection_key === connectionKey)
}

// Cable specification catalog for Step 7's "Cable Specification" table — a
// small set of example connection cable products (Cable A/B/C/D), each with
// its own connector model, pin count and IPX rating, plus a set of
// selectable lengths per cable. Backs the length dropdown so cable lengths
// are chosen from real catalog data instead of freehand numeric entry.
export type ConnectionCableRow = {
  id: string
  name: string
  connector_model: string
  pin_count: number
  ipx_rating: string
  is_active: boolean
  sort_order: number
}

export type ConnectionCableLengthOptionRow = {
  id: string
  cable_id: string
  length_mm: number
  label: string
  is_active: boolean
  sort_order: number
}

export type ExtensionCableLengthOptionRow = {
  id: string
  length_mm: number
  label: string
  is_active: boolean
  sort_order: number
}

async function fetchConnectionCables(): Promise<ConnectionCableRow[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from("connection_cables")
    .select("id, name, connector_model, pin_count, ipx_rating, is_active, sort_order")
    .eq("is_active", true)
    .order("sort_order")
  if (error) throw error
  return (data ?? []) as unknown as ConnectionCableRow[]
}

async function fetchConnectionCableLengthOptions(): Promise<ConnectionCableLengthOptionRow[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from("connection_cable_length_options")
    .select("id, cable_id, length_mm, label, is_active, sort_order")
    .eq("is_active", true)
    .order("sort_order")
  if (error) throw error
  return (data ?? []) as unknown as ConnectionCableLengthOptionRow[]
}

async function fetchExtensionCableLengthOptions(): Promise<ExtensionCableLengthOptionRow[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from("extension_cable_length_options")
    .select("id, length_mm, label, is_active, sort_order")
    .eq("is_active", true)
    .order("sort_order")
  if (error) throw error
  return (data ?? []) as unknown as ExtensionCableLengthOptionRow[]
}

export function useConnectionCables() {
  const { data, isLoading, error } = useSWR<ConnectionCableRow[]>("ananda-connection-cables", fetchConnectionCables)
  return { cables: data ?? [], isLoading, error }
}

export function useConnectionCableLengthOptions() {
  const { data, isLoading, error } = useSWR<ConnectionCableLengthOptionRow[]>(
    "ananda-connection-cable-length-options",
    fetchConnectionCableLengthOptions,
  )
  return { options: data ?? [], isLoading, error }
}

export function useExtensionCableLengthOptions() {
  const { data, isLoading, error } = useSWR<ExtensionCableLengthOptionRow[]>(
    "ananda-extension-cable-length-options",
    fetchExtensionCableLengthOptions,
  )
  return { options: data ?? [], isLoading, error }
}

export function connectionCableLengthOptionsFor(options: ConnectionCableLengthOptionRow[], cableId: string) {
  return options.filter((o) => o.cable_id === cableId)
}

// Speed sensor catalog (wheel-mounted speed sensor for both mid-drive and
// hub systems). Its cable is a fixed integrated lead — `cable_length_mm`/
// `connector_type` describe that lead directly, unlike the display/
// accessory connections which are assembled from the separate
// connection-cable catalog.
export type SensorMotorPlatform = "mid_drive" | "hub" | "both"

export type SpeedSensorRow = {
  id: string
  model: string
  name: string | null
  motor_platform: SensorMotorPlatform
  mounting_position: string | null
  cable_length_mm: number | null
  connector_type: string | null
  waterproof: string | null
  image_url: string | null
  image_urls: string[] | null
  short_description: string | null
  datasheet_url: string | null
  is_active: boolean
  sort_order: number
}

const SPEED_SENSOR_COLUMNS =
  "id, model, name, motor_platform, mounting_position, cable_length_mm, connector_type, waterproof, image_url, image_urls, short_description, datasheet_url, is_active, sort_order"

async function fetchSpeedSensors(): Promise<SpeedSensorRow[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from("speed_sensors")
    .select(SPEED_SENSOR_COLUMNS)
    .eq("is_active", true)
    .order("sort_order")
  if (error) throw error
  return (data ?? []) as unknown as SpeedSensorRow[]
}

export function useSpeedSensors() {
  const { data, isLoading, error } = useSWR<SpeedSensorRow[]>("ananda-speed-sensors", fetchSpeedSensors)
  return { speedSensors: data ?? [], isLoading, error }
}

/** Torque and cadence sensors share one shape; only hub-motor systems offer them (mid-drive motors integrate both). */
export type PedalSensorRow = {
  id: string
  model: string
  name: string | null
  motor_platform: SensorMotorPlatform
  mounting_position: string | null
  cable_length_mm: number | null
  connector_type: string | null
  waterproof: string | null
  image_url: string | null
  image_urls: string[] | null
  datasheet_url: string | null
  short_description: string | null
  weight_kg: number | null
  is_active: boolean
  sort_order: number
}

const PEDAL_SENSOR_COLUMNS =
  "id, model, name, motor_platform, mounting_position, cable_length_mm, connector_type, waterproof, image_url, image_urls, datasheet_url, short_description, weight_kg, is_active, sort_order"

async function fetchPedalSensors(table: "cadence_sensors" | "torque_sensors"): Promise<PedalSensorRow[]> {
  const { data, error } = await createClient()
    .from(table)
    .select(PEDAL_SENSOR_COLUMNS)
    .eq("is_active", true)
    .order("sort_order")
  if (error) throw error
  return (data ?? []) as unknown as PedalSensorRow[]
}

export function useCadenceSensors() {
  const { data, isLoading, error } = useSWR<PedalSensorRow[]>("ananda-cadence-sensors", () => fetchPedalSensors("cadence_sensors"))
  return { cadenceSensors: data ?? [], isLoading, error }
}

export function useTorqueSensors() {
  const { data, isLoading, error } = useSWR<PedalSensorRow[]>("ananda-torque-sensors", () => fetchPedalSensors("torque_sensors"))
  return { torqueSensors: data ?? [], isLoading, error }
}

/** Keeps the sensors labelled for the chosen motor platform (or for both). */
export function sensorsForPlatform<T extends { motor_platform: SensorMotorPlatform }>(
  sensors: T[],
  driveType: "mid" | "hub" | null,
): T[] {
  if (!driveType) return sensors
  const platform: SensorMotorPlatform = driveType === "hub" ? "hub" : "mid_drive"
  return sensors.filter((s) => s.motor_platform === "both" || s.motor_platform === platform)
}

/** Derives a human-readable sensor type ("Wheel Speed Sensor" / "BB Speed Sensor") from its mounting position. */
export function speedSensorTypeLabel(mountingPosition: string | null): string {
  const m = (mountingPosition ?? "").toLowerCase()
  if (m.includes("bottom bracket") || m.includes("bb")) return "BB Speed Sensor"
  if (m) return "Wheel Speed Sensor"
  return "Speed Sensor"
}

// Bike components catalog (chainring / crank / spider), used by the "Bike
// Components" section at the bottom of Package Configuration (Step 5).
export type BikeComponentRow = {
  id: string
  category: "chainring" | "crank" | "spider"
  model: string
  short_description: string | null
  image_url: string | null
  image_urls: string[] | null
  weight_kg: number | null
  /** Tooth count — populated for chainrings so later stages can reuse it. */
  teeth: number | null
  /** Spider offset in millimetres — populated for spiders only. */
  offset_mm: number | null
  is_active: boolean
  sort_order: number
}

async function fetchBikeComponents(): Promise<BikeComponentRow[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from("bike_components")
    .select("id, category, model, short_description, image_url, image_urls, weight_kg, teeth, offset_mm, is_active, sort_order")
    .eq("is_active", true)
    .order("sort_order")
  if (error) throw error
  return (data ?? []) as unknown as BikeComponentRow[]
}

export function useBikeComponents() {
  const { data, isLoading, error } = useSWR<BikeComponentRow[]>("ananda-bike-components", fetchBikeComponents)
  return { components: data ?? [], isLoading, error }
}

export const BIKE_COMPONENT_CATEGORIES: { id: BikeComponentRow["category"]; label: string }[] = [
  { id: "spider", label: "Spider" },
  { id: "chainring", label: "Chainring" },
  { id: "crank", label: "Crank" },
]
