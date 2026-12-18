import { FRAME_OPENING_PRESETS, PEDAL_SENSING_OPTIONS, PROTOCOL_OPTIONS, VOLTAGE_OPTIONS } from "@/lib/admin/product-schema"

export type LayerKind = "motors" | "controllers"

export type LayerConfig = {
  kind: LayerKind
  label: string
  singular: string
  modelTable: "motor_models" | "controller_models"
  variantTable: "motors" | "controllers"
  typeColumn: "motor_type" | "compatible_motor_type"
  typeOptions: { value: string; label: string }[]
}

export const LAYERS: Record<LayerKind, LayerConfig> = {
  motors: {
    kind: "motors",
    label: "Motors",
    singular: "motor",
    modelTable: "motor_models",
    variantTable: "motors",
    typeColumn: "motor_type",
    typeOptions: [
      { value: "mid_drive", label: "Mid drive" },
      { value: "hub", label: "Hub" },
    ],
  },
  controllers: {
    kind: "controllers",
    label: "Controllers",
    singular: "controller",
    modelTable: "controller_models",
    variantTable: "controllers",
    typeColumn: "compatible_motor_type",
    typeOptions: [
      { value: "mid_drive", label: "Mid drive" },
      { value: "hub", label: "Hub" },
      { value: "both", label: "Both" },
    ],
  },
}

export type VariantField = {
  name: string
  label: string
  type: "number" | "integer" | "select" | "text" | "boolean" | "tags" | "frame"
  options?: { value: string; label: string }[]
  hubOnly?: boolean
  required?: boolean
}

const DRIVE_POSITIONS = [
  { value: "front", label: "Front drive" },
  { value: "rear", label: "Rear drive" },
]

export const VARIANT_FIELDS: Record<LayerKind, VariantField[]> = {
  motors: [
    { name: "variant_label", label: "Variant name", type: "text" },
    { name: "voltage_v", label: "Voltage", type: "select", options: VOLTAGE_OPTIONS, required: true },
    { name: "rated_power_w", label: "Rated power (W)", type: "integer" },
    { name: "peak_power_w", label: "Peak power (W)", type: "integer" },
    { name: "torque_nm", label: "Torque (Nm)", type: "number" },
    { name: "rpm", label: "RPM", type: "integer" },
    { name: "communication_protocol", label: "Communication protocol", type: "select", options: PROTOCOL_OPTIONS },
    { name: "pedal_sensing", label: "Pedal sensing", type: "select", options: PEDAL_SENSING_OPTIONS },
    { name: "drive_position", label: "Drive position", type: "select", options: DRIVE_POSITIONS, hubOnly: true, required: true },
    { name: "frame_opening_mm", label: "Frame opening (mm)", type: "frame", hubOnly: true },
    { name: "speed_limits_kmh", label: "Speed limit options (km/h)", type: "tags" },
    { name: "integrated_torque_sensor", label: "Integrated torque sensor", type: "boolean", hubOnly: true },
    { name: "weight_kg", label: "Weight (kg)", type: "number" },
    { name: "size", label: "Size", type: "text" },
    { name: "waterproof", label: "Waterproof rating", type: "text" },
    { name: "color", label: "Colour", type: "text" },
    { name: "sort_order", label: "Display order", type: "integer" },
    { name: "is_active", label: "Visible in configurator", type: "boolean" },
  ],
  controllers: [
    { name: "variant_label", label: "Variant name", type: "text" },
    { name: "voltage_v", label: "Voltage", type: "select", options: VOLTAGE_OPTIONS, required: true },
    { name: "rated_power_w", label: "Rated power (W)", type: "integer" },
    { name: "peak_power_w", label: "Peak power (W)", type: "integer" },
    { name: "rated_current_a", label: "Rated current (A)", type: "number" },
    { name: "peak_current_a", label: "Peak current (A)", type: "number" },
    { name: "communication_protocol", label: "Communication protocol", type: "select", options: PROTOCOL_OPTIONS },
    { name: "connection_type", label: "Connection type", type: "text" },
    { name: "size", label: "Size", type: "text" },
    { name: "weight_kg", label: "Weight (kg)", type: "number" },
    { name: "sort_order", label: "Display order", type: "integer" },
    { name: "is_active", label: "Visible in configurator", type: "boolean" },
  ],
}

export { FRAME_OPENING_PRESETS }

export type VariantRecord = Record<string, unknown> & { id: string; model_id: string | null }
export type ModelRecord = Record<string, unknown> & { id: string; name: string }

/** Same format the data migration used, so migrated and newly created variants never collide silently. */
export function buildVariantKey(kind: LayerKind, v: Record<string, unknown>): string {
  const s = (x: unknown) => (x == null ? "" : String(x))
  if (kind === "motors") {
    return [s(v.voltage_v), s(v.rated_power_w), s(v.communication_protocol), s(v.drive_position), s(v.pedal_sensing), s(v.frame_opening_mm)].join("|")
  }
  return [s(v.voltage_v), s(v.rated_power_w), s(v.communication_protocol)].join("|")
}

export function buildVariantLabel(v: Record<string, unknown>): string {
  const parts: string[] = []
  if (v.voltage_v) parts.push(`${v.voltage_v} V`)
  if (v.rated_power_w) parts.push(`${v.rated_power_w} W`)
  if (v.communication_protocol) parts.push(String(v.communication_protocol))
  if (v.drive_position) parts.push(v.drive_position === "front" ? "Front" : "Rear")
  if (v.frame_opening_mm) parts.push(`${v.frame_opening_mm} mm`)
  return parts.join(" · ")
}
