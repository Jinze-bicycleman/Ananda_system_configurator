import { describe, expect, it } from "vitest"
import { defaultState, useAnandaStore } from "./ananda-store"
import { useProjectsStore } from "./ananda-projects"
import { cableValue, HMI_CONNECTION } from "./cable-connections"
import { harnessLengthLabel, supportsSeries7000Harness, resolveSeries7000Harness, resolveHarnessCableSections } from "./m7200-harness"

const products = { display: { model: "D16" }, battery: { model: "BT01" }, speedSensor: { model: "SR01", cable_length_mm: 850 } }
const config = () => ({ ...defaultState, driveType: "mid" as const, motorId: "catalog-uuid", displayId: "d", batteryId: "b", speedSensorId: "s", accessoryIds: ["ACC-FL", "ACC-RL", "ACC-TH01"] })

describe("7000-series harness selection and cable boundary", () => {
  it("saves and reloads five independent section lengths without changing the catalog", () => {
    useAnandaStore.setState({ ...config(), cableLengths: {} })
    const sections = resolveHarnessCableSections(useAnandaStore.getState(), resolveSeries7000Harness(config(), products))
    const lengths = [1.1, 0.45, 1.2, 0.9, 0.65]
    sections.forEach((section, i) => useAnandaStore.getState().setCableLength(section.connection, lengths[i], "custom"))
    const id = "five-sections"
    useProjectsStore.setState({ activeProjectId: id, projects: [{ id, name: "Five cables", referenceNumber: "TEST-0001", createdAt: 0, updatedAt: 0, config: config() }] })
    useProjectsStore.getState().saveActive()
    useAnandaStore.setState({ cableLengths: {} })
    useProjectsStore.getState().openProject(id)
    const slots = resolveSeries7000Harness(useAnandaStore.getState(), products)
    const restored = resolveHarnessCableSections(useAnandaStore.getState(), slots)
    expect(restored.map(section => section.lengthMm)).toEqual(lengths.map(m => m * 1000))
    expect(restored[2].catalogLengthMm).toBe(850)
    expect(slots.find(slot => slot.id === "speedSensor")?.lengthMm).toBe(1200)
    expect(products.speedSensor.cable_length_mm).toBe(850)
    expect(harnessLengthLabel(slots.find(slot => slot.id === "battery")!)).toContain("no cable")
  })
  it("gates on the selected catalog model, including drive type", () => {
    expect(supportsSeries7000Harness(config(), { model: "M7200" })).toBe(true)
    expect(supportsSeries7000Harness(config(), { model: "M7100" })).toBe(true)
    expect(supportsSeries7000Harness(config(), { model: "M7600" })).toBe(true)
    expect(supportsSeries7000Harness(config(), { model: " m7100 " })).toBe(true)
    expect(supportsSeries7000Harness(config(), { model: "M8000" })).toBe(false)
    expect(supportsSeries7000Harness(config(), { model: "M7200X" })).toBe(false)
    expect(supportsSeries7000Harness({ driveType: "hub" }, { model: "M7200" })).toBe(false)
    expect(supportsSeries7000Harness(config(), null)).toBe(false)
  })
  it("keeps configured components distinct from empty and unsupported slots", () => {
    const slots = resolveSeries7000Harness(config(), products)
    expect(slots.find(x => x.id === "hmi")).toMatchObject({ model: "D16", lengthMm: null, editable: true })
    expect(slots.find(x => x.id === "frontLight")?.model).toBe("Front Light")
    expect(slots.find(x => x.id === "throttle")?.model).toBe("TH-01 Throttle")
    expect(resolveSeries7000Harness({ ...config(), accessoryIds: ["ACC-FL"] }, products).find(x => x.id === "throttle")?.model).toBeNull()
    for (const id of ["brake1", "brake2", "gear", "iot"]) {
      const slot = slots.find(x => x.id === id)!
      expect(slot.model).toBeNull()
      expect(harnessLengthLabel(slot)).toBeNull()
    }
    expect(harnessLengthLabel(slots.find(x => x.id === "battery")!)).toContain("no cable")
  })
  it("reads the catalog sensor lead and hides it when skipped, even with a stale selection", () => {
    expect(resolveSeries7000Harness(config(), products).find(x => x.id === "speedSensor")?.lengthMm).toBe(850)
    const slot = resolveSeries7000Harness({ ...config(), skippedItems: ["speedSensorId"] }, products).find(x => x.id === "speedSensor")!
    expect(slot.model).toBeNull()
    expect(harnessLengthLabel(slot)).toBeNull()
  })
  it("honors third-party flags ahead of stale catalog selections", () => {
    const slots = resolveSeries7000Harness({ ...config(), thirdPartySuppliers: { displayId: "Customer", batteryId: "Supplier", speedSensorId: "Custom" } }, products)
    expect(slots.find(x => x.id === "hmi")).toMatchObject({ model: "3rd party: Customer", editable: false })
    expect(slots.find(x => x.id === "speedSensor")?.lengthMm).toBeNull()
    expect(slots.find(x => x.id === "cage")?.model).toBeNull()
  })
  it("shows the chosen charging port in the battery cage slot", () => {
    const port = { model: "XLR 3-Pin" }
    const cage = (state: object) => resolveSeries7000Harness({ ...config(), ...state }, { ...products, chargingPort: port }).find(x => x.id === "cage")?.model
    expect(cage({})).toBe("XLR 3-Pin")
    expect(cage({ skippedItems: ["chargingPortId"] })).toBeNull()
    expect(cage({ thirdPartySuppliers: { chargingPortId: "Supplier" } })).toBe("3rd party: Supplier")
    expect(resolveSeries7000Harness(config(), products).find(x => x.id === "cage")?.model).toBeNull()
  })
  it("preserves either saved HMI spelling and round-trips edits through project save/reload", () => {
    useAnandaStore.setState({ ...config(), cableLengths: { "Display → Motor Unit": 1.235 } })
    const id = "harness-test-project"
    useProjectsStore.setState({ activeProjectId: id, projects: [{ id, name: "Harness test", referenceNumber: "TEST-0002", createdAt: 0, updatedAt: 0, config: useAnandaStore.getState() }] })
    expect(cableValue(useAnandaStore.getState().cableLengths, HMI_CONNECTION)).toBe(1.235)
    expect(resolveSeries7000Harness(useAnandaStore.getState(), products)[0].lengthMm).toBe(1235)
    useAnandaStore.getState().setCableLength("Display → Motor Unit", 1.37, "custom")
    useProjectsStore.getState().saveActive()
    useAnandaStore.setState({ cableLengths: {} })
    useProjectsStore.getState().openProject(id)
    expect(resolveSeries7000Harness(useAnandaStore.getState(), products)[0].lengthMm).toBe(1370)
    expect(useAnandaStore.getState().cableLengthModes[HMI_CONNECTION]).toBe("custom")
    expect(cableValue({ [HMI_CONNECTION]: 1.2, "Display → Motor Unit": 0.9 }, HMI_CONNECTION)).toBe(1.2)
  })
})
