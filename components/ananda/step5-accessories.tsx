"use client"

import { useState, type ReactNode } from "react"
import {
  useAnandaStore, accessoryDetailState, LIGHT_ACCESSORY_IDS, THROTTLE_ACCESSORY_IDS,
  type BluetoothAppChoice, type AccessoryDetailKey, type InstallStatus,
} from "@/lib/ananda-store"
import { aAccessories } from "@/lib/ananda-data"
import { StepHeader, SectionLabel, ChooseOverlay } from "./ui-primitives"
import { AnandaRideAppPanel } from "./ananda-ride-app-panel"
import { cn } from "@/lib/utils"
import { useT } from "@/lib/i18n/provider"
import { Wifi, Lightbulb, Gauge, MoreHorizontal, CheckCircle2, Plus, X, HelpCircle, CircleStop } from "lucide-react"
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
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"

const CATEGORIES = [
  { id: "lights", label: "Lighting", icon: Lightbulb },
  { id: "throttle", label: "Throttle", icon: Gauge },
]

// ─── IoT / Connectivity ──────────────────────────────────────────────────────
function ConnectivitySection() {
  const s = useAnandaStore()
  const t = useT()
  const [pendingThirdParty, setPendingThirdParty] = useState(false)

  const choose = (app: BluetoothAppChoice | "no_app") => {
    if (app === "no_app") {
      s.setField("bluetoothApp", null)
      return
    }
    if (app === "third_party" && !s.bluetoothThirdPartyAcknowledged) {
      setPendingThirdParty(true)
      return
    }
    s.setField("bluetoothApp", app)
  }

  const confirmThirdParty = () => {
    s.setField("bluetoothThirdPartyAcknowledged", true)
    s.setField("bluetoothApp", "third_party")
  }

  const current: "ananda_app" | "no_app" | "third_party" = s.bluetoothApp ?? "no_app"

  const OPTIONS: { id: "ananda_app" | "no_app" | "third_party"; label: string; info: ReactNode }[] = [
    {
      id: "ananda_app",
      label: t("Ananda Ride App"),
      info: (
        <div className="space-y-1.5">
          <p className="font-semibold text-foreground">{t("Key Features")}</p>
          <p>{t("Live tracking & ride history, motor diagnostics, assist adjustment, and theft-security features.")}</p>
        </div>
      ),
    },
    { id: "no_app", label: t("No App"), info: <p>{t("No companion-app connectivity — the system operates standalone.")}</p> },
    {
      id: "third_party",
      label: t("3rd-Party App"),
      info: <p>{t("Uses the Ananda communication protocol for data transferring and reading with your own third-party application.")}</p>,
    },
  ]

  return (
    <section>
      <SectionLabel>
        <span className="flex items-center gap-2">
          <Wifi className="w-3.5 h-3.5" />
          {t("IoT / Connectivity")}
        </span>
      </SectionLabel>
      <div className="flex flex-wrap gap-2 border border-border p-3">
        {OPTIONS.map((opt) => (
          <div
            key={opt.id}
            className={cn(
 "flex items-center gap-1.5 border px-2.5 py-2 transition-colors",
              current === opt.id ? "border-primary bg-primary text-white" : "border-border text-muted-foreground hover:border-primary/40",
            )}
          >
            <button type="button" onClick={() => choose(opt.id)} className="text-xs font-semibold ">
              {opt.label}
            </button>
            <HoverCard openDelay={100}>
              <HoverCardTrigger asChild>
                <button
                  type="button"
                  aria-label={t("About {name}", { name: opt.label })}
                  className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-current"
                >
                  <HelpCircle className="h-3 w-3" />
                </button>
              </HoverCardTrigger>
              <HoverCardContent className="w-80 text-xs leading-relaxed text-foreground">{opt.info}</HoverCardContent>
            </HoverCard>
          </div>
        ))}
      </div>

      {current === "ananda_app" && <AnandaRideAppPanel />}

      <AlertDialog open={pendingThirdParty} onOpenChange={setPendingThirdParty}>
        <AlertDialogContent className="border border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-semibold text-graphite">
              {t("3rd-Party App Connectivity")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-muted-foreground">
              {t("Configuring 3rd-party app connectivity may cause extra cost, please consult our sales for more information.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="text-xs font-semibold ">{t("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmThirdParty}
              className="bg-primary text-xs font-semibold text-white hover:bg-primary/90"
            >
              {t("Confirm & Continue")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}

// ─── Lighting spec fields ────────────────────────────────────────────────────
function LightSpecFields({ accessoryId }: { accessoryId: string }) {
  const s = useAnandaStore()
  const t = useT()
  const spec = s.lightSpecs[accessoryId] ?? { voltageV: null, currentA: null, powerW: null }
  const [skipped, setSkipped] = useState(false)
  return (
    <div className="mt-3 space-y-3">
      <div className="grid grid-cols-2 gap-3">
        {(
          [
            { key: "voltageV" as const, label: t("Voltage (V)") },
            { key: "powerW" as const, label: t("Power (W)") },
          ]
        ).map((f) => (
          <label key={f.key} className="text-xs font-semibold text-muted-foreground">
            {f.label} <span className="text-destructive">*</span>
            <input
              type="number"
              step="0.1"
              min="0"
              value={spec[f.key] ?? ""}
              onChange={(e) => s.setLightSpec(accessoryId, { [f.key]: e.target.value ? Number(e.target.value) : null })}
              className="mt-1 w-full border border-border bg-card px-2 py-1.5 text-sm font-normal text-foreground focus:border-primary focus:outline-none"
            />
          </label>
        ))}
      </div>
      <div className="border border-dashed border-border bg-card p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-foreground">
            {t("Brand & model")} <span className="font-normal text-muted-foreground">({t("optional — can be skipped")})</span>
          </p>
          <button
            type="button"
            onClick={() => setSkipped(!skipped)}
            className="border border-border px-2.5 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40"
          >
            {skipped ? t("Add brand & model") : t("Skip")}
          </button>
        </div>
        {!skipped && <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <label className="text-xs font-semibold text-muted-foreground">
            {t("Brand")}
            <input
              value={spec.brand ?? ""}
              onChange={(e) => s.setLightSpec(accessoryId, { brand: e.target.value })}
              className="mt-1 w-full border border-border px-2 py-1.5 text-sm font-normal text-foreground focus:border-primary focus:outline-none"
            />
          </label>
          <label className="text-xs font-semibold text-muted-foreground">
            {t("Model")}
            <input
              value={spec.model ?? ""}
              onChange={(e) => s.setLightSpec(accessoryId, { model: e.target.value })}
              className="mt-1 w-full border border-border px-2 py-1.5 text-sm font-normal text-foreground focus:border-primary focus:outline-none"
            />
          </label>
        </div>}
      </div>
    </div>
  )
}

// ─── Brand / model details with "Skip / Complete Later" ─────────────────────
function BrandModelFields({
  detailKey, brand, model, onBrand, onModel,
}: {
  detailKey: AccessoryDetailKey
  brand: string
  model: string
  onBrand: (value: string) => void
  onModel: (value: string) => void
}) {
  const s = useAnandaStore()
  const t = useT()
  const state = accessoryDetailState(s, detailKey)
  const pending = state === "pending"

  const setPending = (next: boolean) =>
    s.setField(
      "pendingAccessoryDetails",
      next
        ? [...s.pendingAccessoryDetails.filter((k) => k !== detailKey), detailKey]
        : s.pendingAccessoryDetails.filter((k) => k !== detailKey),
    )

  const edit = (apply: () => void) => {
    apply()
    if (pending) setPending(false)
  }

  return (
    <div className="mt-3 space-y-2 border border-border bg-card p-3" onClick={(e) => e.stopPropagation()}>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="text-xs font-semibold text-muted-foreground">
          {t("Brand")}
          <input
            value={brand}
            onChange={(e) => edit(() => onBrand(e.target.value))}
            className="mt-1 w-full border border-border px-2 py-1.5 text-sm font-normal text-foreground focus:border-primary focus:outline-none"
          />
        </label>
        <label className="text-xs font-semibold text-muted-foreground">
          {t("Model")}
          <input
            value={model}
            onChange={(e) => edit(() => onModel(e.target.value))}
            className="mt-1 w-full border border-border px-2 py-1.5 text-sm font-normal text-foreground focus:border-primary focus:outline-none"
          />
        </label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={cn("text-xs", pending ? "font-semibold text-warning" : state === "complete" ? "font-semibold text-primary" : "text-muted-foreground")}>
          {pending ? t("Pending: details to be completed later") : state === "complete" ? t("Details complete") : t("Brand and model are required")}
        </p>
        <button
          type="button"
          onClick={() => setPending(!pending)}
          className={cn(
            "border px-2.5 py-1 text-xs font-semibold transition-colors",
            pending ? "border-warning bg-warning/10 text-warning-foreground" : "border-border text-muted-foreground hover:border-primary/40",
          )}
        >
          {pending ? t("Undo Complete Later") : t("Skip / Complete Later")}
        </button>
      </div>
    </div>
  )
}

function EquippedStatusChoice({
  value, onChange,
}: {
  value: InstallStatus | null
  onChange: (value: InstallStatus) => void
}) {
  const t = useT()
  return (
    <div className="flex flex-wrap gap-2">
      {([
        { id: "equipped" as const, label: t("Equipped") },
        { id: "not_equipped" as const, label: t("Not Equipped") },
      ]).map((opt) => (
        <button
          key={opt.id}
          type="button"
          aria-pressed={value === opt.id}
          onClick={() => onChange(opt.id)}
          className={cn(
            "border px-3 py-1.5 text-xs font-semibold transition-colors",
            value === opt.id ? "border-primary bg-primary text-white" : "border-border text-muted-foreground hover:border-primary/40",
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}

function LightingStatusSection() {
  const s = useAnandaStore()
  const t = useT()

  const lights = aAccessories.filter((a) => a.category === "lights")

  const choose = (id: string, status: InstallStatus) => {
    const statuses = { ...s.lightStatuses, [id]: status }
    s.setField("lightStatuses", statuses)
    const others = s.accessoryIds.filter((x) => x !== id)
    s.setField("accessoryIds", status === "equipped" ? [...others, id] : others)
    const answers = LIGHT_ACCESSORY_IDS.map((x) => statuses[x])
    s.setField(
      "lightingStatus",
      answers.includes("equipped") ? "equipped" : answers.every(Boolean) ? "not_equipped" : null,
    )
  }

  return (
    <section id="accessory-lighting">
      <SectionLabel>
        <span className="flex items-center gap-2">
          <Lightbulb className="w-3.5 h-3.5" />
          {t("Lighting")}
        </span>
      </SectionLabel>
      <div className="space-y-3">
        {lights.map((light) => {
          const status = s.lightStatuses[light.id] ?? null
          return (
            <div
              key={light.id}
              className={cn("border p-3", status === "equipped" ? "border-primary/50 bg-primary/5" : "border-border")}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-graphite">{t(light.name)}</p>
                  <p className="text-xs text-muted-foreground">{t(light.description)}</p>
                </div>
                <EquippedStatusChoice value={status} onChange={(next) => choose(light.id, next)} />
              </div>
              {status === "equipped" && <LightSpecFields accessoryId={light.id} />}
            </div>
          )
        })}
      </div>
    </section>
  )
}

function ElectricBrakesSection() {
  const s = useAnandaStore()
  const t = useT()

  const choose = (status: InstallStatus) => {
    s.setField("electricBrakesStatus", status)
    if (status === "not_equipped") {
      s.setField("pendingAccessoryDetails", s.pendingAccessoryDetails.filter((k) => k !== "electricBrakes"))
    }
  }

  return (
    <section id="accessory-electric-brakes">
      <SectionLabel>
        <span className="flex items-center gap-2">
          <CircleStop className="w-3.5 h-3.5" />
          {t("Electric Brakes")}
        </span>
      </SectionLabel>
      <EquippedStatusChoice value={s.electricBrakesStatus} onChange={choose} />
      {s.electricBrakesStatus === "equipped" && (
        <BrandModelFields
          detailKey="electricBrakes"
          brand={s.electricBrakesBrand}
          model={s.electricBrakesModel}
          onBrand={(v) => s.setField("electricBrakesBrand", v)}
          onModel={(v) => s.setField("electricBrakesModel", v)}
        />
      )}
    </section>
  )
}

// ─── Throttle warning + algorithm choice ─────────────────────────────────────
function ThrottleConfig() {
  const s = useAnandaStore()
  const t = useT()
  return (
    <div className="mt-4 border border-warning/40 bg-warning/10 p-4" onClick={(e) => e.stopPropagation()}>
      <p className="text-xs text-warning-foreground mb-3">
        {t("Please provide a sample of the throttle for system integration testing. We also need to know the desired throttle algorithm.")}
      </p>
      <p className="mb-2 text-xs font-semibold text-graphite">{t("Throttle Algorithm")}</p>
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "zero_start" as const, label: t("0 km/h Start") },
            { id: "speed_gate" as const, label: t("Available Above Speed Limit") },
          ]
        ).map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => s.setField("throttleStartMode", opt.id)}
            className={cn(
 "border px-3 py-1.5 text-xs font-semibold   transition-colors",
              s.throttleStartMode === opt.id ? "border-primary bg-primary text-white" : "border-border text-muted-foreground hover:border-primary/40",
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>
      {s.throttleStartMode === "speed_gate" && (
        <div className="mt-3 flex items-center gap-2">
          <label className="text-xs font-semibold text-muted-foreground">
            {t("Minimum speed (km/h)")}
          </label>
          <input
            type="number"
            value={s.throttleSpeedGateKmh ?? ""}
            onChange={(e) => s.setField("throttleSpeedGateKmh", e.target.value ? Number(e.target.value) : null)}
            className="w-20 border border-border px-2 py-1 text-xs tabular-nums focus:outline-none focus:border-primary"
          />
        </div>
      )}
    </div>
  )
}

// ─── Other accessories — free-text entries only ──────────────────────────────
function OtherAccessoriesSection() {
  const s = useAnandaStore()
  const t = useT()
  const [draft, setDraft] = useState("")

  const add = () => {
    const name = draft.trim()
    if (!name) return
    s.addCustomAccessory(name)
    setDraft("")
  }

  return (
    <section>
      <SectionLabel>
        <span className="flex items-center gap-2">
          <MoreHorizontal className="w-3.5 h-3.5" />
          {t("Other Accessories")}
        </span>
      </SectionLabel>
      <div className="space-y-2">
        {s.customAccessories.map((acc) => (
          <div key={acc.id} className="flex items-center gap-2 border border-border px-3 py-2">
            <input
              value={acc.name}
              onChange={(e) => s.updateCustomAccessory(acc.id, e.target.value)}
              className="flex-1 border-none bg-transparent text-sm font-semibold text-foreground focus:outline-none"
            />
            <button
              type="button"
              aria-label={t("Remove {name}", { name: acc.name })}
              onClick={() => s.removeCustomAccessory(acc.id)}
              className="text-muted-foreground transition-colors hover:text-destructive"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
        <div className="flex items-center gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                add()
              }
            }}
            placeholder={t("Describe the accessory (e.g. custom horn, basket, TPMS)")}
            className="flex-1 border border-dashed border-border px-3 py-2 text-sm text-foreground focus:outline-none focus:border-primary"
          />
          <button
            type="button"
            onClick={add}
            className="flex items-center gap-1.5 border border-primary bg-primary/5 px-3 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
          >
            <Plus className="h-3.5 w-3.5" /> {t("Add")}
          </button>
        </div>
      </div>
    </section>
  )
}

export function Step5Accessories() {
  const s = useAnandaStore()
  const t = useT()

  return (
    <div>
      <StepHeader
        step={5}
        title={t("Accessories")}
        subtitle={t("Select optional accessories for the system. All items show technical specifications and weight only. Toggle to add or remove.")}
      />

      <div className="space-y-8">
        <ConnectivitySection />

        <LightingStatusSection />

        {CATEGORIES.filter((cat) => cat.id !== "lights").map((cat) => {
          const items = aAccessories.filter((a) => a.category === cat.id)
          const Icon = cat.icon
          return (
            <section key={cat.id} id={cat.id === "throttle" ? "accessory-throttle" : undefined}>
              <SectionLabel>
                <span className="flex items-center gap-2">
                  <Icon className="w-3.5 h-3.5" />
                  {t(cat.label)}
                </span>
              </SectionLabel>

              {cat.id === "throttle" && (
                <EquippedStatusChoice
                  value={s.throttleStatus}
                  onChange={(status) => {
                    s.setField("throttleStatus", status)
                    if (status === "not_equipped") {
                      s.setField("accessoryIds", s.accessoryIds.filter((id) => !THROTTLE_ACCESSORY_IDS.includes(id)))
                      s.setField("pendingAccessoryDetails", s.pendingAccessoryDetails.filter((k) => k !== "throttle"))
                    }
                  }}
                />
              )}

              {(cat.id !== "throttle" || s.throttleStatus === "equipped") && (
              <div className={cn("product-option-grid", cat.id === "throttle" && "mt-4")}>
                {items.map((acc) => {
                  const selected = s.accessoryIds.includes(acc.id)
                  return (
                    <div key={acc.id} className="flex flex-col gap-0">
                      <button
                        onClick={() => s.toggleAccessory(acc.id)}
                        className={cn(
 "product-card group/choose relative overflow-hidden text-left border transition-all p-0 w-full",
                          selected ? "border-primary bg-primary/10 shadow-md shadow-primary/10" : "border-border hover:border-primary/40",
                        )}
                      >
                        {!selected && <ChooseOverlay />}
                        <div className={cn("h-1 w-full", selected ? "bg-primary" : "bg-border")} />

                        {selected && (
                          <div className="absolute top-2 right-2">
                            <div className="bg-primary rounded-full p-0.5">
                              <CheckCircle2 className="w-3 h-3 text-white" />
                            </div>
                          </div>
                        )}

                        <div
                          className={cn(
 "relative flex items-center justify-center h-32 shrink-0 overflow-hidden",
                            selected ? "bg-primary/15" : "bg-surface",
                          )}
                        >
                          <svg className="absolute inset-0 w-full h-full" viewBox="0 0 160 64" preserveAspectRatio="none">
                            <polygon
                              points="100,0 160,0 160,64 60,64"
                              fill={selected ? "#008F36" : "#f3f4f6"}
                              opacity={selected ? "0.12" : "0.5"}
                            />
                          </svg>
                          <Icon className={cn("w-10 h-10 relative z-10", selected ? "text-primary" : "text-border")} />
                        </div>

                        <div className="min-w-0 p-3">
                          <p
                            className={cn(
 "text-sm font-semibold  leading-tight mb-1",
                              selected ? "text-primary" : "text-graphite",
                            )}
                          >
                            {t(acc.name)}
                          </p>
                          <p className="text-xs text-muted-foreground leading-snug mb-2">{t(acc.description)}</p>
                          <div className="mt-auto flex items-center justify-between gap-2">
                            <span className="text-xs text-muted-foreground">{t("Weight")}</span>
                            <span className="whitespace-nowrap text-xs font-semibold text-foreground">
                              {acc.weightKg ? `${acc.weightKg} kg` : "—"}
                            </span>
                          </div>
                        </div>
                      </button>
                      {cat.id === "throttle" && selected && <ThrottleConfig />}
                    </div>
                  )
                })}
              </div>
              )}
              {cat.id === "throttle" && s.throttleStatus === "equipped" && s.accessoryIds.some((id) => THROTTLE_ACCESSORY_IDS.includes(id)) && (
                <BrandModelFields
                  detailKey="throttle"
                  brand={s.throttleBrand}
                  model={s.throttleModel}
                  onBrand={(v) => s.setField("throttleBrand", v)}
                  onModel={(v) => s.setField("throttleModel", v)}
                />
              )}
            </section>
          )
        })}

        <ElectricBrakesSection />

        <OtherAccessoriesSection />
      </div>

      {/* Summary */}
      {(s.accessoryIds.length > 0 || s.customAccessories.length > 0) && (
        <div className="mt-6 border border-primary/30 bg-primary/5 px-5 py-4">
          <p className="text-xs font-semibold text-primary mb-2">
            {s.accessoryIds.length + s.customAccessories.length > 1 ? t("{count} accessories selected", { count: s.accessoryIds.length + s.customAccessories.length }) : t("{count} accessory selected", { count: 1 })}
          </p>
          <div className="flex flex-wrap gap-2">
            {s.accessoryIds.map((id) => {
              const acc = aAccessories.find((a) => a.id === id)
              if (!acc) return null
              return (
                <span
                  key={id}
                  className="inline-flex items-center gap-1.5 bg-card border border-primary/30 px-2.5 py-1 text-xs font-semibold text-primary"
                >
                  {t(acc.name)}
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      s.toggleAccessory(id)
                    }}
                    className="text-primary/50 hover:text-primary"
                  >
                    ×
                  </button>
                </span>
              )
            })}
            {s.customAccessories.map((acc) => (
              <span
                key={acc.id}
                className="inline-flex items-center gap-1.5 bg-card border border-primary/30 px-2.5 py-1 text-xs font-semibold text-primary"
              >
                {acc.name || t("Untitled accessory")}
                <button onClick={() => s.removeCustomAccessory(acc.id)} className="text-primary/50 hover:text-primary">
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
