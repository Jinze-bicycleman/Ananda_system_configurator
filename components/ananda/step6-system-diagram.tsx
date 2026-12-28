"use client"

import { useState } from "react"
import { AlertTriangle, CheckCircle2, Network, Plug } from "lucide-react"
import { useAnandaStore, showsChargerSection, CHARGING_PORT_ENABLED } from "@/lib/ananda-store"
import { cablePresets, aAccessories } from "@/lib/ananda-data"
import { useMotors, useDisplays, useBatteries, CHARGERS, CHARGING_PORTS, connectionCableLengthOptionsFor } from "@/lib/ananda-packages"
import { StepHeader, SectionLabel } from "./ui-primitives"
import { BikeOverview } from "./bike-overview/bike-overview"
import { supportsSeries7000Harness } from "@/lib/m7200-harness"
import { A03Workspace } from "./system-diagram/a03-workspace"
import { FixedSystemDiagram } from "./system-diagram/fixed-system-diagram"
import { useCableCatalog, assignCable, CableCatalogInfo, CableLengthSelect, ExtensionCableControl } from "./cable-spec-controls"
import { cn } from "@/lib/utils"
import { useT } from "@/lib/i18n/provider"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

// ─── In-house vs. custom connector sourcing (Stage 7) ────────────────────────
// When the build includes anything Ananda doesn't manufacture in-house
// (a customer-supplied controller, or free-text "Other Accessories"), the
// standard connector harness may not fit. The user must choose whether to
// use Ananda's standard connector specification or request a custom
// solution — the latter carries an explicit cost/lead-time warning.
function ConnectorSourcingPrompt() {
  const s = useAnandaStore()
  const t = useT()
  const needsChoice = (s.driveType === "hub" && "controllerId" in s.thirdPartySuppliers) || s.customAccessories.length > 0
  const [pendingCustom, setPendingCustom] = useState(false)

  if (!needsChoice) return null

  return (
    <div className="mb-6 border border-warning/40 bg-warning/5 p-4">
      <div className="mb-3 flex items-start gap-2">
        <Plug className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-graphite">{t("Non-Ananda Components Detected")}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("This build includes a customer-supplied controller and/or custom accessories. Choose how connectors for these components should be sourced.")}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => s.setField("connectorSourcing", "standard")}
          className={cn(
 "border px-3 py-1.5 text-xs font-semibold   transition-colors",
            s.connectorSourcing === "standard" ? "border-primary bg-primary/5 text-primary" : "border-border text-graphite hover:border-primary/40",
          )}
        >
          {t("Use Standard Connector Spec")}
        </button>
        <button
          type="button"
          onClick={() => setPendingCustom(true)}
          className={cn(
 "border px-3 py-1.5 text-xs font-semibold   transition-colors",
            s.connectorSourcing === "custom" ? "border-primary bg-primary/5 text-primary" : "border-border text-graphite hover:border-primary/40",
          )}
        >
          {t("Request Custom Solution")}
        </button>
      </div>

      <AlertDialog open={pendingCustom} onOpenChange={setPendingCustom}>
        <AlertDialogContent className="border border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-semibold text-graphite">
              {t("Custom Connector Solution")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-muted-foreground">
              {t("Customization incurs additional cost and extends the turnaround time by at least 15 days. Please consult our sales team before proceeding.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="text-xs font-semibold ">{t("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                s.setField("connectorSourcing", "custom")
                s.setField("connectorCustomAcknowledged", true)
              }}
              className="bg-primary text-xs font-semibold text-white hover:bg-primary/90"
            >
              {t("Confirm & Continue")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {s.connectorSourcing === "custom" && (
        <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-warning">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          {t("Custom solution requested — additional cost and +15 day lead time apply. Sales team consultation required.")}
        </p>
      )}
    </div>
  )
}

// ─── Confirm banner that reveals the system diagram ──────────────────────────

function ViewDiagramGate({ children }: { children: React.ReactNode }) {
  const t = useT()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [revealed, setRevealed] = useState(false)

  return (
    <>
      <div
        className={cn(
 "mt-6 flex flex-col items-center gap-4 border px-4 py-8 text-center sm:px-8",
          revealed ? "border-primary/40 bg-primary/5" : "border-border bg-surface",
        )}
      >
        {revealed ? (
          <CheckCircle2 className="h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
        ) : (
          <Network className="h-6 w-6 shrink-0 text-graphite" aria-hidden="true" />
        )}
        <div className="max-w-md">
          <h3 className="text-base font-semibold text-graphite text-balance">
            {revealed ? t("Cable configuration confirmed") : t("System Diagram")}
          </h3>
          <p className="mt-2 text-sm text-muted-foreground text-pretty">
            {revealed
              ? t("The system diagram is shown below. You can return to editing the cables at any time.")
              : t("Finish defining the cables above, then confirm to see the system diagram.")}
          </p>
        </div>
        {revealed ? (
          <button
            type="button"
            onClick={() => setRevealed(false)}
            className="min-h-11 border border-border px-6 py-2 text-xs font-semibold text-graphite transition-colors hover:border-primary/40"
          >
            {t("Back to editing")}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="min-h-11 bg-primary px-6 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary/90"
          >
            {t("View System Diagram")}
          </button>
        )}
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent className="border border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-semibold text-graphite">
              {t("View System Diagram")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-muted-foreground">
              {t("Please confirm your cable configuration is finished before viewing the system diagram.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="min-w-0 flex-col-reverse gap-2 sm:flex-col-reverse sm:justify-stretch">
            <AlertDialogCancel className="m-0 h-auto w-full whitespace-normal px-4 py-2.5 text-center text-xs font-semibold ">
              {t("Back to editing")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => setRevealed(true)}
              className="h-auto w-full whitespace-normal bg-primary px-4 py-2.5 text-center text-xs font-semibold leading-snug text-white hover:bg-primary/90"
            >
              {t("I have completed the cable configuration")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {revealed && <div className="mt-6">{children}</div>}
    </>
  )
}

// ─── SVG System Diagram ──────────────────────────────────────────────────────

function Block({
  x, y, w = 100, h = 44, label, sublabel, active, accent, lime, large
}: {
  x: number; y: number; w?: number; h?: number
  label: string; sublabel?: string
  active?: boolean; accent?: boolean; lime?: boolean; large?: boolean
}) {
  const t = useT()
  const bg = lime ? "#B4D600" : accent ? "#008F36" : active ? "#f0fdf4" : "#f9fafb"
  const border = lime ? "#8fa300" : accent ? "#006828" : active ? "#008F36" : "#d1d5db"
  const textMain = lime || accent ? "white" : active ? "#008F36" : "#374151"
  const textSub = lime || accent ? "rgba(255,255,255,0.8)" : "#9ca3af"
  const enlargedLabel = Boolean(large)
  const labelFontSize = enlargedLabel ? 30 : 10
  const sublabelFontSize = enlargedLabel ? 20 : 7.5
  const textWidth = Math.max(w - 16, 24)
  const labelOffset = sublabel ? (enlargedLabel ? -16 : -labelFontSize * 0.35) : labelFontSize * 0.35
  const sublabelOffset = enlargedLabel ? 18 : sublabelFontSize * 0.42

  return (
    <g>
      {/* Shadow */}
      <rect x={x + 2} y={y + 2} width={w} height={h} rx={2} fill="rgba(0,0,0,0.06)" />
      {/* Card */}
      <rect x={x} y={y} width={w} height={h} rx={2} fill={bg} stroke={border} strokeWidth={active ? 1.5 : 1} />
      {/* Accent diagonal top-right corner */}
      {active && !accent && !lime && (
        <polygon
          points={`${x + w - 14},${y} ${x + w},${y} ${x + w},${y + 14}`}
          fill="#008F36" opacity="0.25"
        />
      )}
      {/* Labels */}
      <text x={x + w / 2} y={y + h / 2 + labelOffset}
        textAnchor="middle" fill={textMain} fontSize={labelFontSize} fontWeight="700"
        fontFamily="var(--font-sans), Inter, sans-serif" style={{ textTransform: "" }}
        textLength={enlargedLabel ? textWidth : undefined} lengthAdjust={enlargedLabel ? "spacingAndGlyphs" : undefined}>
        {t(label)}
      </text>
      {sublabel && (
        <text x={x + w / 2} y={y + h / 2 + sublabelOffset}
          textAnchor="middle" fill={textSub} fontSize={sublabelFontSize}
          fontFamily="var(--font-sans), Inter, sans-serif"
          textLength={enlargedLabel ? textWidth : undefined} lengthAdjust={enlargedLabel ? "spacingAndGlyphs" : undefined}>
          {t(sublabel)}
        </text>
      )}
    </g>
  )
}

function Arrow({
  x1, y1, x2, y2, label, color = "#9ca3af"
}: {
  x1: number; y1: number; x2: number; y2: number; label?: string; color?: string
}) {
  const t = useT()
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={1.5} strokeDasharray="4 2" markerEnd="url(#arrowhead)" />
      {label && (
        <text x={mx} y={my - 4} textAnchor="middle" fill={color} fontSize={7}
          fontFamily="var(--font-sans), Inter, sans-serif">{t(label)}</text>
      )}
    </g>
  )
}

type DiagramLabels = {
  motor: string
  motorSub: string
  display: string
  speedSensor: string
  battery: string
  showCharging: boolean
  charger: string
  chargingPort: string
  accessories: string
  controller: string
  torqueSensor: string
  cadenceSensor: string
  remote: string
}

function SystemDiagramSVG({ driveType, labels }: { driveType: "mid" | "hub"; labels: DiagramLabels }) {
  const t = useT()
  const isMid = driveType === "mid"

  return (
    <svg viewBox="0 0 640 380" className="w-full max-w-2xl" style={{ minHeight: 320 }}>
      <defs>
        <marker id="arrowhead" markerWidth="6" markerHeight="4" refX="6" refY="2" orient="auto">
          <polygon points="0 0, 6 2, 0 4" fill="#9ca3af" />
        </marker>
        <marker id="arrowhead-green" markerWidth="6" markerHeight="4" refX="6" refY="2" orient="auto">
          <polygon points="0 0, 6 2, 0 4" fill="#008F36" />
        </marker>
      </defs>

      {/* Background grid */}
      <rect width="640" height="380" fill="white" rx="4" />
      <line x1="0" y1="180" x2="640" y2="180" stroke="#f3f4f6" strokeWidth="1" />
      <line x1="320" y1="0" x2="320" y2="360" stroke="#f3f4f6" strokeWidth="1" />

      {/* ─── BATTERY (left) ─── */}
      <Block x={28} y={42} w={142} h={86} label="Battery" sublabel={labels.battery} active large />
      {labels.showCharging && (
        <>
          <Block x={30} y={140} w={100} h={40} label="Charger" sublabel={labels.charger} active={false} />
          {CHARGING_PORT_ENABLED && (
            <>
              <Block x={30} y={205} w={100} h={40} label="Charge Port" sublabel={labels.chargingPort} active={false} />
              <Arrow x1={80} y1={180} x2={80} y2={205} color="#d1d5db" />
            </>
          )}
          <Arrow x1={80} y1={140} x2={80} y2={110} color="#d1d5db" label="Charge" />
        </>
      )}

      {isMid ? (
        <>
          {/* ─── MID-DRIVE: Battery → Motor ─── */}
          <Arrow x1={170} y1={82} x2={220} y2={145} color="#008F36" label="Power" />

          {/* Central motor block */}
          <Block x={220} y={126} w={200} h={86} label={labels.motor} sublabel={labels.motorSub} accent large />
          {/* Integrated sub-labels */}
          <text x={320} y={217} textAnchor="middle" fill="#008F36" fontSize={7} fontFamily="var(--font-sans), Inter, sans-serif">
            ↳ {t("Integrated Controller · Torque Sensing · Cadence Sensing")}
          </text>

          {/* Speed sensor → Motor */}
          <Block x={195} y={270} w={150} h={78} label="Speed Sensor" sublabel={labels.speedSensor} active large />
          <Arrow x1={265} y1={285} x2={290} y2={200} color="#008F36" />

          {/* Display → Motor */}
          <Block x={430} y={12} w={185} h={104} label="Display" sublabel={labels.display} active large />
          <Arrow x1={430} y1={70} x2={405} y2={137} color="#008F36" label="HMI" />
          
          {/* Remote → Display */}
          <Block x={470} y={122} w={145} h={96} label="Remote" sublabel={labels.remote} active large />
          <Arrow x1={540} y1={122} x2={540} y2={116} color="#9ca3af" />
          
          {/* Accessories → System Harness */}
          <Block x={430} y={232} w={185} h={104} label="Accessories" sublabel={labels.accessories} active large />
          <Arrow x1={500} y1={238} x2={420} y2={208} color="#9ca3af" label="Harness" />
          
          {/* Note */}
          <rect x={20} y={332} width={600} height={36} rx={3} fill="#f0fdf4" stroke="#bbf7d0" strokeWidth={1} />
          <text x={320} y={349} textAnchor="middle" fill="#008F36" fontSize={8.5} fontFamily="var(--font-sans), Inter, sans-serif" fontWeight="600">
            {t("Mid-drive: controller, torque sensing and cadence sensing are all integrated in the motor unit.")}
          </text>
          <text x={320} y={360} textAnchor="middle" fill="#6b7280" fontSize={7.5} fontFamily="var(--font-sans), Inter, sans-serif">
            {t("External controller and external sensors are not required.")}
          </text>
        </>
      ) : (
        <>
          {/* ─── HUB MOTOR ─── */}
          {/* Battery → Controller */}
          <Arrow x1={130} y1={82} x2={220} y2={120} color="#008F36" label="Power" />

          {/* External Controller */}
          <Block x={220} y={100} w={140} h={50} label="Controller" sublabel={labels.controller} accent />

          {/* Controller → Hub Motor */}
          <Arrow x1={360} y1={125} x2={440} y2={140} color="#008F36" label="Phase" />
          <Block x={440} y={120} w={120} h={55} label="Hub Motor" sublabel={labels.motorSub} active />

          {/* Torque/Cadence Sensor → Controller */}
          <Block x={200} y={235} w={110} h={44} label="Torque Sensor" sublabel={labels.torqueSensor} active />
          <Arrow x1={255} y1={235} x2={275} y2={150} color="#008F36" />

          <Block x={330} y={235} w={100} h={44} label="Cadence Sensor" sublabel={labels.cadenceSensor} active />
          <Arrow x1={380} y1={235} x2={340} y2={150} color="#9ca3af" />

          {/* Speed Sensor → Controller */}
          <Block x={130} y={235} w={90} h={44} label="Speed Sensor" sublabel={labels.speedSensor} active />
          <Arrow x1={175} y1={235} x2={260} y2={150} color="#008F36" />

          {/* Display → Controller */}
          <Block x={460} y={30} w={110} h={44} label="Display" sublabel={labels.display} active />
          <Arrow x1={510} y1={74} x2={360} y2={125} color="#008F36" label="HMI" />

          {/* Remote → Display */}
          <Block x={540} y={110} w={80} h={40} label="Remote" sublabel={labels.remote} active />
          <Arrow x1={570} y1={110} x2={572} y2={74} color="#9ca3af" />

          {/* Accessories → Controller */}
          <Block x={460} y={230} w={120} h={44} label="Accessories" sublabel={labels.accessories} active />
          <Arrow x1={520} y1={230} x2={360} y2={150} color="#9ca3af" label="Harness" />

          {/* Note */}
          <rect x={20} y={310} width={600} height={36} rx={3} fill="#fffbeb" stroke="#fde68a" strokeWidth={1} />
          <text x={320} y={327} textAnchor="middle" fill="#b45309" fontSize={8.5} fontFamily="var(--font-sans), Inter, sans-serif" fontWeight="600">
            {t("Hub motor system requires an external controller and external pedal sensing.")}
          </text>
          <text x={320} y={338} textAnchor="middle" fill="#6b7280" fontSize={7.5} fontFamily="var(--font-sans), Inter, sans-serif">
            {t("Torque sensor and cadence sensor must be specified as separate components.")}
          </text>
        </>
      )}
    </svg>
  )
}

// ─── Cable length table ──────────────────────────────────────────────────────

function CableTable() {
  const s = useAnandaStore()
  const t = useT()
  const driveKey = s.driveType ?? "mid"
  const presets = cablePresets[driveKey] ?? cablePresets.mid
  const { cables, options, extensionOptions } = useCableCatalog()

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px] text-xs border-collapse">
        <thead>
          <tr className="bg-graphite text-white">
            {["Connection", "Connector", "Pins", "Cable Type", "Cable (catalog)", "Length", "Extension cable"].map(h => (
              <th key={h} className="px-3 py-2 font-semibold text-left text-xs">{t(h)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {presets.map((p, i) => {
            const assignedCable = assignCable(cables, i)
            const lengthOptions = assignedCable ? connectionCableLengthOptionsFor(options, assignedCable.id) : []
            return (
              <tr key={i} className={i % 2 === 0 ? "bg-card" : "bg-surface"}>
                <td className="px-3 py-2 font-semibold text-foreground">{t(p.connection)}</td>
                <td className="px-3 py-2 text-muted-foreground">{t(p.connector)}</td>
                <td className="px-3 py-2 font-semibold text-foreground">{p.pins}</td>
                <td className="px-3 py-2 text-muted-foreground">{t(p.cableType)}</td>
                <td className="px-3 py-2">
                  <CableCatalogInfo cable={assignedCable} />
                </td>
                <td className="px-3 py-2">
                  <CableLengthSelect connection={p.connection} lengthOptions={lengthOptions} />
                </td>
                <td className="px-3 py-2">
                  <ExtensionCableControl connection={p.connection} extensionOptions={extensionOptions} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// ─── Step component ──────────────────────────────────────────────────────────

/** True when Step 6 renders the full-viewport A03 workspace instead of the standard stage card. */
export function useUsesA03Workspace() {
  const s = useAnandaStore()
  const { motors } = useMotors()
  const motor = motors.find((m) => m.id === s.motorId) ?? null
  return (s.driveType ?? "mid") === "mid" && supportsSeries7000Harness(s, motor)
}

export function Step6SystemDiagram({ onBack = () => {}, onContinue = () => {}, errors = [] }: { onBack?: () => void; onContinue?: () => void; errors?: string[] }) {
  const s = useAnandaStore()
  const t = useT()
  const driveType = s.driveType ?? "mid"

  const { motors } = useMotors()
  const { displays } = useDisplays()
  const { batteries } = useBatteries()

  const motor = motors.find((m) => m.id === s.motorId) ?? null
  const display = displays.find((d) => d.id === s.displayId) ?? null
  const battery = batteries.find((b) => b.id === s.batteryId) ?? null
  const charger = CHARGERS.find((c) => c.id === s.chargerId) ?? null
  const chargingPort = CHARGING_PORTS.find((p) => p.id === s.chargingPortId) ?? null
  const selectedAccessories = aAccessories.filter((a) => s.accessoryIds.includes(a.id))

  const labels: DiagramLabels = {
    motor: motor?.model ?? "Motor Unit",
    motorSub: driveType === "mid" ? "Mid-Drive Motor Unit" : "Hub Motor Unit",
    display: display?.model ?? (s.skippedItems.includes("displayId") ? "Not Needed" : "—"),
    speedSensor: s.skippedItems.includes("speedSensorId") ? "Not Needed" : s.speedSensorId ?? "—",
    battery: battery?.model ?? (s.skippedItems.includes("batteryId") ? "Not Needed" : "System Power"),
    showCharging: showsChargerSection(s),
  charger: charger?.model ?? "—",
    chargingPort: chargingPort?.model ?? "—",
    accessories: selectedAccessories.length > 0 ? selectedAccessories.map((a) => a.name).join(" · ") : "None Selected",
    controller: s.controllerId ?? "—",
    torqueSensor: s.skippedItems.includes("torqueSensorId") ? "Not Needed" : s.torqueSensorId ?? "—",
    cadenceSensor: s.cadenceSensorId ?? "—",
    remote: "R1 / R2 / R3",
  }

  if (driveType === "mid" && supportsSeries7000Harness(s, motor)) {
    return <A03Workspace onBack={onBack} onContinue={onContinue} errors={errors} />
  }

  if (driveType === "mid") {
    return (
      <div>
        <StepHeader
          step={6}
          title={t("System Diagram Overview & Cable Length Configuration")}
          subtitle={t("Review the component placement on the bike and define the cables. Confirm your cable configuration to view the system diagram.")}
        />

        <ConnectorSourcingPrompt />

        <BikeOverview />

        <ViewDiagramGate>
          <FixedSystemDiagram />
        </ViewDiagramGate>
      </div>
    )
  }

  return (
    <div>
      <StepHeader
        step={6}
        title={t("System Diagram Overview & Cable Length Configuration")}
        subtitle={t("Define your cable lengths to match your frame layout, then confirm to view the system diagram.")}
      />

      <ConnectorSourcingPrompt />

      {/* Cable length table */}
      <div>
        <SectionLabel>{t("Cable Length Configuration")}</SectionLabel>
        <p className="text-xs text-muted-foreground mb-3">
          {t("Edit cable lengths to match your frame layout. These values carry through to the final configuration report.")}
        </p>
        <div className="border border-border overflow-hidden">
          <CableTable />
        </div>
      </div>

      <ViewDiagramGate>
        <div className="border border-border bg-card p-4 overflow-x-auto">
          <div className="flex items-center justify-between mb-4">
            <p className="text-xs font-semibold text-graphite-light">
              {t("System Architecture — Hub Motor")} · {s.voltagePlatform ?? "—"}V
            </p>
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="inline-block w-4 h-0.5 bg-primary" /> {t("Power / Signal")}</span>
              <span className="flex items-center gap-1.5"><span className="inline-block w-4 h-0.5 bg-border" style={{ borderTop: "1.5px dashed #d1d5db" }} /> {t("Secondary")}</span>
            </div>
          </div>
          <SystemDiagramSVG driveType={driveType} labels={labels} />
        </div>
      </ViewDiagramGate>
    </div>
  )
}
