"use client"

import { useEffect, useState, type CSSProperties } from "react"
import { Check, Download, Maximize2, MoveHorizontal, Scan, ZoomIn, ZoomOut } from "lucide-react"
import { useProjectsStore } from "@/lib/ananda-projects"
import { useAnandaStore } from "@/lib/ananda-store"
import { useReportData } from "@/lib/ananda-report"
import { useBikeComponents, chargerVoltageLabel, chargerCurrentLabel, batteryVoltageLabel, batteryDischargeLabel, batteryNormalDischargeLabel, batteryCapacityAhLabel, batteryEnergyWhLabel, type BikeComponentRow } from "@/lib/ananda-packages"
import type { HarnessCableSection } from "@/lib/m7200-harness"
import { HarnessSectionLengthEditor } from "./harness-section-length-editor"
import { useBikeOverview } from "@/lib/bike-overview/use-bike-overview"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"

const position = (x: number, y: number, width: number): CSSProperties => ({
  position: "absolute", left: `${x / 6468 * 100}%`, top: `${y / 7288 * 100}%`,
  width: `${width / 6468 * 100}%`, transform: "translate(-50%, -50%)",
})

type ReportParts = ReturnType<typeof useReportData>

const joinDetails = (parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ")

/** Chosen components with a one-line spec summary, taken from the same scope-of-supply list the report uses. */
type SummaryInput = Pick<ReportParts, "motor" | "display" | "battery" | "charger" | "chargingPort" | "controller" | "speedSensorModel" | "scopeOfSupplyItems" | "isMid" | "accessories"> & {
  hmiProtocolPreference: "can" | "uart"
  voltagePlatform: number | null
  lightSpecs: Record<string, { voltageV: number | null; currentA: number | null; powerW: number | null }>
  bikeComponentSelections: Record<string, string | null>
  bikeComponents: BikeComponentRow[]
}

/** The protocol the user picked, when the display supports it; otherwise whatever the catalog lists. */
function displayProtocol(listed: string | null | undefined, preference: "can" | "uart") {
  if (!listed) return null
  const supported = listed.toLowerCase().split(/[^a-z]+/).filter(Boolean)
  return supported.includes(preference) ? preference.toUpperCase() : listed
}

const lightDetail = (spec?: { voltageV: number | null; currentA: number | null; powerW: number | null }) => {
  const filled = joinDetails([spec?.voltageV != null && `${spec.voltageV} V`, spec?.currentA != null && `${spec.currentA} A`, spec?.powerW != null && `${spec.powerW} W`])
  return filled || "Specs not entered"
}

/** Chosen components with a one-line spec summary, taken from the same scope-of-supply list the report uses. */
function componentSummary(r: SummaryInput) {
  const details: Record<string, string> = {
    Motor: joinDetails([r.motor?.torque_nm != null && `${r.motor.torque_nm} Nm`, r.motor?.rated_power_w != null && `${r.motor.rated_power_w} W`, r.motor?.weight_kg != null && `${r.motor.weight_kg} kg`, r.motor?.communication_protocol]),
    Controller: joinDetails([r.controller?.rated_current_a != null && `${r.controller.rated_current_a} A`, r.controller?.communication_protocol]),
    "Display (HMI)": joinDetails([r.display?.connection_type, r.display?.bluetooth && "Bluetooth", displayProtocol(r.display?.communication_protocol, r.hmiProtocolPreference)]),
    Battery: joinDetails([r.battery && batteryVoltageLabel(r.battery), r.battery && batteryEnergyWhLabel(r.battery, r.voltagePlatform), r.battery && batteryCapacityAhLabel(r.battery, r.voltagePlatform), r.battery && batteryNormalDischargeLabel(r.battery, r.voltagePlatform) && `${batteryNormalDischargeLabel(r.battery, r.voltagePlatform)} normal`, r.battery && batteryDischargeLabel(r.battery, r.voltagePlatform) && `${batteryDischargeLabel(r.battery, r.voltagePlatform)} max`, r.battery?.weight_kg != null && `${r.battery.weight_kg} kg`]),
    Charger: joinDetails(r.charger ? [chargerVoltageLabel(r.charger), chargerCurrentLabel(r.charger)] : []),
  }
  const lights = new Map(r.accessories.filter(a => a.category === "lights").map(a => [a.name, a.id]))
  return r.scopeOfSupplyItems
    .filter(item => !item.label.startsWith("Cable"))
    .map(item => {
      if (item.thirdParty) return { label: item.label, value: item.value, detail: "" }
      const lightId = lights.get(item.value)
      if (lightId) return { label: item.value, value: "", detail: lightDetail(r.lightSpecs[lightId]) }
      const bikePartId = r.bikeComponentSelections[item.label.toLowerCase()]
      const bikePart = bikePartId ? r.bikeComponents.find(c => c.id === bikePartId) : null
      if (bikePart) return { label: item.label, value: item.value, detail: joinDetails([bikePart.teeth != null && `${bikePart.teeth}T`, bikePart.weight_kg != null && `${bikePart.weight_kg} kg`]) }
      return { label: item.label, value: item.value, detail: details[item.label] ?? "" }
    })
}

/** Drawing + live overlays. `fitWidthPx` renders the sheet at that pixel width (full size view); omit it for the inline scrollable version. */
export function HarnessDrawing({ fitWidthPx, thumbnail = false }: { fitWidthPx?: number; thumbnail?: boolean }) {
  const fit = fitWidthPx !== undefined
  const s = useAnandaStore()
  const projectName = useProjectsStore(state => state.projects.find(project => project.id === state.activeProjectId)?.name)
  const brandName = useProjectsStore(state => state.brandName)
  // The report owns the slot data for both this drawing and exported reports.
  const { harnessSlots, harnessSections, motor, display, battery, charger, chargingPort, controller, speedSensorModel, scopeOfSupplyItems, isMid, accessories } = useReportData()
  const { components: bikeComponents } = useBikeComponents()
  const selectedComponents = componentSummary({
    motor, display, battery, charger, chargingPort, controller, speedSensorModel, scopeOfSupplyItems, isMid, accessories, bikeComponents,
    hmiProtocolPreference: s.hmiProtocolPreference, voltagePlatform: s.voltagePlatform, lightSpecs: s.lightSpecs, bikeComponentSelections: s.bikeComponentSelections,
  })
  const { cables } = useBikeOverview()
  const profileKeys: Record<string, string> = { hmi: "hmi", speedSensor: "sensor", power: "power" }
  const profileCable = (sectionId: string) => cables.find(c => c.key === profileKeys[sectionId]) ?? null
  const length = (section: HarnessCableSection) => {
    const label = `${section.lengthMm ?? section.defaultLengthMm} mm`
    if (thumbnail) return <span className="inline-flex min-h-[2cqw] items-center justify-center whitespace-nowrap rounded-[0.35cqw] border-[0.1cqw] border-green-700 bg-white px-[0.6cqw] font-semibold text-green-900">{label}</span>
    return (
      <Popover>
        <PopoverTrigger asChild>
          <button type="button" aria-label={`Edit ${section.label} length: ${label}`}
            className="inline-flex min-h-[2cqw] items-center justify-center whitespace-nowrap rounded-[0.35cqw] border-[0.1cqw] border-green-700 bg-white px-[0.6cqw] font-semibold text-green-900 underline underline-offset-[0.25cqw] focus-visible:outline-[0.15cqw] focus-visible:outline-offset-[0.15cqw] focus-visible:outline-green-800">
            {label}
          </button>
        </PopoverTrigger>
        <PopoverContent align="center" collisionPadding={16} className="max-h-[80vh] w-[min(34rem,calc(100vw-2rem))] overflow-y-auto p-0">
          <HarnessSectionLengthEditor section={section} cable={profileCable(section.id)} />
        </PopoverContent>
      </Popover>
    )
  }

  return (
    <div className={thumbnail ? "pointer-events-none mx-auto w-fit select-none" : fit ? "mx-auto w-fit" : "overflow-x-auto border border-border"}
      {...(thumbnail ? { "aria-hidden": true } : { tabIndex: fit ? undefined : 0, role: "region", "aria-label": `${fit ? "Full size" : "Scrollable"} ${motor?.model ?? "7000 series"} system diagram` })}>
      <div className={fit ? "relative bg-white" : "relative w-full min-w-[1600px]"}
        style={{ aspectRatio: "6468 / 7288", containerType: "inline-size", ...(fit ? { width: `${fitWidthPx}px` } : {}) }}>
          {/* Preserve the approved artwork as an external, unmodified image. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/system-diagrams/m7200-harness-map.svg" alt={`7000-series wiring artwork for ${motor?.model ?? "the selected motor"}. Live component labels and cable lengths are overlaid. These models share the approved M7200 artwork.`} width={6468} height={7288} className="absolute inset-0 h-full w-full" />
          <div style={{ fontSize: "0.88cqw", lineHeight: 1.25 }}>
            {([["P2 · HMI / brake / front light", 80], ["P4 · Rear light / turn signals", 1518], ["P5 · Speed sensor", 2728], ["P3 · Throttle / gear sensor / IoT", 4015], ["P1 · Battery", 5594]] as const).map(([label, y]) => (
              <h4 key={y} style={position(y === 5594 ? 5510 : 4300, y, y === 5594 ? 1780 : 3900)} className="bg-[#bdd5bc] px-2 text-center font-bold text-slate-900">{label}</h4>
            ))}
            {harnessSlots.map(slot => (
              <div key={slot.id}>
                <div style={{ ...position(slot.x, slot.y, slot.width), minHeight: "2.4cqw" }} tabIndex={0} data-harness-component-for={slot.id} aria-label={`${slot.label}: ${slot.model ?? "empty"}`}
                  className="flex items-center justify-between gap-2 rounded bg-white px-2 py-1 text-slate-900 outline-offset-2 focus-visible:outline-2 focus-visible:outline-green-800">
                  <span className="min-w-0 flex-1 break-words font-semibold">{slot.model ?? "empty"}</span>
                </div>
              </div>
            ))}
            {harnessSections.map(section => (
              <div key={section.id} data-harness-length-for={section.id} style={position(section.x, section.y, 630)} className="text-center">
                <span className="mb-[0.2cqw] block bg-white text-slate-600">{section.label.slice(0, 2)} cable</span>
                {length(section)}
              </div>
            ))}
            <p style={position(4060, 6020, 630)} className="rounded bg-white px-2 py-1 text-center text-slate-600">Docking interface · no cable</p>
            {/* Anchored to the top-left of the artwork's second white panel (x 100-1947, y 2656-7188) so it scales with the sheet. */}
            <div style={{ position: "absolute", left: `${150 / 6468 * 100}%`, top: `${2716 / 7288 * 100}%`, width: `${1650 / 6468 * 100}%`, height: `${4400 / 7288 * 100}%`, fontSize: "0.98cqw", lineHeight: 1.25, padding: "1cqw", display: "flex", flexDirection: "column", gap: "1.2cqw", overflow: "hidden" }} className="rounded bg-white text-slate-900">
              <dl className="flex shrink-0 flex-col" style={{ gap: "0.8cqw" }}>
                <dt className="font-bold">Project specification</dt>
                {[["Project", projectName], ["Brand", brandName], ["Motor", motor?.model], ["Bike", s.bikeCategory], ["Market", s.customSellRegion || s.sellRegion], ["Voltage", s.voltagePlatform ? `${s.voltagePlatform} V` : null], ["Rated power", (s.ratedPowerW ?? motor?.rated_power_w) ? `${s.ratedPowerW ?? motor?.rated_power_w} W` : null], ["Wheel", s.wheelSize]].map(([label, value]) => (
                  <div key={label} className="grid grid-cols-[40%_minmax(0,1fr)]" style={{ columnGap: "0.6cqw" }}><dt className="font-semibold">{label}</dt><dd className="break-words">{value || "Unspecified"}</dd></div>
                ))}
              </dl>
              <div className="min-h-0 flex-1 overflow-hidden border-t border-slate-300" style={{ paddingTop: "1cqw" }}>
                <p className="font-bold" style={{ marginBottom: "0.8cqw" }}>Selected components</p>
                <ul className="flex flex-col" style={{ gap: "0.8cqw" }}>
                  {selectedComponents.map(item => (
                    <li key={`${item.label}-${item.value}`} className="min-w-0">
                      <div className="grid grid-cols-[40%_minmax(0,1fr)]" style={{ columnGap: "0.6cqw" }}>
                        <span className="break-words font-semibold">{item.label}</span>
                        <span className="break-words">{item.value}</span>
                      </div>
                      {item.detail && <p className="break-words text-slate-600" style={{ marginTop: "0.2cqw" }}>{item.detail}</p>}
                    </li>
                  ))}
                  {selectedComponents.length === 0 && <li className="text-slate-600">No components selected yet.</li>}
                </ul>
              </div>
            </div>
          </div>
      </div>
    </div>
  )
}

export function DiagramPdfButton({ className }: { className?: string }) {
  const s = useAnandaStore()
  const projectName = useProjectsStore(state => state.projects.find(project => project.id === state.activeProjectId)?.name)
  const brandName = useProjectsStore(state => state.brandName)
  const { harnessSlots, harnessSections, motor, display, battery, charger, chargingPort, controller, speedSensorModel, scopeOfSupplyItems, isMid, accessories } = useReportData()
  const { components: bikeComponents } = useBikeComponents()
  const [busy, setBusy] = useState(false)

  const download = async () => {
    setBusy(true)
    try {
      const { generateDiagramPdf } = await import("@/lib/ananda-diagram-pdf")
      const components = componentSummary({
        motor, display, battery, charger, chargingPort, controller, speedSensorModel, scopeOfSupplyItems, isMid, accessories, bikeComponents,
        hmiProtocolPreference: s.hmiProtocolPreference, voltagePlatform: s.voltagePlatform, lightSpecs: s.lightSpecs, bikeComponentSelections: s.bikeComponentSelections,
      })
      const ratedPower = s.ratedPowerW ?? motor?.rated_power_w
      const safeName = (projectName ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
      await generateDiagramPdf({
        title: `${motor?.model ?? "7000 series"} system diagram`,
        fileName: safeName ? `ananda-${safeName}-system-diagram.pdf` : "ananda-system-diagram.pdf",
        slots: harnessSlots.map(slot => ({ x: slot.x, y: slot.y, width: slot.width, model: slot.model })),
        sections: harnessSections.map(section => ({ x: section.x, y: section.y, label: section.label, lengthMm: section.lengthMm ?? section.defaultLengthMm })),
        specs: [["Project", projectName ?? ""], ["Brand", brandName ?? ""], ["Motor", motor?.model ?? ""], ["Bike", s.bikeCategory ?? ""], ["Market", s.customSellRegion || s.sellRegion || ""], ["Voltage", s.voltagePlatform ? `${s.voltagePlatform} V` : ""], ["Rated power", ratedPower ? `${ratedPower} W` : ""], ["Wheel", s.wheelSize ?? ""]],
        components,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button type="button" variant="outline" size="lg" className={className} disabled={busy} onClick={download}>
      <Download className="size-5" aria-hidden="true" />
      {busy ? "Preparing system diagram PDF..." : "Download system diagram PDF"}
    </Button>
  )
}

const MIN_SCALE = 0.25
const MAX_SCALE = 3
const ZOOM_STEP = 1.25
const VIEW_PADDING = 32
const SHEET_RATIO = 6468 / 7288

/** Zoomable full size view. Scale 1 means the sheet spans the full viewer width; `null` fits the whole sheet on screen. */
function FullSizeViewer() {
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [scale, setScale] = useState<number | null>(1)

  useEffect(() => {
    if (!viewport) return
    const measure = () => setSize({ width: viewport.clientWidth, height: viewport.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [viewport])

  const fitWidth = Math.max(size.width - VIEW_PADDING, 0)
  const fitPage = Math.min(fitWidth, Math.max(size.height - VIEW_PADDING, 0) * SHEET_RATIO)
  const effectiveScale = scale ?? (fitWidth > 0 ? fitPage / fitWidth : 1)
  const zoomBy = (factor: number) => setScale(Math.min(MAX_SCALE, Math.max(MIN_SCALE, effectiveScale * factor)))

  return (
    <>
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-2" role="toolbar" aria-label="Zoom controls">
        <Button type="button" variant="outline" size="icon" aria-label="Zoom out" disabled={effectiveScale <= MIN_SCALE} onClick={() => zoomBy(1 / ZOOM_STEP)}>
          <ZoomOut className="size-4" aria-hidden="true" />
        </Button>
        <span className="min-w-14 text-center text-sm tabular-nums" aria-live="polite">{Math.round(effectiveScale * 100)}%</span>
        <Button type="button" variant="outline" size="icon" aria-label="Zoom in" disabled={effectiveScale >= MAX_SCALE} onClick={() => zoomBy(ZOOM_STEP)}>
          <ZoomIn className="size-4" aria-hidden="true" />
        </Button>
        <Button type="button" variant="outline" size="sm" className="ml-2 gap-2" onClick={() => setScale(null)}>
          <Scan className="size-4" aria-hidden="true" />
          Fit to screen
        </Button>
        <Button type="button" variant="ghost" size="sm" className="gap-2" onClick={() => setScale(1)}>
          <MoveHorizontal className="size-4" aria-hidden="true" />
          Fit to width
        </Button>
      </div>
      <div ref={setViewport} className="min-h-0 flex-1 overflow-auto bg-muted/40 p-4">
        {fitWidth > 0 && <HarnessDrawing fitWidthPx={Math.round(fitWidth * effectiveScale)} />}
      </div>
    </>
  )
}

const THUMBNAIL_WIDTH_PX = 338

export function Series7000HarnessMap() {
  const [fullOpen, setFullOpen] = useState(false)
  const { motor } = useReportData()
  const diagramTitle = `${motor?.model ?? "7000 series"} system diagram`
  return (
    <section aria-label={diagramTitle} className="space-y-3">
      <div className="flex flex-col items-center gap-4">
        <div className="space-y-1 text-center">
          <h3 className="text-base font-semibold">{diagramTitle}</h3>
          <p className="text-sm text-muted-foreground">Click the preview to open the full diagram, then select a length above any cable section to edit it. Cable specifications are saved separately from component selections.</p>
        </div>
        <Dialog open={fullOpen} onOpenChange={setFullOpen}>
          <DialogTrigger asChild>
            <button type="button" aria-label={`Open ${diagramTitle}`}
              className="group relative mx-auto shrink-0 cursor-zoom-in overflow-hidden border border-border bg-white shadow-sm outline-offset-2 focus-visible:outline-2 focus-visible:outline-green-800">
              <HarnessDrawing fitWidthPx={THUMBNAIL_WIDTH_PX} thumbnail />
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-green-900/75 p-4 text-center text-base font-bold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                <Maximize2 className="size-6" aria-hidden="true" />
                Click to check in full size
              </span>
            </button>
          </DialogTrigger>
          <DialogContent showCloseButton={false} className="top-0 left-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 p-0 sm:max-w-none">
            <div className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border px-4 pr-16">
              <DialogTitle className="text-base font-semibold">{diagramTitle}</DialogTitle>
              <DiagramPdfButton className="ml-auto h-11 gap-2 px-5 text-base font-semibold" />
              <DialogClose asChild>
                <Button type="button" size="lg" className="h-11 gap-2 bg-green-700 px-6 text-base font-bold text-white hover:bg-green-800">
                  <Check className="size-5" aria-hidden="true" />
                  Complete and close
                </Button>
              </DialogClose>
              <DialogDescription className="sr-only">Full size view of the system diagram. Select a cable length to edit it.</DialogDescription>
            </div>
            <FullSizeViewer />
          </DialogContent>
        </Dialog>
        <DiagramPdfButton className="gap-2" />
      </div>
    </section>
  )
}
