"use client"

import { useEffect, useRef, useState } from "react"
import { useAnandaStore, hasThirdPartySupplier, thirdPartyModelOf, showsChargerSection, CHARGING_PORT_ENABLED, type PackageItemKey } from "@/lib/ananda-store"
import {
  useControllers,
  useDisplays,
  useBatteries,
  usePackageMotors,
  groupMotorsByModel,
  selectableSpeedLimits,
  protocolsMatch,
  useMotorControllerCompatibility,
  compatibleControllerIdsFor,
  useSpeedSensors,
  useCadenceSensors,
  useTorqueSensors,
  sensorsForPlatform,
  useBikeComponents,
  chargersForVoltage,
  batterySupportsVoltage,
  batteryVoltageLabel,
  batteryDischargeLabel,
  batteryNormalDischargeLabel,
  batteryCapacityAhLabel,
  batteryEnergyWhLabel,
  chargerVoltageLabel,
  chargerCurrentLabel,
  productImages,
  speedSensorTypeLabel,
  BIKE_COMPONENT_CATEGORIES,
  CHARGING_PORTS,
  type ControllerRow,
  type HmiDisplayRow,
  type BatteryRow,
  type MotorRow,
  type ChargerOption,
  type ChargingPortOption,
  type SpeedSensorRow,
  type PedalSensorRow,
  type BikeComponentRow,
} from "@/lib/ananda-packages"
import { StepHeader, SectionLabel, TechSpecRow, ChooseOverlay } from "./ui-primitives"
import { StatusBadge } from "./status-badge"
import { ProductImageLightbox } from "./product-image-lightbox"
import { ProductImageCarousel } from "./product-image-carousel"
import { FullSpecDialog, type Spec } from "./full-spec-dialog"
import { cn } from "@/lib/utils"
import { useT } from "@/lib/i18n/provider"
import { CheckCircle2, ChevronDown, Image as ImageIcon, Ban, RotateCcw, Loader2, Radio, ZoomIn, Truck, Info, Upload } from "lucide-react"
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

function OptionCard({
  title,
  images = [],
  specs,
  selected,
  onSelect,
  fullSpecs,
  datasheetUrl,
}: {
  title: string
  /** Every image for the product — the first is the thumbnail, all are browsable in the pop-up. */
  images?: string[]
  specs: Spec[]
  selected: boolean
  onSelect: () => void
  /** Extra specs shown, together with the overview specs, in the "Full Specification" pop-up. */
  fullSpecs?: Spec[]
  datasheetUrl?: string | null
}) {
  const t = useT()
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxStart, setLightboxStart] = useState(0)
  const [specOpen, setSpecOpen] = useState(false)
  const allSpecs = [...specs, ...(fullSpecs ?? [])]
  const hasFullSpecs = allSpecs.some((sp) => sp.value != null)

  return (
    <>
      <div
        onClick={onSelect}
        className={cn(
          "product-card group/choose relative flex cursor-pointer flex-col overflow-hidden rounded-lg border bg-card transition-all",
          selected ? "border-primary ring-1 ring-primary" : "border-border hover:border-primary/40",
        )}
      >
        {!selected && <ChooseOverlay />}
        {selected && (
          <div className="absolute right-2 top-2 z-10 rounded-full bg-primary p-0.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-primary-foreground" aria-hidden="true" />
          </div>
        )}
        {images.length > 0 ? (
          <ProductImageCarousel
            title={title}
            images={images}
            selected={selected}
            onEnlarge={(index) => {
              setLightboxStart(index)
              setLightboxOpen(true)
            }}
          />
        ) : (
          <div className={cn("flex h-32 shrink-0 items-center justify-center", selected ? "bg-primary/10" : "bg-surface")}>
            <ImageIcon className={cn("w-8 h-8", selected ? "text-primary/40" : "text-border")} />
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col p-3">
          <p className={cn("text-sm font-semibold mb-1 wrap-anywhere", selected ? "text-primary" : "text-graphite")}>{title}</p>
          {specs.length > 0 && (
            <div className="min-w-0 overflow-hidden rounded-md border border-border">
              {specs.map((sp) => sp.value != null && (
                <TechSpecRow key={sp.label} label={t(sp.label)} value={typeof sp.value === "string" ? t(sp.value) : sp.value} stacked={typeof sp.value === "string" && sp.value.length > 18} />
              ))}
            </div>
          )}
          {hasFullSpecs && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setSpecOpen(true)
              }}
              className="mt-2 w-full rounded-md border border-primary/40 bg-primary/5 px-2 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {t("Full Specification")}
            </button>
          )}
        </div>
      </div>
      <ProductImageLightbox title={title} images={images} open={lightboxOpen} startIndex={lightboxStart} onOpenChange={setLightboxOpen} />
      <FullSpecDialog title={title} specs={allSpecs} images={images} datasheetUrl={datasheetUrl} open={specOpen} onOpenChange={setSpecOpen} />
    </>
  )
}

function EmptyOptionsNotice() {
  const t = useT()
  return (
    <div className="rounded-lg border border-dashed border-border p-6 text-center">
      <p className="mb-1 text-sm font-semibold text-muted-foreground">{t("No products available")}</p>
      <p className="text-sm text-muted-foreground">
        {t("There are no products in the database for this component yet. Mark it as not needed, use a 3rd party supplier, or check back once products are added.")}
      </p>
    </div>
  )
}

// Replaces the product grid once a part is customer-sourced: shows the
// supplier-name field (required) and a way back to Ananda products.
function ThirdPartyPanel({ itemKey, label, justEnabled }: { itemKey: PackageItemKey; label: string; justEnabled: boolean }) {
  const s = useAnandaStore()
  const t = useT()
  // The store only ever holds the confirmed values, so "complete" is exactly
  // "a supplier name and a product model have both been confirmed" — the
  // drafts below are local until then.
  const savedName = (s.thirdPartySuppliers[itemKey] ?? "").trim()
  const savedModel = thirdPartyModelOf(s, itemKey).trim()
  const [draft, setDraft] = useState(savedName)
  const [modelDraft, setModelDraft] = useState(savedModel)
  const [editing, setEditing] = useState(savedName.length === 0 || savedModel.length === 0)
  const panelRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const confirmed = savedName.length > 0 && savedModel.length > 0 && !editing
  const canConfirm = draft.trim().length > 0 && modelDraft.trim().length > 0

  // Right after the agreement dialog closes the product grid collapses into
  // this shorter panel, which shifts the page. Wait for the dialog's scroll
  // lock to release, then glide the panel to the middle of the screen.
  useEffect(() => {
    if (!justEnabled) return
    const timer = window.setTimeout(() => {
      panelRef.current?.scrollIntoView({ block: "center", behavior: "smooth" })
      inputRef.current?.focus({ preventScroll: true })
    }, 250)
    return () => window.clearTimeout(timer)
  }, [justEnabled])

  const confirm = () => {
    if (!canConfirm) return
    s.setThirdPartyDetails(itemKey, draft.trim(), modelDraft.trim())
    setDraft(draft.trim())
    setModelDraft(modelDraft.trim())
    setEditing(false)
  }

  return (
    <div ref={panelRef} className={cn("scroll-mt-24 rounded-lg border p-4 transition-colors", confirmed ? "border-primary/40 bg-primary/5" : "border-warning/50 bg-warning/10")}>
      <div className="flex items-start gap-3">
        {confirmed ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" /> : <Truck className="mt-0.5 h-5 w-5 shrink-0 text-warning" />}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-graphite">{t("3rd party supplier")} — {label}</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {t("Ananda will need full technical documents and a component sample for integration and compatibility testing. Extra cost and delivery time apply — contact sales for details.")}
          </p>
          {confirmed ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-primary/40 bg-background px-3 py-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-primary">{t("Supplier confirmed")}</p>
                <dl className="mt-1 flex flex-wrap gap-x-6 gap-y-1">
                  <div className="min-w-0">
                    <dt className="text-xs text-muted-foreground">{t("Supplier name")}</dt>
                    <dd className="text-sm font-semibold text-graphite wrap-anywhere">{savedName}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs text-muted-foreground">{t("Product model")}</dt>
                    <dd className="text-sm font-semibold text-graphite wrap-anywhere">{savedModel}</dd>
                  </div>
                </dl>
              </div>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="shrink-0 rounded-md border border-border px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:border-primary hover:text-primary"
              >
                {t("Edit")}
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                confirm()
              }}
            >
              <div className="mt-3 grid max-w-2xl gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor={`${itemKey}-supplier`} className="block text-sm font-medium text-graphite">
                    {t("Supplier name")} <span className="text-destructive">*</span>
                  </label>
                  <input
                    ref={inputRef}
                    id={`${itemKey}-supplier`}
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={t("Name of the {item} supplier", { item: label.toLowerCase() })}
                    className="mt-1 w-full min-w-0 rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  />
                </div>
                <div>
                  <label htmlFor={`${itemKey}-model`} className="block text-sm font-medium text-graphite">
                    {t("Product model")} <span className="text-destructive">*</span>
                  </label>
                  <input
                    id={`${itemKey}-model`}
                    type="text"
                    value={modelDraft}
                    onChange={(e) => setModelDraft(e.target.value)}
                    placeholder={t("Model of the {item}", { item: label.toLowerCase() })}
                    className="mt-1 w-full min-w-0 rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={!canConfirm}
                className="mt-3 flex shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:bg-border disabled:text-muted-foreground"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> {t("Confirm supplier")}
              </button>
              <p className="mt-1.5 text-sm font-medium text-destructive">
                {canConfirm ? t("Press Confirm supplier to save — this component is not complete until you do.") : t("Enter the supplier name and product model, then confirm to complete this component.")}
              </p>
            </form>
          )}
          <button
            type="button"
            onClick={() => s.disableThirdParty(itemKey)}
            className="mt-3 flex items-center gap-1.5 rounded-md border border-primary/40 bg-primary/5 px-3 py-1.5 text-sm font-semibold text-primary transition-colors hover:bg-primary/10"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> {t("Choose an Ananda product instead")}
          </button>
        </div>
      </div>
    </div>
  )
}

function ThirdPartyOptionButton({ onClick }: { onClick: () => void }) {
  const t = useT()
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-4 flex w-full items-center gap-3 rounded-lg border border-dashed border-border px-4 py-3 text-left transition-colors hover:border-warning/60 hover:bg-warning/5"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-secondary text-muted-foreground">
        <Truck className="h-4 w-4" aria-hidden="true" />
      </span>
      <span>
        <span className="block text-sm font-semibold text-graphite">{t("3rd party supplier")}</span>
        <span className="block text-sm text-muted-foreground">{t("Source this component from your own supplier instead of Ananda.")}</span>
      </span>
    </button>
  )
}

interface ConfigRowProps {
  itemKey: string
  label: string
  required: boolean
  emphasize?: boolean
  selectedSummary: React.ReactNode | null
  skippable: boolean
  skipped: boolean
  onToggleSkip: () => void
  /** Offer the "3rd Party Supplier" option (every part except the motor). */
  thirdPartyKey?: PackageItemKey
  children: React.ReactNode
  hasOptions: boolean
  optionsLoading?: boolean
  expanded: boolean
  onToggleExpanded: () => void
  /** Visual position in the step's flex column (hub systems reorder the sections). */
  order?: number
}

// The accordion's expand/collapse state is fully independent of product
// selection — selecting or changing a product never closes the section.
// Only the chevron control toggles `expanded`.
function ConfigRow({
  itemKey,
  label,
  required,
  emphasize,
  selectedSummary,
  skippable,
  skipped,
  onToggleSkip,
  thirdPartyKey,
  children,
  hasOptions,
  optionsLoading,
  expanded,
  onToggleExpanded,
  order,
}: ConfigRowProps) {
  const s = useAnandaStore()
  const t = useT()
  const [warningOpen, setWarningOpen] = useState(false)
  const [justEnabled, setJustEnabled] = useState(false)
  const isThirdParty = thirdPartyKey ? hasThirdPartySupplier(s, thirdPartyKey) : false
  const supplierName = thirdPartyKey ? (s.thirdPartySuppliers[thirdPartyKey] ?? "") : ""
  const supplierModel = thirdPartyKey ? thirdPartyModelOf(s, thirdPartyKey) : ""
  const thirdPartyDetails = [supplierName.trim(), supplierModel.trim()].filter(Boolean).join(" · ")
  const thirdPartyComplete = supplierName.trim().length > 0 && supplierModel.trim().length > 0

  const thirdPartySummary = isThirdParty ? (
    <div>
      <p className="text-sm font-semibold text-warning">{t("3rd party supplier")}</p>
      <p className={cn("text-sm wrap-anywhere", thirdPartyComplete ? "text-muted-foreground" : "font-semibold text-destructive")}>
        {thirdPartyComplete ? thirdPartyDetails : t("Supplier name and model required")}
      </p>
    </div>
  ) : null

  return (
    <section
      id={`config-${itemKey}`}
      style={order != null ? { order } : undefined}
      className={cn("mb-8 rounded-lg border bg-card p-4 sm:p-5", emphasize ? "border-primary/40" : "border-border")}
    >
      <div className="-mx-4 -mt-4 mb-4 flex flex-wrap items-center justify-between gap-2 rounded-t-[7px] bg-gradient-to-r from-primary to-primary/60 px-4 py-3 sm:-mx-5 sm:-mt-5 sm:px-5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h3 className="text-lg font-bold tracking-tight text-primary-foreground sm:text-xl">{label}</h3>
          {emphasize && <span className="rounded-full bg-primary-foreground/20 px-2 py-0.5 text-xs font-semibold text-primary-foreground">{t("Core component")}</span>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {isThirdParty && <StatusBadge variant="not-required" label={t("3rd Party Supplier")} />}
          {required && !skipped && !isThirdParty && <StatusBadge variant="required" />}
          {skipped && <StatusBadge variant="not-required" label={t("Marked Not Needed")} />}
          <button
            type="button"
            onClick={onToggleExpanded}
            aria-expanded={expanded}
            aria-controls={`config-${itemKey}-panel`}
            aria-label={`${expanded ? t("Collapse") : t("Expand")} ${label}`}
            className="flex items-center justify-center rounded-md border border-primary-foreground/50 bg-primary-foreground/10 p-1.5 text-primary-foreground transition-colors hover:bg-primary-foreground/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-foreground"
          >
            <ChevronDown className={cn("h-4 w-4 transition-transform", expanded && "rotate-180")} aria-hidden="true" />
          </button>
        </div>
      </div>

      {skipped ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-secondary/50 px-4 py-3">
          <p className="min-w-0 text-sm text-muted-foreground">{t("This component has been marked as not needed for this build.")}</p>
          <button
            onClick={onToggleSkip}
            className="flex shrink-0 items-center gap-1.5 rounded-md border border-primary/40 bg-primary/5 px-3 py-1.5 text-sm font-semibold text-primary transition-colors hover:bg-primary/10"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> {t("Restore")}
          </button>
        </div>
      ) : expanded ? (
        <div id={`config-${itemKey}-panel`}>
          {isThirdParty && thirdPartyKey ? (
            <ThirdPartyPanel itemKey={thirdPartyKey} label={label} justEnabled={justEnabled} />
          ) : (
            <>
              {!selectedSummary && (
                <div className="mb-3 text-sm font-medium text-warning">{t("No selection yet — choose an option below.")}</div>
              )}
              {optionsLoading ? (
                <div className="flex items-center gap-2 py-8 justify-center text-sm text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin" /> {t("Loading options…")}
                </div>
              ) : hasOptions ? (
                children
              ) : (
                <EmptyOptionsNotice />
              )}
              {thirdPartyKey && <ThirdPartyOptionButton onClick={() => setWarningOpen(true)} />}
              {skippable && (
                <button
                  onClick={onToggleSkip}
                  className="mt-4 flex w-full items-center gap-3 rounded-lg border border-dashed border-border px-4 py-3 text-left transition-colors hover:border-primary/40 hover:bg-secondary/60"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-secondary text-muted-foreground">
                    <Ban className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-graphite">{t("Not needed")}</span>
                    <span className="block text-sm text-muted-foreground">{t("Choose this option if this component isn't required for the build.")}</span>
                  </span>
                </button>
              )}
            </>
          )}
        </div>
      ) : (
        <div id={`config-${itemKey}-panel`} className="rounded-lg border border-primary/30 bg-primary/5 px-4 py-3">
          {thirdPartySummary ?? selectedSummary ?? <p className="text-sm text-muted-foreground">{t("No selection yet.")}</p>}
        </div>
      )}

      {thirdPartyKey && (
        <AlertDialog open={warningOpen} onOpenChange={setWarningOpen}>
          <AlertDialogContent
            className="rounded-lg border border-border"
            onCloseAutoFocus={(e) => {
              if (justEnabled) e.preventDefault()
            }}
          >
            <AlertDialogHeader>
              <div className="flex items-center gap-2 text-primary">
                <Info className="h-5 w-5" aria-hidden="true" />
                <span className="text-sm font-semibold">{t("Note")}</span>
              </div>
              <AlertDialogTitle className="text-lg font-semibold text-graphite">
                {t("3rd party {item}", { item: label })}
              </AlertDialogTitle>
              <AlertDialogDescription className="text-sm leading-relaxed text-muted-foreground">
                {t("When using 3rd party components, we need full technical documents and a component sample for integration and compatibility testing. This will introduce extra cost and delivery time. Please contact sales for details.")}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div
              aria-disabled="true"
              className="flex items-center gap-3 rounded-md border border-dashed border-border bg-secondary/40 px-4 py-3 text-muted-foreground"
            >
              <Upload className="h-5 w-5 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-graphite">{t("Technical documentation")}</p>
                <p className="text-xs">{t("File upload will be available soon. For now, please send documents to your Ananda contact.")}</p>
              </div>
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel className="text-sm font-semibold">{t("Back")}</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  setJustEnabled(true)
                  s.enableThirdParty(thirdPartyKey)
                }}
                className="bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                {t("I Agree")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </section>
  )
}

// Fixed set of accordion sections. All expanded by default on first visit;
// manual expand/collapse state persists for the current session (component
// lifetime) independent of which product is selected in each section.
const SECTION_KEYS = ["motorId", "batteryId", "displayId", "speedSensorId", "chargerId", "chargingPortId", "controllerId", "torqueSensorId", "cadenceSensorId"] as const

/** Optional hub-system sensor (torque or cadence): pick an Ananda sensor, supply your own, or mark it not needed. */
function PedalSensorRowSection({
  itemKey,
  label,
  sensors,
  loading,
  expanded,
  onToggleExpanded,
  skipped,
  onToggleSkip,
  order,
}: {
  order?: number
  itemKey: "torqueSensorId" | "cadenceSensorId"
  label: string
  sensors: PedalSensorRow[]
  loading: boolean
  expanded: boolean
  onToggleExpanded: () => void
  skipped: boolean
  onToggleSkip: () => void
}) {
  const s = useAnandaStore()
  const t = useT()
  const selected = sensors.find((sensor) => sensor.id === s[itemKey]) ?? null

  return (
    <ConfigRow
      order={order}
      itemKey={itemKey}
      label={label}
      required={false}
      skippable
      skipped={skipped}
      onToggleSkip={onToggleSkip}
      thirdPartyKey={itemKey}
      hasOptions={sensors.length > 0}
      optionsLoading={loading}
      expanded={expanded}
      onToggleExpanded={onToggleExpanded}
      selectedSummary={
        selected && (
          <div>
            <p className="text-sm font-semibold text-primary">{selected.model}</p>
            <p className="text-xs text-muted-foreground">
              {selected.mounting_position ?? "—"} · {selected.connector_type ?? "—"}
              {selected.cable_length_mm ? ` · ${(selected.cable_length_mm / 1000).toFixed(1)}m ${t("lead")}` : ""}
            </p>
          </div>
        )
      }
    >
      <div className="product-option-grid">
        {sensors.map((sensor) => (
          <OptionCard
            key={sensor.id}
            title={sensor.model}
            images={productImages(sensor.image_url, sensor.image_urls)}
            datasheetUrl={sensor.datasheet_url}
            specs={[
              { label: "Mounting", value: sensor.mounting_position },
              { label: "Connector", value: sensor.connector_type },
              { label: "Lead length", value: sensor.cable_length_mm ? `${(sensor.cable_length_mm / 1000).toFixed(1)}m` : null },
              { label: "Waterproof", value: sensor.waterproof },
              { label: "Weight", value: sensor.weight_kg ? `${sensor.weight_kg} kg` : null },
            ]}
            selected={s[itemKey] === sensor.id}
            onSelect={() => s.selectPackageItem(itemKey, sensor.id)}
          />
        ))}
      </div>
    </ConfigRow>
  )
}

/** Hub systems: which wheel the motor drives. Chosen first because it decides the motor list and torque model. */
function DrivePositionSection({ order }: { order: number }) {
  const s = useAnandaStore()
  const t = useT()
  const options = [
    { id: "front" as const, label: t("Front Drive"), description: t("Motor in the front wheel. Torque is delivered to the front wheel only; rider torque is not added.") },
    { id: "rear" as const, label: t("Rear Drive"), description: t("Motor in the rear wheel. Rider torque through the chain is added to the motor torque.") },
  ]
  return (
    <section id="config-hubDrivePosition" style={{ order }} className="mb-8 rounded-lg border border-primary/40 bg-card p-4 sm:p-5">
      <div className="-mx-4 -mt-4 mb-4 flex flex-wrap items-center gap-2 rounded-t-[7px] bg-gradient-to-r from-primary to-primary/60 px-4 py-3 sm:-mx-5 sm:-mt-5 sm:px-5">
        <h3 className="text-lg font-bold tracking-tight text-primary-foreground sm:text-xl">{t("Drive Position")}</h3>
        <span className="rounded-full bg-primary-foreground/20 px-2 py-0.5 text-xs font-semibold text-primary-foreground">{t("Required")}</span>
      </div>
      <div role="radiogroup" aria-label={t("Hub motor drive position")} className="grid gap-3 sm:grid-cols-2">
        {options.map((option) => {
          const active = s.hubDrivePosition === option.id
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => s.setHubDrivePosition(option.id)}
              className={cn(
                "rounded-lg border p-4 text-left transition-colors",
                active ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/50",
              )}
            >
              <span className="flex items-center gap-2 text-sm font-semibold text-primary">
                {active && <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                {option.label}
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">{option.description}</span>
            </button>
          )
        })}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        {t("Changing the drive position clears the selected motor, controller and torque sensor.")}
      </p>
    </section>
  )
}

/** Shown instead of the torque sensor picker when the selected hub motor already has one built in. */
function IntegratedTorqueSensorNotice({ order }: { order: number }) {
  const t = useT()
  return (
    <section id="config-torqueSensorId" style={{ order }} className="mb-8 rounded-lg border border-border bg-card p-4 sm:p-5">
      <div className="-mx-4 -mt-4 mb-4 flex flex-wrap items-center gap-2 rounded-t-[7px] bg-gradient-to-r from-primary to-primary/60 px-4 py-3 sm:-mx-5 sm:-mt-5 sm:px-5">
        <h3 className="text-lg font-bold tracking-tight text-primary-foreground sm:text-xl">{t("Torque Sensor")}</h3>
        <StatusBadge variant="not-required" label={t("Integrated")} />
      </div>
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        {t("This motor includes an integrated torque sensor, so no separate torque sensor is needed.")}
      </p>
    </section>
  )
}

export function Step3PackageConfiguration() {
  const s = useAnandaStore()
  const t = useT()
  const isHub = s.driveType === "hub"
  // Hub systems get a dedicated section order; mid-drive keeps the document order (order stays undefined).
  const sectionOrder = (n: number) => (isHub ? n : undefined)

  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => Object.fromEntries(SECTION_KEYS.map((k) => [k, true])))
  const toggleExpanded = (key: string) => setExpanded((prev) => ({ ...prev, [key]: !prev[key] }))

  const { motors: compatibleMotors, isLoading: motorsLoading } = usePackageMotors(s.driveType, s.voltagePlatform, s.hubDrivePosition, {
    ratedPowerW: s.ratedPowerW,
    speedLimitKmh: s.speedLimitKmh,
  })
  const { controllers, isLoading: controllersLoading } = useControllers()
  const { pairs: motorControllerPairs } = useMotorControllerCompatibility()
  const { displays, isLoading: displaysLoading } = useDisplays()
  const { batteries, isLoading: batteriesLoading } = useBatteries()
  const { speedSensors: allSpeedSensors, isLoading: speedSensorsLoading } = useSpeedSensors()
  const { cadenceSensors: allCadenceSensors, isLoading: cadenceSensorsLoading } = useCadenceSensors()
  const { torqueSensors: allTorqueSensors, isLoading: torqueSensorsLoading } = useTorqueSensors()
  const speedSensors = sensorsForPlatform(allSpeedSensors, s.driveType)
  const cadenceSensors = sensorsForPlatform(allCadenceSensors, s.driveType)
  const torqueSensors = sensorsForPlatform(allTorqueSensors, s.driveType)

  // Hub controllers come only from the admin-managed motor/controller compatibility table; nothing is inferred.
  const compatibleControllerIds = compatibleControllerIdsFor(motorControllerPairs, s.motorId)
  const chosenMotor = compatibleMotors.find((m) => m.id === s.motorId) ?? null
  const compatibleControllers = controllers.filter(
    (c) =>
      compatibleControllerIds.includes(c.id) &&
      (!chosenMotor || (c.voltage_v === chosenMotor.voltage_v && protocolsMatch(c.communication_protocol, chosenMotor.communication_protocol))),
  )
  const motorGroups = groupMotorsByModel(compatibleMotors)
  const speedLimitOptions = selectableSpeedLimits(chosenMotor, s.speedLimitKmh)
  useEffect(() => {
    if (!chosenMotor) return
    if (speedLimitOptions.length === 1 && s.motorSpeedLimitKmh !== speedLimitOptions[0]) s.setField("motorSpeedLimitKmh", speedLimitOptions[0])
    else if (s.motorSpeedLimitKmh != null && !speedLimitOptions.includes(s.motorSpeedLimitKmh)) s.setField("motorSpeedLimitKmh", null)
  }, [chosenMotor, speedLimitOptions, s])
  const compatibleBatteries = batteries.filter((b) => batterySupportsVoltage(b, s.voltagePlatform))
  const compatibleChargers = chargersForVoltage(s.voltagePlatform)
  const { components: bikeComponents, isLoading: bikeComponentsLoading } = useBikeComponents()

  const selectedMotor = compatibleMotors.find((m) => m.id === s.motorId) ?? null

  // Protocols the selected motor supports (e.g. "CAN" or "CAN/UART"). When the
  // motor supports exactly one, the HMI must match it and the toggle is hidden.
  const motorProtocols = (["can", "uart"] as const).filter((p) =>
    (selectedMotor?.communication_protocol ?? "").toLowerCase().includes(p),
  )
  const forcedProtocol = motorProtocols.length === 1 ? motorProtocols[0] : null
  const activeProtocol = forcedProtocol ?? s.hmiProtocolPreference

  useEffect(() => {
    if (forcedProtocol && s.hmiProtocolPreference !== forcedProtocol) s.setField("hmiProtocolPreference", forcedProtocol)
  }, [forcedProtocol, s.hmiProtocolPreference, s])

  const protocolFilteredDisplays = displays.filter((d) => {
    if (d.voltage_v != null && s.voltagePlatform != null && d.voltage_v !== s.voltagePlatform) return false
    const protocol = (d.communication_protocol ?? "").toLowerCase()
    if (!protocol) return true
    return protocol.includes(activeProtocol)
  })

  // Displays store every protocol they support (e.g. "UART/CAN"); the card
  // should only mention the protocol the user picked above.
  const selectedProtocolLabel = activeProtocol === "can" ? t("CAN Bus") : "UART"
  const protocolForSelection = (raw: string | null): string | null => {
    if (!raw) return null
    const supportsSelected = raw
      .toLowerCase()
      .split(/[\/,&+]|\band\b/)
      .some((token) => token.trim().replace(/\s*bus$/, "") === activeProtocol)
    return supportsSelected ? selectedProtocolLabel : raw
  }

  const selectedController = compatibleControllers.find((c) => c.id === s.controllerId) ?? null
  const selectedDisplay = displays.find((d) => d.id === s.displayId) ?? null
  const selectedBattery = compatibleBatteries.find((b) => b.id === s.batteryId) ?? null
  const selectedCharger = compatibleChargers.find((c) => c.id === s.chargerId) ?? null
  const selectedPort = CHARGING_PORTS.find((p) => p.id === s.chargingPortId) ?? null
  const selectedSpeedSensor = speedSensors.find((sensor) => sensor.id === s.speedSensorId) ?? null

  const toggleSkip = (key: string, idField: keyof typeof s) => {
    const currentlySkipped = s.skippedItems.includes(key)
    s.setItemSkipped(key, !currentlySkipped)
    if (!currentlySkipped) {
      s.setField(idField as never, null as never)
      s.disableThirdParty(key as PackageItemKey)
    }
  }

  const toggleBikeComponent = (category: BikeComponentRow["category"], component: BikeComponentRow) => {
    const alreadySelected = s.bikeComponentSelections[category] === component.id
    s.setField("bikeComponentSelections", { ...s.bikeComponentSelections, [category]: alreadySelected ? null : component.id })
    if (category === "chainring") {
      s.setField("selectedChainringTeeth", alreadySelected ? null : component.teeth)
      if (!alreadySelected && component.teeth != null) s.setField("frontTeeth", component.teeth)
    }
  }

  return (
    <div className="flex flex-col">
      <StepHeader
        step={3}
        title={t("Package Configuration")}
        subtitle={t("Choose the components for your system from compatible Ananda products.")}
      />

      {isHub && <DrivePositionSection order={1} />}

      <ConfigRow
        order={sectionOrder(2)}
        itemKey="motorId"
        label={t("Motor")}
        required
        emphasize
        skippable={false}
        skipped={false}
        onToggleSkip={() => {}}
        hasOptions={compatibleMotors.length > 0 || (isHub && !s.hubDrivePosition)}
        optionsLoading={motorsLoading}
        expanded={expanded.motorId}
        onToggleExpanded={() => toggleExpanded("motorId")}
        selectedSummary={
          selectedMotor && (
            <div>
              <p className="text-sm font-semibold text-primary">{selectedMotor.display_name}</p>
              <p className="text-xs text-muted-foreground">
                {selectedMotor.voltage_v}V · {selectedMotor.torque_nm ?? "—"}Nm · {selectedMotor.rated_power_w ?? "—"}W {t("rated")}
                {selectedMotor.shaft_interface ? ` · ${selectedMotor.shaft_interface} ${t("axle")}` : ""}
                {s.motorSpeedLimitKmh ? ` · ${s.motorSpeedLimitKmh} km/h` : ""}
              </p>
            </div>
          )
        }
      >
        {isHub && !s.hubDrivePosition ? (
          <p className="text-sm text-muted-foreground">{t("Choose a drive position above to see compatible hub motors.")}</p>
        ) : (
        <div className="flex flex-col gap-6">
          {motorGroups.length === 0 && (
            <p className="text-sm text-muted-foreground">{t("No motor variants match your voltage, power and speed regulation.")}</p>
          )}
          {motorGroups.map((group) => (
          <div key={group.modelId} className="flex flex-col gap-3">
          <h4 className="text-sm font-semibold text-graphite">
            {group.name}
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              {group.variants.length} {group.variants.length === 1 ? t("variant") : t("variants")}
            </span>
          </h4>
        <div className="product-option-grid product-option-grid-fixed">
          {group.variants.map((m: MotorRow) => (
            <OptionCard
              key={m.id}
              title={m.display_name}
              images={productImages(m.image_url, m.image_path, m.image_urls)}
              datasheetUrl={m.datasheet_url}
              specs={[
                { label: "Torque", value: m.torque_nm ? `${m.torque_nm}Nm` : null },
                { label: "Rated Power", value: m.rated_power_w ? `${m.rated_power_w}W` : null },
                { label: "Peak Power", value: m.peak_power_w ? `${m.peak_power_w}W` : null },
                { label: "Weight", value: m.weight_kg ? `${m.weight_kg}kg` : null },
                { label: "Axle Type", value: m.shaft_interface },
              ]}
              fullSpecs={[
                { label: "Motor Type", value: m.motor_type === "mid_drive" ? t("Mid-Drive") : t("Hub Motor") },
                { label: "Drive Position", value: m.drive_position ? (m.drive_position === "front" ? t("Front Drive") : t("Rear Drive")) : null },
                { label: "Torque Sensor", value: m.motor_type === "hub" && m.integrated_torque_sensor ? t("Integrated") : null },
                { label: "Voltage", value: `${m.voltage_v}V` },
                { label: "Speed Limit Options", value: m.speed_limits_kmh.length ? m.speed_limits_kmh.map((v) => `${v} km/h`).join(", ") : null },
                { label: "Frame Opening", value: m.frame_opening_mm ? `${m.frame_opening_mm} mm` : null },
                { label: "Speed", value: m.rpm ? `${m.rpm} rpm` : null },
                { label: "Max Efficiency", value: m.max_efficiency },
                { label: "Noise Grade", value: m.noise_grade_db ? `${m.noise_grade_db} dB` : null },
                { label: "Size", value: m.size },
                { label: "Mounting Interface", value: m.mounting_interface },
                { label: "Controller", value: m.controller_requirement === "integrated" ? t("Integrated") : t("External") },
                { label: "Pedal Sensing", value: m.pedal_sensing },
                { label: "Sensor", value: m.sensor_description },
                { label: "Communication", value: m.communication_protocol },
                { label: "Waterproof", value: m.waterproof },
                { label: "Light Drive Capacity", value: m.light_drive_capacity },
                { label: "Construction", value: m.construction },
                { label: "Colour", value: m.color },
                { label: "Description", value: m.short_description },
              ]}
              selected={s.motorId === m.id}
              onSelect={() =>
                s.selectMotor(m.id, {
                  compatibleControllerIds: compatibleControllerIdsFor(motorControllerPairs, m.id),
                  integratedTorqueSensor: m.integrated_torque_sensor === true,
                })
              }
            />
          ))}
        </div>
          </div>
          ))}
          {chosenMotor && speedLimitOptions.length > 1 && (
            <div className="border border-border bg-surface px-3 py-3">
              <p className="text-xs font-semibold text-graphite">{t("Speed limit (software version)")}</p>
              <div role="radiogroup" aria-label={t("Speed limit")} className="mt-2 flex flex-wrap gap-2">
                {speedLimitOptions.map((v) => (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={s.motorSpeedLimitKmh === v}
                    onClick={() => s.setField("motorSpeedLimitKmh", v)}
                    className={cn(
                      "border px-3 py-1.5 text-xs font-semibold transition-colors",
                      s.motorSpeedLimitKmh === v ? "border-primary bg-primary text-white" : "border-border bg-card text-muted-foreground hover:text-primary",
                    )}
                  >
                    {v} km/h
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        )}
      </ConfigRow>

      <ConfigRow
        order={sectionOrder(8)}
        itemKey="batteryId"
        label={t("Battery")}
        required
        emphasize
        skippable={false}
        skipped={false}
        onToggleSkip={() => {}}
        thirdPartyKey="batteryId"
        hasOptions={compatibleBatteries.length > 0}
        optionsLoading={batteriesLoading}
        expanded={expanded.batteryId}
        onToggleExpanded={() => toggleExpanded("batteryId")}
        selectedSummary={
          selectedBattery && (
            <div>
              <p className="text-sm font-semibold text-primary">{selectedBattery.model}</p>
              <p className="text-xs text-muted-foreground">{batteryEnergyWhLabel(selectedBattery, s.voltagePlatform) ?? "—"}</p>
            </div>
          )
        }
      >
        <div className="product-option-grid">
          {compatibleBatteries.map((b: BatteryRow) => (
            <OptionCard
              key={b.id}
              title={b.model}
              images={productImages(b.image_url, b.image_path, b.image_urls)}
              datasheetUrl={b.datasheet_url}
              specs={[
                { label: "Energy", value: batteryEnergyWhLabel(b, s.voltagePlatform) },
                { label: "Rated Capacity", value: batteryCapacityAhLabel(b, s.voltagePlatform) },
                { label: "Weight", value: b.weight_kg ? `${b.weight_kg}kg` : null },
                { label: "Voltage", value: batteryVoltageLabel(b) },
                { label: "Normal Discharge", value: batteryNormalDischargeLabel(b, s.voltagePlatform) },
                { label: "Max Discharge", value: batteryDischargeLabel(b, s.voltagePlatform) },
              ]}
              fullSpecs={[
                { label: "Energy (all platforms)", value: batteryEnergyWhLabel(b) },
                { label: "Rated Capacity (all platforms)", value: batteryCapacityAhLabel(b) },
                { label: "Normal Discharge Current (all platforms)", value: batteryNormalDischargeLabel(b) },
                { label: "Max Discharge Current (all platforms)", value: batteryDischargeLabel(b) },
                {
                  label: "Exact Dimensions",
                  value: b.length_mm && b.width_mm && b.height_mm ? `${b.length_mm} × ${b.width_mm} × ${b.height_mm} mm` : null,
                },
                { label: "Certification", value: b.safety_certificate },
                { label: "Communication", value: b.communication_protocol },
              ]}
              selected={s.batteryId === b.id}
              onSelect={() => s.selectPackageItem("batteryId", b.id)}
            />
          ))}
        </div>
      </ConfigRow>

      <ConfigRow
        order={sectionOrder(4)}
        itemKey="displayId"
        label={t("Display (HMI)")}
        required
        skippable={false}
        skipped={false}
        onToggleSkip={() => {}}
        thirdPartyKey="displayId"
        hasOptions={protocolFilteredDisplays.length > 0}
        optionsLoading={displaysLoading}
        expanded={expanded.displayId}
        onToggleExpanded={() => toggleExpanded("displayId")}
        selectedSummary={
          selectedDisplay && (
            <div>
              <p className="text-sm font-semibold text-primary">{selectedDisplay.model}</p>
              <p className="text-xs text-muted-foreground">{selectedDisplay.size ?? "—"}</p>
            </div>
          )
        }
      >
        {!forcedProtocol && (
        <div className="mb-4 flex items-center gap-3 border border-border bg-surface px-3 py-2">
          <Radio className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span className="text-xs font-semibold text-graphite">{t("Communication protocol")}</span>
          <div role="tablist" aria-label={t("HMI communication protocol")} className="ml-auto inline-grid grid-cols-2 border border-border">
            {(["can", "uart"] as const).map((protocol) => (
              <button
                key={protocol}
                type="button"
                role="tab"
                aria-selected={s.hmiProtocolPreference === protocol}
                onClick={() => s.setField("hmiProtocolPreference", protocol)}
                className={cn(
 "px-3 py-1.5 text-xs font-semibold   transition-colors",
                  s.hmiProtocolPreference === protocol ? "bg-primary text-white" : "bg-card text-muted-foreground hover:text-primary",
                )}
              >
                {protocol === "can" ? t("CAN Bus") : "UART"}
              </button>
            ))}
          </div>
        </div>
        )}
        <div className="product-option-grid">
          {protocolFilteredDisplays.map((d: HmiDisplayRow) => (
            <OptionCard
              key={d.id}
              title={d.model}
              images={productImages(d.image_url, d.image_path, d.image_urls)}
              datasheetUrl={d.datasheet_url}
              specs={[
                { label: "Size", value: d.size },
                { label: "Protocol", value: protocolForSelection(d.communication_protocol) },
                { label: "Display Technology", value: d.display_material },
                { label: "Mounting", value: d.mounting_position },
              ]}
              fullSpecs={[
                { label: "Bluetooth", value: d.bluetooth ? "Yes" : "No" },
                { label: "GPS", value: d.has_gps ? "Yes" : "No" },
                { label: "4G", value: d.has_4g ? "Yes" : "No" },
                { label: "Connection Type", value: d.connection_type },
                { label: "Voltage", value: d.voltage_v != null ? `${d.voltage_v} V` : null },
                { label: "Weight", value: d.weight_kg != null ? `${d.weight_kg} kg` : null },
                { label: "Certifications", value: d.certifications },
              ]}
              selected={s.displayId === d.id}
              onSelect={() => s.selectPackageItem("displayId", d.id)}
            />
          ))}
        </div>
      </ConfigRow>

      <ConfigRow
        order={sectionOrder(7)}
        itemKey="speedSensorId"
        label={t("Speed Sensor")}
        required
        skippable={false}
        skipped={false}
        onToggleSkip={() => {}}
        hasOptions={speedSensors.length > 0}
        optionsLoading={speedSensorsLoading}
        expanded={expanded.speedSensorId}
        onToggleExpanded={() => toggleExpanded("speedSensorId")}
        selectedSummary={
          selectedSpeedSensor && (
            <div>
              <p className="text-sm font-semibold text-primary">{selectedSpeedSensor.model}</p>
              <p className="text-xs text-muted-foreground">
                {speedSensorTypeLabel(selectedSpeedSensor.mounting_position)} · {selectedSpeedSensor.connector_type ?? "—"}
                {selectedSpeedSensor.waterproof ? ` · ${selectedSpeedSensor.waterproof}` : ""}
              </p>
            </div>
          )
        }
      >
        <div className="product-option-grid">
          {speedSensors.map((sensor: SpeedSensorRow) => (
            <OptionCard
              key={sensor.id}
              title={sensor.model}
              images={productImages(sensor.image_url, sensor.image_urls)}
              datasheetUrl={sensor.datasheet_url}
              specs={[
                { label: "Type", value: speedSensorTypeLabel(sensor.mounting_position) },
                { label: "Mounting", value: sensor.mounting_position },
                { label: "Connector", value: sensor.connector_type },
                { label: "Waterproof", value: sensor.waterproof },
              ]}
              selected={s.speedSensorId === sensor.id}
              onSelect={() => s.selectPackageItem("speedSensorId", sensor.id)}
            />
          ))}
        </div>
      </ConfigRow>

      {showsChargerSection(s) && (
      <ConfigRow
        order={sectionOrder(9)}
        itemKey="chargerId"
        label={t("Charger")}
        required
        skippable={false}
        skipped={false}
        onToggleSkip={() => {}}
        thirdPartyKey="chargerId"
        hasOptions={compatibleChargers.length > 0}
        expanded={expanded.chargerId}
        onToggleExpanded={() => toggleExpanded("chargerId")}
        selectedSummary={
          selectedCharger && (
            <div>
              <p className="text-sm font-semibold text-primary">{selectedCharger.model}</p>
              <p className="text-xs text-muted-foreground">
                {chargerVoltageLabel(selectedCharger)} · {chargerCurrentLabel(selectedCharger)}
              </p>
            </div>
          )
        }
      >
        <div className="product-option-grid">
          {compatibleChargers.map((c: ChargerOption) => (
            <OptionCard
              key={c.id}
              title={c.model}
              specs={[
                { label: "Voltage", value: chargerVoltageLabel(c) },
                { label: "Current", value: chargerCurrentLabel(c) },
              ]}
              selected={s.chargerId === c.id}
              onSelect={() => s.selectPackageItem("chargerId", c.id)}
            />
          ))}
        </div>
      </ConfigRow>
      )}

      {CHARGING_PORT_ENABLED && showsChargerSection(s) && (
      <ConfigRow
        order={sectionOrder(10)}
        itemKey="chargingPortId"
        label={t("Charging Port")}
        required
        skippable={false}
        skipped={false}
        onToggleSkip={() => {}}
        thirdPartyKey="chargingPortId"
        hasOptions={CHARGING_PORTS.length > 0}
        expanded={expanded.chargingPortId}
        onToggleExpanded={() => toggleExpanded("chargingPortId")}
        selectedSummary={selectedPort && <p className="text-sm font-semibold text-primary">{selectedPort.model}</p>}
      >
        <div className="product-option-grid">
          {CHARGING_PORTS.map((p: ChargingPortOption) => (
            <OptionCard
              key={p.id}
              title={p.model}
              specs={[{ label: "Type", value: p.description }]}
              selected={s.chargingPortId === p.id}
              onSelect={() => s.selectPackageItem("chargingPortId", p.id)}
            />
          ))}
        </div>
      </ConfigRow>
      )}

      {isHub && (
        <ConfigRow
          order={3}
          itemKey="controllerId"
          label={t("Controller")}
          required
          skippable={false}
          skipped={false}
          onToggleSkip={() => {}}
          thirdPartyKey="controllerId"
          hasOptions={compatibleControllers.length > 0 || !s.motorId}
          optionsLoading={controllersLoading}
          expanded={expanded.controllerId}
          onToggleExpanded={() => toggleExpanded("controllerId")}
          selectedSummary={
            selectedController && (
              <div>
                <p className="text-sm font-semibold text-primary">{selectedController.model}</p>
                <p className="text-xs text-muted-foreground">
                  {selectedController.voltage_v}V · {selectedController.rated_power_w ?? "—"}W rated
                </p>
              </div>
            )
          }
        >
          {!s.motorId ? (
            <p className="text-sm text-muted-foreground">{t("Select a motor first to see its compatible controllers.")}</p>
          ) : (
          <div className="product-option-grid">
            {compatibleControllers.map((c: ControllerRow) => (
              <OptionCard
                key={c.id}
                title={c.model}
                images={productImages(c.image_url, c.image_path, c.image_urls)}
                datasheetUrl={c.datasheet_url}
                specs={[
                  { label: "Rated Power", value: c.rated_power_w ? `${c.rated_power_w}W` : null },
                  { label: "Peak Current", value: c.peak_current_a ? `${c.peak_current_a}A` : null },
                  { label: "Voltage", value: `${c.voltage_v}V` },
                ]}
                selected={s.controllerId === c.id}
                onSelect={() => s.selectPackageItem("controllerId", c.id)}
              />
            ))}
          </div>
          )}
        </ConfigRow>
      )}

      {isHub && selectedMotor?.integrated_torque_sensor && <IntegratedTorqueSensorNotice order={5} />}

      {isHub && !selectedMotor?.integrated_torque_sensor && (
        <PedalSensorRowSection
          order={5}
          itemKey="torqueSensorId"
          label={t("Torque Sensor")}
          sensors={torqueSensors}
          loading={torqueSensorsLoading}
          expanded={expanded.torqueSensorId}
          onToggleExpanded={() => toggleExpanded("torqueSensorId")}
          skipped={s.skippedItems.includes("torqueSensorId")}
          onToggleSkip={() => toggleSkip("torqueSensorId", "torqueSensorId")}
        />
      )}

      {isHub && (
        <PedalSensorRowSection
          order={6}
          itemKey="cadenceSensorId"
          label={t("Cadence Sensor")}
          sensors={cadenceSensors}
          loading={cadenceSensorsLoading}
          expanded={expanded.cadenceSensorId}
          onToggleExpanded={() => toggleExpanded("cadenceSensorId")}
          skipped={s.skippedItems.includes("cadenceSensorId")}
          onToggleSkip={() => toggleSkip("cadenceSensorId", "cadenceSensorId")}
        />
      )}

      <section id="config-bikeComponents-panel" style={isHub ? { order: 11 } : undefined} className="mb-8 rounded-lg border border-border bg-card p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-2">
          <SectionLabel>{t("Bike Components")}</SectionLabel>
          <span className="text-xs font-semibold text-muted-foreground">{t("Optional")}</span>
        </div>
        {bikeComponentsLoading ? (
          <div className="flex items-center gap-2 py-8 justify-center text-sm text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin" /> {t("Loading options…")}
          </div>
        ) : (
          <div className="space-y-6">
            {BIKE_COMPONENT_CATEGORIES.map((category) => {
              const options = bikeComponents.filter((c: BikeComponentRow) => c.category === category.id)
              const selectedId = s.bikeComponentSelections[category.id] ?? null
              if (options.length === 0) return null
              return (
                <div key={category.id}>
                  <p className="mb-3 text-xs font-semibold text-graphite">{t(category.label)}</p>
                  {category.id === "chainring" && (
                    <p className="mb-3 text-xs text-muted-foreground">
                      {t("The chainring's tooth count is carried into the Drivetrain stage and must match the front chainring entered there.")}
                    </p>
                  )}
                  <div className="product-option-grid">
                    {options.map((c) => (
                      <OptionCard
                        key={c.id}
                        title={c.model}
                        images={productImages(c.image_url, c.image_urls)}
                        specs={[
                          { label: "Teeth", value: c.teeth != null ? `${c.teeth}T` : null },
                          { label: "Offset", value: c.offset_mm != null ? `${c.offset_mm} mm` : null },
                          { label: "Description", value: c.short_description },
                          { label: "Weight", value: c.weight_kg ? `${c.weight_kg}kg` : null },
                        ]}
                        selected={selectedId === c.id}
                        onSelect={() => toggleBikeComponent(category.id, c)}
                      />
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
