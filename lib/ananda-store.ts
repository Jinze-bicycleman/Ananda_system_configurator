"use client"

import { create } from "zustand"
import { persist } from "zustand/middleware"
import { canonicalCableConnection, writeCableValue } from "./cable-connections"

export const DEFAULT_SMALLEST_REAR_TEETH = 11
export const DEFAULT_LARGEST_REAR_TEETH = 43

export type BluetoothAppChoice = "ananda_app" | "third_party"

export type InstallStatus = "equipped" | "not_equipped"
export type AccessoryDetailKey = "lighting" | "throttle" | "electricBrakes"

export interface LightSpec {
  voltageV: number | null
  currentA: number | null
  powerW: number | null
  // Optional product info; may be left blank.
  brand?: string
  model?: string
}
const EMPTY_LIGHT_SPEC: LightSpec = { voltageV: null, currentA: null, powerW: null }

export interface AnandaConfig {
  sellRegion: string | null
  // Free-text market typed in (and saved) when `sellRegion` is "Other".
  customSellRegion: string | null
  regulation: string | null
  speedLimitKmh: number | null
  ratedPowerW: number | null
  bikeCategory: string | null
  wheelSize: string | null
  tyreWidth: string | null
  tyreIsoSize: string | null
  tyreCircumferenceMm: number | null
  driveType: "mid" | "hub" | null
  // Hub systems only: which wheel the hub motor drives. Chosen before the motor.
  hubDrivePosition: "front" | "rear" | null
  voltagePlatform: 24 | 36 | 48 | 52 | null
  motorId: string | null
  // Speed limit (km/h) picked from the chosen motor variant's software options.
  motorSpeedLimitKmh: number | null
  controllerId: string | null
  torqueSensorId: string | null
  cadenceSensorId: string | null
  speedSensorId: string | null
  displayId: string | null
  remoteId: string | null
  batteryId: string | null
  chargerId: string | null
  chargingPortId: string | null
  skippedItems: string[]
  // Package-configuration parts the customer sources from their own supplier.
  // A key's presence means the "3rd party supplier" warning was accepted; the
  // value is the supplier name (may be empty until the user fills it in).
  thirdPartySuppliers: Record<string, string>
  // Product model of each 3rd-party part, keyed like `thirdPartySuppliers`.
  // Both the supplier name and the model are required to complete the part.
  thirdPartyModels: Record<string, string>
  // Drivetrain (stage 4) — tooth counts. `frontTeeth` is the front chainring;
  // `rearTeeth` / `largestRearTeeth` are the smallest / largest rear sprocket.
  frontTeeth: number | null
  rearTeeth: number | null
  largestRearTeeth: number | null
  // Teeth of the chainring picked under Bike Components. When set, the
  // drivetrain stage's front chainring teeth must match it.
  selectedChainringTeeth: number | null
  drivetrainSystemKind: "derailleur" | "gear_hub" | null
  hubGearUpRatio: number | null
  hubGearDownRatio: number | null
  gvwKg: number | null
  climbingRiderWeightKg: number
  climbingAssistanceModeKey: string
  climbingPedalEffortKey: "relaxed" | "normal" | "hard"
  // Accessories (stage 5)
  accessoryIds: string[]
  lightSpecs: Record<string, LightSpec>
  // Per-light installation answer (front / rear / ambient). Lighting is always available.
  lightStatuses: Record<string, InstallStatus>
  throttleStartMode: "zero_start" | "speed_gate" | null
  throttleSpeedGateKmh: number | null
  throttleStatus: InstallStatus | null
  throttleBrand: string
  throttleModel: string
  lightingStatus: InstallStatus | null
  lightingBrand: string
  lightingModel: string
  electricBrakesStatus: InstallStatus | null
  electricBrakesBrand: string
  electricBrakesModel: string
  // Accessory groups the user chose to finish later ("Skip / Complete Later").
  pendingAccessoryDetails: AccessoryDetailKey[]
  customAccessories: { id: string; name: string }[]
  bluetoothApp: BluetoothAppChoice | null
  bluetoothThirdPartyAcknowledged: boolean
  // System diagram (stage 6)
  cableLengths: Record<string, number>
  // How each connection's length was chosen: from the standard catalog list
  // or typed in as a custom length (which needs sales review).
  cableLengthModes: Record<string, "standard" | "custom">
  // Optional extension cable length (metres), keyed by connection name.
  extensionCableLengths: Record<string, number>
  connectorSourcing: "standard" | "custom" | null
  connectorCustomAcknowledged: boolean
  // Package configuration — HMI communication-protocol filter and bike
  // component (chainring / crank / spider) selections.
  hmiProtocolPreference: "can" | "uart"
  bikeComponentSelections: Record<string, string | null>
  currentStep: number
  hasStarted: boolean
}

export interface AnandaActions {
  setField: <K extends keyof AnandaConfig>(key: K, value: AnandaConfig[K]) => void
  setMarket: (market: string) => void
  setRegulation: (regulation: string | null) => void
  setDriveType: (drive: "mid" | "hub") => void
  setVoltage: (voltage: 24 | 36 | 48 | 52) => void
  /** Sets the hub drive position and clears the motor and everything that depends on it. */
  setHubDrivePosition: (position: "front" | "rear") => void
  /**
   * Picks a motor. For hub motors it also drops a controller that is not in
   * `compatibleControllerIds`, and the torque sensor when the motor integrates one.
   */
  selectMotor: (id: string, options?: { compatibleControllerIds?: string[]; integratedTorqueSensor?: boolean }) => void
  setBikeCategory: (category: string) => void
  setItemSkipped: (key: string, skipped: boolean) => void
  /** Picks an Ananda product for a package item and drops any 3rd-party supplier set on it. */
  selectPackageItem: (key: PackageItemKey, id: string) => void
  /** Marks a package item as customer-sourced from a 3rd-party supplier (call after the warning is accepted). */
  enableThirdParty: (key: PackageItemKey) => void
  /** Saves the supplier name and product model of a 3rd-party package item together. */
  setThirdPartyDetails: (key: PackageItemKey, name: string, model: string) => void
  disableThirdParty: (key: PackageItemKey) => void
  toggleAccessory: (id: string) => void
  setCableLength: (connection: string, length: number, mode?: "standard" | "custom") => void
  /** Sets the optional extension cable length for a connection; pass `null` to remove it. */
  setExtensionCableLength: (connection: string, length: number | null) => void
  setStep: (step: number) => void
  resetConfig: () => void
  startConfiguration: () => void
  setLightSpec: (accessoryId: string, patch: Partial<LightSpec>) => void
  addCustomAccessory: (name: string) => void
  removeCustomAccessory: (id: string) => void
  updateCustomAccessory: (id: string, name: string) => void
}

export type PackageItemKey =
  | "controllerId"
  | "torqueSensorId"
  | "cadenceSensorId"
  | "speedSensorId"
  | "displayId"
  | "batteryId"
  | "chargerId"
  | "chargingPortId"

const defaultState: AnandaConfig = {
  sellRegion: null, customSellRegion: null, regulation: null, speedLimitKmh: null, ratedPowerW: null,
  bikeCategory: null, wheelSize: null, tyreWidth: null, tyreIsoSize: null, tyreCircumferenceMm: null,
  driveType: null, hubDrivePosition: null, voltagePlatform: null,
  motorId: null, motorSpeedLimitKmh: null, controllerId: null, torqueSensorId: null, cadenceSensorId: null, speedSensorId: null,
  displayId: null, remoteId: null, batteryId: null, chargerId: null, chargingPortId: null,
  skippedItems: [], thirdPartySuppliers: {}, thirdPartyModels: {},
  frontTeeth: null, rearTeeth: DEFAULT_SMALLEST_REAR_TEETH, largestRearTeeth: DEFAULT_LARGEST_REAR_TEETH,
  selectedChainringTeeth: null,
  drivetrainSystemKind: null, hubGearUpRatio: null, hubGearDownRatio: null, gvwKg: null,
  climbingRiderWeightKg: 75, climbingAssistanceModeKey: "eco", climbingPedalEffortKey: "normal",
  accessoryIds: ["ACC-FL", "ACC-RL"], lightSpecs: {},
  lightStatuses: { "ACC-FL": "equipped", "ACC-RL": "equipped", "ACC-AMB": "not_equipped" },
  throttleStartMode: null, throttleSpeedGateKmh: 15,
  throttleStatus: "not_equipped", throttleBrand: "", throttleModel: "",
  lightingStatus: "equipped", lightingBrand: "", lightingModel: "",
  electricBrakesStatus: "not_equipped", electricBrakesBrand: "", electricBrakesModel: "",
  pendingAccessoryDetails: [], customAccessories: [],
  bluetoothApp: "ananda_app", bluetoothThirdPartyAcknowledged: false,
  cableLengths: {}, cableLengthModes: {}, extensionCableLengths: {}, connectorSourcing: null, connectorCustomAcknowledged: false,
  hmiProtocolPreference: "can", bikeComponentSelections: {},
  currentStep: 1, hasStarted: false,
}

const PERSIST_VERSION = 7

// Version 2 removed the "Recommended Solutions" stage (and the product-target
// inputs that fed it), so stored step numbers shift down by one past stage 2.
function migratePersisted(persisted: unknown, fromVersion: number): Partial<AnandaConfig> {
  const input = { ...((persisted ?? {}) as Record<string, unknown>) }
  if (fromVersion < 2) {
    const oldStep = typeof input.currentStep === "number" ? input.currentStep : 1
    input.currentStep = Math.max(1, oldStep <= 2 ? oldStep : oldStep - 1)
    if (input.rearTeeth == null) input.rearTeeth = DEFAULT_SMALLEST_REAR_TEETH
    if (input.largestRearTeeth == null) input.largestRearTeeth = DEFAULT_LARGEST_REAR_TEETH
  }
  if (fromVersion < 3) {
    // 3rd-party speed sensors are no longer offered, and a 3rd-party battery
    // carries no Ananda charger or charging port.
    const drop = new Set<string>(["speedSensorId"])
    const suppliers = { ...((input.thirdPartySuppliers ?? {}) as Record<string, string>) }
    if ("batteryId" in suppliers) {
      for (const key of BATTERY_DEPENDENT_KEYS) {
        drop.add(key)
        input[key] = null
      }
    }
    const models = { ...((input.thirdPartyModels ?? {}) as Record<string, string>) }
    for (const key of drop) {
      delete suppliers[key]
      delete models[key]
    }
    input.thirdPartySuppliers = suppliers
    input.thirdPartyModels = models
  }
  if (fromVersion < 4) {
    // Lighting now has an explicit installation status; saved projects that
    // already picked lights are treated as equipped (brand/model still to enter).
    const ids = Array.isArray(input.accessoryIds) ? (input.accessoryIds as string[]) : []
    if (input.lightingStatus == null && ids.some((id) => id === "ACC-FL" || id === "ACC-RL" || id === "ACC-AMB")) {
      input.lightingStatus = "equipped"
    }
  }
  if (fromVersion < 5) {
    // Throttle now has an explicit installation status as well.
    const ids = Array.isArray(input.accessoryIds) ? (input.accessoryIds as string[]) : []
    if (input.throttleStatus == null && ids.some((id) => id === "ACC-TH01" || id === "ACC-THO")) {
      input.throttleStatus = "equipped"
    }
  }
  if (fromVersion < 6) {
    // Each light now has its own Equipped / Not Equipped answer.
    const ids = Array.isArray(input.accessoryIds) ? (input.accessoryIds as string[]) : []
    if (input.lightingStatus === "equipped" || input.lightingStatus === "not_equipped") {
      input.lightStatuses = Object.fromEntries(
        LIGHT_ACCESSORY_IDS.map((id) => [id, input.lightingStatus === "equipped" && ids.includes(id) ? "equipped" : "not_equipped"]),
      )
    }
  }
  if (fromVersion < 7) {
    // Front/rear lights are equipped by default; other accessories are not.
    const statuses = (input.lightStatuses ?? {}) as Record<string, string>
    if (Object.keys(statuses).length === 0) {
      input.lightStatuses = defaultState.lightStatuses
      input.lightingStatus = "equipped"
      const ids = Array.isArray(input.accessoryIds) ? (input.accessoryIds as string[]) : []
      input.accessoryIds = Array.from(new Set([...ids, "ACC-FL", "ACC-RL"]))
    }
    if (input.throttleStatus == null) input.throttleStatus = "not_equipped"
    if (input.electricBrakesStatus == null) input.electricBrakesStatus = "not_equipped"
  }
  const known = new Set(Object.keys(defaultState))
  return Object.fromEntries(Object.entries(input).filter(([key]) => known.has(key))) as Partial<AnandaConfig>
}

export const useAnandaStore = create<AnandaConfig & AnandaActions>()(
  persist(
    (set) => ({
      ...defaultState,
      setField: (key, value) => set((state) => {
        // A rear-drive hub motor cannot be combined with an internal gear hub.
        if (key === "drivetrainSystemKind" && value === "gear_hub" && state.driveType === "hub" && state.hubDrivePosition === "rear") return state
        return { ...state, [key]: value }
      }),
      setHubDrivePosition: (position) => set((state) => {
        if (state.hubDrivePosition === position) return state
        const next: Partial<AnandaConfig> = {
          hubDrivePosition: position,
          motorId: null,
          controllerId: null,
          torqueSensorId: null,
          skippedItems: state.skippedItems.filter((item) => item !== "motorId" && item !== "controllerId" && item !== "torqueSensorId"),
          thirdPartySuppliers: Object.fromEntries(Object.entries(state.thirdPartySuppliers).filter(([k]) => k !== "controllerId" && k !== "torqueSensorId")),
          thirdPartyModels: Object.fromEntries(Object.entries(state.thirdPartyModels ?? {}).filter(([k]) => k !== "controllerId" && k !== "torqueSensorId")),
        }
        if (position === "rear" && state.drivetrainSystemKind === "gear_hub") {
          next.drivetrainSystemKind = "derailleur"
          next.hubGearUpRatio = null
          next.hubGearDownRatio = null
          next.rearTeeth = DEFAULT_SMALLEST_REAR_TEETH
          next.largestRearTeeth = DEFAULT_LARGEST_REAR_TEETH
        }
        return { ...state, ...next }
      }),
      selectMotor: (id, options) => set((state) => {
        const next: Partial<AnandaConfig> = {
          motorId: id,
          motorSpeedLimitKmh: state.motorId === id ? state.motorSpeedLimitKmh : null,
          skippedItems: state.skippedItems.filter((item) => item !== "motorId"),
        }
        if (state.driveType === "hub") {
          const allowed = options?.compatibleControllerIds
          if (allowed && state.controllerId && !allowed.includes(state.controllerId)) next.controllerId = null
          if (options?.integratedTorqueSensor) {
            next.torqueSensorId = null
            next.skippedItems = (next.skippedItems ?? []).filter((item) => item !== "torqueSensorId")
            next.thirdPartySuppliers = Object.fromEntries(Object.entries(state.thirdPartySuppliers).filter(([k]) => k !== "torqueSensorId"))
            next.thirdPartyModels = Object.fromEntries(Object.entries(state.thirdPartyModels ?? {}).filter(([k]) => k !== "torqueSensorId"))
          }
        }
        return { ...state, ...next }
      }),
      setMarket: (market) => set((state) => ({ ...state, sellRegion: market, customSellRegion: market === state.sellRegion ? state.customSellRegion : null, regulation: null, speedLimitKmh: null, ratedPowerW: null })),
      setRegulation: (regulation) => set((state) => ({ ...state, regulation })),
      setDriveType: (driveType) => set((state) => ({ ...state, driveType, voltagePlatform: driveType === "mid" && (state.voltagePlatform === 24 || state.voltagePlatform === 52) ? null : state.voltagePlatform, hubDrivePosition: null, motorId: null, controllerId: null, torqueSensorId: null, cadenceSensorId: null, speedSensorId: null, displayId: null, remoteId: null, batteryId: null, chargerId: null, chargingPortId: null, skippedItems: [], thirdPartySuppliers: {}, thirdPartyModels: {} })),
      setVoltage: (voltagePlatform) => set((state) => ({ ...state, voltagePlatform, motorId: null, controllerId: null, batteryId: null, chargerId: null, chargingPortId: null, skippedItems: [], thirdPartySuppliers: {}, thirdPartyModels: {} })),
      setBikeCategory: (bikeCategory) => set((state) => ({ ...state, bikeCategory, wheelSize: null, tyreWidth: null, tyreIsoSize: null, tyreCircumferenceMm: null })),
      setItemSkipped: (key, skipped) => set((state) => ({
        skippedItems: skipped ? Array.from(new Set([...state.skippedItems, key])) : state.skippedItems.filter((item) => item !== key),
      })),
      selectPackageItem: (key, id) => set((state) => {
        const { [key]: _removed, ...suppliers } = state.thirdPartySuppliers
        const { [key]: _removedModel, ...models } = state.thirdPartyModels ?? {}
        void _removed
        void _removedModel
        return { [key]: id, thirdPartySuppliers: suppliers, thirdPartyModels: models, skippedItems: state.skippedItems.filter((item) => item !== key) }
      }),
      enableThirdParty: (key) => set((state) => {
        // A 3rd-party battery has no Ananda charger or charging port, so drop
        // any earlier choice (and its supplier details) to keep it out of the report.
        const dropped: string[] = key === "batteryId" ? [...BATTERY_DEPENDENT_KEYS] : []
        const withoutDropped = <T,>(record: Record<string, T>) => Object.fromEntries(Object.entries(record ?? {}).filter(([k]) => !dropped.includes(k))) as Record<string, T>
        return {
          [key]: null,
          ...(key === "batteryId" ? { chargerId: null, chargingPortId: null } : {}),
          skippedItems: state.skippedItems.filter((item) => item !== key && !dropped.includes(item)),
          thirdPartySuppliers: { ...withoutDropped(state.thirdPartySuppliers), [key]: state.thirdPartySuppliers[key] ?? "" },
          thirdPartyModels: { ...withoutDropped(state.thirdPartyModels), [key]: state.thirdPartyModels?.[key] ?? "" },
        }
      }),
      setThirdPartyDetails: (key, name, model) => set((state) => ({
        thirdPartySuppliers: { ...state.thirdPartySuppliers, [key]: name },
        thirdPartyModels: { ...state.thirdPartyModels, [key]: model },
      })),
      disableThirdParty: (key) => set((state) => {
        const { [key]: _removed, ...suppliers } = state.thirdPartySuppliers
        const { [key]: _removedModel, ...models } = state.thirdPartyModels ?? {}
        void _removed
        void _removedModel
        return { thirdPartySuppliers: suppliers, thirdPartyModels: models }
      }),
      toggleAccessory: (id) => set((state) => ({ accessoryIds: state.accessoryIds.includes(id) ? state.accessoryIds.filter((item) => item !== id) : [...state.accessoryIds, id] })),
      setCableLength: (connection, length, mode = "standard") => set((state) => ({
        cableLengths: writeCableValue(state.cableLengths, connection, length),
        cableLengthModes: writeCableValue(state.cableLengthModes, connection, mode),
      })),
      setExtensionCableLength: (connection, length) => set((state) => {
        if (length === null) {
          const next = { ...state.extensionCableLengths }
          delete next[canonicalCableConnection(connection)]
          if (canonicalCableConnection(connection) === "Display → Motor unit") delete next["Display → Motor Unit"]
          return { extensionCableLengths: next }
        }
        return { extensionCableLengths: writeCableValue(state.extensionCableLengths, connection, length) }
      }),
      setStep: (currentStep) => set({ currentStep }),
      resetConfig: () => set({ ...defaultState, hasStarted: true }),
      startConfiguration: () => set({ hasStarted: true }),
      setLightSpec: (accessoryId, patch) => set((state) => {
        const existing = state.lightSpecs[accessoryId] ?? EMPTY_LIGHT_SPEC
        return { lightSpecs: { ...state.lightSpecs, [accessoryId]: { ...existing, ...patch } } }
      }),
      addCustomAccessory: (name) => set((state) => ({
        customAccessories: [...state.customAccessories, { id: `custom-${Date.now()}-${Math.round(Math.random() * 1000)}`, name }],
      })),
      removeCustomAccessory: (id) => set((state) => ({ customAccessories: state.customAccessories.filter((a) => a.id !== id) })),
      updateCustomAccessory: (id, name) => set((state) => ({
        customAccessories: state.customAccessories.map((a) => (a.id === id ? { ...a, name } : a)),
      })),
    }),
    {
      name: "ananda-edrive-config-v1",
      version: PERSIST_VERSION,
      migrate: (persisted, version) => migratePersisted(persisted, version) as AnandaConfig & AnandaActions,
      partialize: (state) =>
        Object.fromEntries(Object.entries(state).filter(([, value]) => typeof value !== "function")) as unknown as AnandaConfig & AnandaActions,
    },
  ),
)

export { defaultState }

export const OTHER_MARKET = "Other"

/** True once a market is chosen; "Other" additionally needs a saved custom region name. */
export const hasSellRegion = (state: Pick<AnandaConfig, "sellRegion" | "customSellRegion">) =>
  Boolean(state.sellRegion) && (state.sellRegion !== OTHER_MARKET || Boolean(state.customSellRegion?.trim()))

/** Display name of the market; shows the saved custom region when "Other" is chosen. */
export const sellRegionName = (state: Pick<AnandaConfig, "sellRegion" | "customSellRegion">) =>
  state.sellRegion === OTHER_MARKET && state.customSellRegion?.trim() ? state.customSellRegion.trim() : state.sellRegion

/**
 * True when the target market is the United States. The market list offers "North America"
 * (whose Class 1/2/3 regulations are the US e-bike classes), and "Other" lets the user type
 * "United States" / "USA" / "US" directly.
 */
export const isUnitedStatesMarket = (state: Pick<AnandaConfig, "sellRegion" | "customSellRegion">) => {
  if (state.sellRegion === "North America") return true
  const custom = state.sellRegion === OTHER_MARKET ? state.customSellRegion?.trim().toLowerCase().replace(/\./g, "") : ""
  return custom === "us" || custom === "usa" || custom === "united states" || custom === "united states of america"
}

export const hasProjectContext = (state: AnandaConfig) => hasSellRegion(state) && Boolean(state.regulation)
export const hasBikeCategory = (state: AnandaConfig) => Boolean(state.bikeCategory && state.wheelSize && state.tyreCircumferenceMm)
export const hasDriveAndVoltage = (state: AnandaConfig) => Boolean(state.driveType && state.voltagePlatform)
export const hasMotor = (state: AnandaConfig) => Boolean(state.motorId)

/**
 * The charging port category is hidden from the whole workflow for now. The
 * data, catalog and rendering code stay in place; flip this to `true` to bring
 * the port selection, summary and report rows back.
 */
export const CHARGING_PORT_ENABLED = false

/** Parts that only apply when the battery is an Ananda product. */
export const BATTERY_DEPENDENT_KEYS = ["chargerId", "chargingPortId"] as const

/** The charger and charging port are only offered with an Ananda battery. */
export const showsChargerSection = (state: Pick<AnandaConfig, "thirdPartySuppliers">) => !("batteryId" in state.thirdPartySuppliers)

export function packageItemKeys(driveType: AnandaConfig["driveType"], state?: Pick<AnandaConfig, "thirdPartySuppliers">): (keyof AnandaConfig)[] {
  const base: (keyof AnandaConfig)[] = ["motorId", "displayId", "speedSensorId", "batteryId"]
  if (!state || showsChargerSection(state)) {
    base.push("chargerId")
    if (CHARGING_PORT_ENABLED) base.push("chargingPortId")
  }
  // Torque and cadence sensors are optional on hub systems and integrated into mid-drive motors, so neither is required.
  return driveType === "hub" ? ["motorId", "controllerId", ...base.slice(1)] : base
}

export const LIGHT_ACCESSORY_IDS = ["ACC-FL", "ACC-RL", "ACC-AMB"]
export const THROTTLE_ACCESSORY_IDS = ["ACC-TH01", "ACC-THO"]

export type AccessoryDetailState = "complete" | "pending" | "incomplete" | "not_equipped" | "not_selected"

type AccessoryDetailInput = Pick<
  AnandaConfig,
  | "accessoryIds" | "pendingAccessoryDetails" | "throttleStatus" | "throttleBrand" | "throttleModel"
  | "lightingStatus" | "lightingBrand" | "lightingModel" | "lightStatuses" | "lightSpecs"
  | "electricBrakesStatus" | "electricBrakesBrand" | "electricBrakesModel"
>

/** Lighting is complete once every light is answered and each equipped light has voltage and power. Brand/model are optional. */
export function lightingDetailState(state: Pick<AnandaConfig, "lightStatuses" | "lightSpecs">): AccessoryDetailState {
  const answers = LIGHT_ACCESSORY_IDS.map((id) => state.lightStatuses[id])
  if (answers.some((a) => a == null)) return "incomplete"
  const equipped = LIGHT_ACCESSORY_IDS.filter((id) => state.lightStatuses[id] === "equipped")
  if (equipped.length === 0) return "not_equipped"
  const ready = equipped.every((id) => {
    const spec = state.lightSpecs[id]
    return spec?.voltageV != null && spec?.powerW != null
  })
  return ready ? "complete" : "incomplete"
}

/**
 * Where a brand/model accessory group stands. "Skip / Complete Later" makes it
 * pending, which is never counted as completed. A throttle only needs details
 * once one has been selected.
 */
export function accessoryDetailState(state: AccessoryDetailInput, key: AccessoryDetailKey): AccessoryDetailState {
  const filled = (brand: string, model: string) => brand.trim().length > 0 && model.trim().length > 0
  if (key === "throttle") {
    if (state.pendingAccessoryDetails.includes(key)) return "pending"
    if (state.throttleStatus === "not_equipped") return "not_equipped"
    if (state.throttleStatus === "equipped") {
      const selected = state.accessoryIds.some((id) => THROTTLE_ACCESSORY_IDS.includes(id))
      return selected && filled(state.throttleBrand, state.throttleModel) ? "complete" : "incomplete"
    }
    return "incomplete"
  }
  if (key === "lighting") return lightingDetailState(state)
  const status = state.electricBrakesStatus
  const brand = state.electricBrakesBrand
  const model = state.electricBrakesModel
  if (state.pendingAccessoryDetails.includes(key)) return "pending"
  if (status === "not_equipped") return "not_equipped"
  if (status === "equipped") return filled(brand, model) ? "complete" : "incomplete"
  return "incomplete"
}

export const ACCESSORY_DETAIL_KEYS: AccessoryDetailKey[] = ["lighting", "throttle", "electricBrakes"]

/** Every accessory group is either finished, not applicable, or explicitly deferred. */
export const hasAccessoryDetails = (state: AccessoryDetailInput) =>
  ACCESSORY_DETAIL_KEYS.every((key) => accessoryDetailState(state, key) !== "incomplete")

export const hasThirdPartySupplier = (state: AnandaConfig, key: string) => key in state.thirdPartySuppliers

/** Product model entered for a 3rd-party part; saved projects from before models existed have none. */
export const thirdPartyModelOf = (state: AnandaConfig, key: string) => state.thirdPartyModels?.[key] ?? ""

/** A 3rd-party part is complete only once both the supplier name and the product model are filled in. */
export const isThirdPartyComplete = (state: AnandaConfig, key: string) =>
  hasThirdPartySupplier(state, key) &&
  (state.thirdPartySuppliers[key] ?? "").trim().length > 0 &&
  thirdPartyModelOf(state, key).trim().length > 0

export const isItemSatisfied = (state: AnandaConfig, key: keyof AnandaConfig) =>
  Boolean(state[key]) ||
  state.skippedItems.includes(key) ||
  isThirdPartyComplete(state, key)

export const hasCoreComponents = (state: AnandaConfig) =>
  hasMotor(state) && packageItemKeys(state.driveType, state).every((key) => isItemSatisfied(state, key))

/** Why the front chainring teeth do not match the chosen Bike Components chainring, or null when they agree. */
export const chainringMismatch = (state: AnandaConfig) =>
  state.selectedChainringTeeth != null && state.frontTeeth != null && state.frontTeeth !== state.selectedChainringTeeth
    ? { entered: state.frontTeeth, expected: state.selectedChainringTeeth }
    : null

// The drivetrain stage needs three positive tooth counts (smallest rear
// sprocket <= largest), and the front count must agree with the chainring
// selected under Bike Components.
export const hasDrivetrain = (state: AnandaConfig) =>
  Boolean(
    state.frontTeeth != null &&
      state.frontTeeth > 0 &&
      state.rearTeeth != null &&
      state.rearTeeth > 0 &&
      state.largestRearTeeth != null &&
      state.largestRearTeeth > 0 &&
      state.rearTeeth <= state.largestRearTeeth &&
      !chainringMismatch(state),
  )
