"use client"

// View model for the A03 system diagram (Figma "Step 06 / M7000 system diagram · A03").
// The on-screen sheet and the PDF export both read this shape, so they cannot drift apart.

import { useProjectsStore } from "@/lib/ananda-projects"
import { useAnandaStore } from "@/lib/ananda-store"
import { useReportData } from "@/lib/ananda-report"
import { useBikeComponents, batteryEnergyWhLabel, chargerCurrentLabel, resolveImageUrl } from "@/lib/ananda-packages"
import { useSpeedSensors } from "@/lib/ananda-packages"
import type { HarnessCableSection } from "@/lib/m7200-harness"
import { a03Harnesses } from "@/lib/ananda-a03"

export const SHEET_WIDTH = 1320
export const SHEET_HEADER_HEIGHT = 108
export const LEFT_COLUMN_WIDTH = 326
export const SECTION_WIDTH = SHEET_WIDTH - LEFT_COLUMN_WIDTH
export const SVG_LEFT = 75
export const SVG_TOP = 65
export const SLOT_LEFT = 590
export const SLOT_WIDTH = 380
export const SLOT_HEIGHT = 48
const SLOT_PITCH = 56
const SECTION_BOTTOM_PADDING = 32

export type LeaderDirection = "right" | "left" | "up" | "down"

/** Port badges and leader arrows around the motor-socket picture, in left-column pixels. */
export const SOCKET_BADGES = [
  { port: "P1", color: "#bd470e", left: 14, top: 337 },
  { port: "P2", color: "#175ec5", left: 158, top: 265 },
  { port: "P3", color: "#7843b8", left: 154, top: 427 },
  { port: "P4", color: "#ab275e", left: 268, top: 336 },
  { port: "P5", color: "#007b69", left: 268, top: 372 },
] as const

export const SOCKET_LEADERS: readonly { color: string; direction: LeaderDirection; x: number; y: number; length: number }[] = [
  { color: "#bd470e", direction: "right", x: 50, y: 350, length: 44 },
  { color: "#175ec5", direction: "down", x: 176, y: 291, length: 26 },
  { color: "#7843b8", direction: "up", x: 172, y: 386, length: 41 },
  { color: "#ab275e", direction: "left", x: 224, y: 349, length: 44 },
  { color: "#007b69", direction: "left", x: 224, y: 385, length: 44 },
]

export const SOCKET_IMAGE = { src: "/system-diagrams/a03/motor-sockets.png", left: 66, top: 295, width: 190, height: 120 }
export const MOTOR_IMAGE_BOX = { left: 34, top: 36, width: 258, height: 210 }
export const CONFIG_BOX = { left: 40, top: 484, width: 246 }

/** Which resolved cable section belongs to each A03 drawing. */
const SECTION_FOR_PORT: Record<string, string> = { P5: "speedSensor", P4: "rearLight", P3: "controls", P2: "hmi", P1: "power" }

export interface A03Slot {
  id: string
  label: string
  model: string | null
  imageUrl: string | null
  emptyText: string
  /** Vertical centre of the row, relative to the section top. */
  y: number
  /** Red "not included" mark, in section pixels. */
  mark: { x: number; y: number } | null
}

export interface A03Section {
  port: string
  pin: number
  title: string
  color: string
  svgDataUrl: string
  svgWidth: number
  svgHeight: number
  presetsMm: readonly number[]
  cable: HarnessCableSection
  pill: { x: number; y: number }
  slots: A03Slot[]
  cableNotIncluded: boolean
  height: number
}

export interface A03Sheet {
  motorModel: string
  motorImageUrl: string | null
  projectName: string
  specs: { label: string; value: string }[]
  sections: A03Section[]
  totalHeight: number
}

function svgGeometry(svg: string) {
  const attr = (name: string) => Number(new RegExp(`${name}="([\\d.]+)"`).exec(svg)?.[1] ?? 0)
  const viewBox = /viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"/.exec(svg)
  const [vx, vy, vw] = viewBox ? [Number(viewBox[1]), Number(viewBox[2]), Number(viewBox[3])] : [0, 0, 1]
  return { width: attr("width"), height: attr("height"), vx, vy, scale: attr("width") / vw }
}

const toDataUrl = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`

export interface SlotInput { model: string | null; imageUrl?: string | null }

export function buildA03Sections(sections: HarnessCableSection[], slotInputs: Record<string, SlotInput>): A03Section[] {
  return a03Harnesses.map(harness => {
    const cable = sections.find(section => section.id === SECTION_FOR_PORT[harness.port])
    if (!cable) throw new Error(`No cable section for ${harness.port}`)
    const geometry = svgGeometry(harness.svg)
    const toSection = (x: number, y: number) => ({ x: SVG_LEFT + (x - geometry.vx) * geometry.scale, y: SVG_TOP + (y - geometry.vy) * geometry.scale })

    const markers = harness.slots.map(slot => (slot.marker ? toSection(slot.marker[0], slot.marker[1]) : null))
    const aligned = markers.every(marker => marker !== null)
    const rowY = (index: number) => {
      if (!aligned) return 77 + index * SLOT_PITCH
      const first = markers[0]!.y
      const last = markers[markers.length - 1]!.y
      return markers.length === 1 ? first : first + ((last - first) * index) / (markers.length - 1)
    }

    const slots: A03Slot[] = harness.slots.map((slot, index) => {
      const input = slotInputs[slot.id] ?? { model: null }
      const model = slot.id === "turnSignals" ? null : input.model
      return {
        id: slot.id,
        label: slot.label,
        model,
        imageUrl: model ? input.imageUrl ?? null : null,
        emptyText: slot.id === "cage" ? "Mount not included" : "Cable not included",
        y: rowY(index),
        mark: !model && slot.id !== "cage" ? markers[index] : null,
      }
    })

    const lastRow = slots[slots.length - 1].y + SLOT_HEIGHT / 2
    return {
      port: harness.port,
      pin: harness.pin,
      title: harness.title,
      color: harness.color,
      svgDataUrl: toDataUrl(harness.svg),
      svgWidth: geometry.width,
      svgHeight: geometry.height,
      presetsMm: harness.presetsMm,
      cable,
      pill: toSection(harness.dimensionCenter[0], harness.dimensionCenter[1]),
      slots,
      cableNotIncluded: harness.port !== "P1" && slots.every(slot => !slot.model),
      height: Math.round(Math.max(SVG_TOP + geometry.height, lastRow) + SECTION_BOTTOM_PADDING),
    }
  })
}

const titleCase = (value: string) => value.replace(/[_-]+/g, " ").replace(/^./, c => c.toUpperCase())

export function useA03Sheet(): { loading: boolean; sheet: A03Sheet } {
  const s = useAnandaStore()
  const projectName = useProjectsStore(state => state.projects.find(project => project.id === state.activeProjectId)?.name)
  const brandName = useProjectsStore(state => state.brandName)
  const { harnessSlots, harnessSections, motor, display, battery, charger, speedSensorModel, loading } = useReportData()
  const { components: bikeComponents } = useBikeComponents()
  const { speedSensors } = useSpeedSensors()

  const sensorRow = speedSensors.find(sensor => sensor.id === s.speedSensorId) ?? null
  const modelOf = (id: string) => harnessSlots.find(slot => slot.id === id)?.model ?? null
  const slotInputs: Record<string, SlotInput> = {
    speedSensor: { model: modelOf("speedSensor"), imageUrl: sensorRow ? resolveImageUrl(sensorRow.image_url, ...(sensorRow.image_urls ?? [])) : null },
    rearLight: { model: modelOf("rearLight") },
    throttle: { model: modelOf("throttle") },
    gear: { model: modelOf("gear") },
    iot: { model: modelOf("iot") },
    hmi: { model: modelOf("hmi"), imageUrl: display ? resolveImageUrl(display.image_url, display.image_path, ...(display.image_urls ?? [])) : null },
    brake1: { model: modelOf("brake1") },
    brake2: { model: modelOf("brake2") },
    frontLight: { model: modelOf("frontLight") },
    cage: { model: modelOf("cage") },
    battery: { model: modelOf("battery"), imageUrl: battery ? resolveImageUrl(battery.image_url, battery.image_path, ...(battery.image_urls ?? [])) : null },
  }

  const componentModel = (category: "chainring" | "spider" | "crank") => {
    const id = s.bikeComponentSelections[category]
    return id ? bikeComponents.find(component => component.id === id)?.model ?? id : null
  }
  const ratedPower = s.ratedPowerW ?? motor?.rated_power_w
  const market = s.customSellRegion?.trim() || s.sellRegion
  const protocol = motor?.communication_protocol ?? display?.communication_protocol
  const wheel = s.wheelSize ? (/[″"”]/.test(s.wheelSize) ? s.wheelSize : `${s.wheelSize}″`) : null
  const motorImage = motor?.model.toUpperCase().includes("7100") ? "/system-diagrams/a03/motor-m7100.png" : resolveImageUrl(motor?.image_url, motor?.image_path)
  const missing = "—"

  const specs = [
    { label: "Brand", value: brandName?.trim() || "Unspecified" },
    { label: "Bike type", value: s.bikeCategory ? titleCase(s.bikeCategory) : missing },
    { label: "Market", value: market || missing },
    { label: "Voltage", value: s.voltagePlatform ? `${s.voltagePlatform} V` : missing },
    { label: "Rated power", value: ratedPower ? `${ratedPower} W` : missing },
    { label: "Torque", value: motor?.torque_nm != null ? `${motor.torque_nm} Nm` : missing },
    { label: "Wheel size", value: wheel ?? missing },
    { label: "Protocol", value: protocol ?? missing },
    { label: "Battery", value: (battery && batteryEnergyWhLabel(battery, s.voltagePlatform)) || missing },
    { label: "Charger", value: (charger && chargerCurrentLabel(charger)) || missing },
    { label: "Chainring", value: componentModel("chainring") ?? missing },
    { label: "Spider", value: componentModel("spider") ?? missing },
    { label: "Crank", value: componentModel("crank") ?? missing },
  ]

  const sections = buildA03Sections(harnessSections, slotInputs)
  void speedSensorModel
  return {
    loading,
    sheet: {
      motorModel: motor?.model ?? "Motor",
      motorImageUrl: motorImage,
      projectName: projectName ?? "Project",
      specs,
      sections,
      totalHeight: SHEET_HEADER_HEIGHT + sections.reduce((sum, section) => sum + section.height, 0),
    },
  }
}
