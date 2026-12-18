"use client"

import { harnessLengthLabel } from "@/lib/m7200-harness"
import { useReportData, lightReportValue, PACKAGE_ITEM_LABELS, thirdPartyValue } from "@/lib/ananda-report"
import { hasThirdPartySupplier, thirdPartyModelOf, sellRegionName, showsChargerSection, CHARGING_PORT_ENABLED, type PackageItemKey } from "@/lib/ananda-store"
import { batteryDischargeLabel, batteryNormalDischargeLabel, batteryCapacityAhLabel, batteryEnergyWhLabel } from "@/lib/ananda-packages"
import { StepHeader } from "./ui-primitives"
import { DiagramPdfButton } from "./system-diagram/m7200-harness-map"
import { useState } from "react"
import { useProjectsStore } from "@/lib/ananda-projects"
import { AlertTriangle, Check, CheckCircle2, FolderOpen, Save } from "lucide-react"
import { cn } from "@/lib/utils"
import { useT } from "@/lib/i18n/provider"

type Translate = ReturnType<typeof useT>

const THIRD_PARTY_PREFIX = "3rd party supplier: "
const CONNECTIONS_SUFFIX = " connections specified"

/** Translates report values that embed user data (supplier name, connection count) around a fixed phrase. */
function translateValue(t: Translate, value: string): string {
  if (value.startsWith(THIRD_PARTY_PREFIX)) {
    return t("3rd party supplier: {name}", { name: value.slice(THIRD_PARTY_PREFIX.length) })
  }
  if (value.endsWith(CONNECTIONS_SUFFIX)) {
    return t("{count} connections specified", { count: value.slice(0, -CONNECTIONS_SUFFIX.length) })
  }
  return t(value)
}

function ReportSection({ title, children }: { title: string; children: React.ReactNode }) {
  const t = useT()
  return (
    <div className="mb-5 min-w-0 border border-border bg-card">
      <div className="h-1 shrink-0 bg-primary" />
      <div className="border-b border-border bg-surface px-5 py-3">
        <p className="text-xs font-semibold text-graphite">{t(title)}</p>
      </div>
      <div className="min-w-0 p-5">{children}</div>
    </div>
  )
}

function Row({
  label,
  value,
  highlight,
  warn,
  thirdParty,
}: {
  label: string
  value: string
  highlight?: boolean
  warn?: boolean
  thirdParty?: boolean
}) {
  const t = useT()
  return (
    <div
      className={cn(
 "spec-row py-1.5 border-b border-border/40 last:border-0",
        thirdParty && "-mx-2 border-l-4 border-l-warning bg-warning/15 px-2",
      )}
    >
      <span className="text-xs text-muted-foreground">{t(label)}</span>
      <span
        className={cn(
 "spec-value text-[12px] font-semibold tabular-nums",
          thirdParty ? "text-warning-foreground" : warn ? "text-warning" : highlight ? "text-primary" : "text-foreground",
        )}
      >
        {translateValue(t, value)}
      </span>
    </div>
  )
}

function PackageRow({ s, itemKey, fallback }: { s: Parameters<typeof hasThirdPartySupplier>[0]; itemKey: PackageItemKey; fallback: string }) {
  const thirdParty = hasThirdPartySupplier(s, itemKey)
  return (
    <Row
      label={PACKAGE_ITEM_LABELS[itemKey]}
      value={thirdParty ? thirdPartyValue(s.thirdPartySuppliers[itemKey] ?? "", thirdPartyModelOf(s, itemKey)) : fallback}
      thirdParty={thirdParty}
      warn={!thirdParty && fallback === "—"}
    />
  )
}

export function Step7Report() {
  const {
    s,
    motor,
    controller,
    display,
    battery,
    charger,
    chargingPort,
    speedSensorModel,
    accessories,
    lights,
    torqueSensorSkipped,
    speedSensorSkipped,
    batterySkipped,
    isUsMarket,
    electricBrake,
    isMid,
    cableRows,
    harnessSlots,
    harnessSections,
    thirdPartyItems,
    climbing,
    scopeOfSupplyItems,
    salesConsultationItems,
    spiderOffsetMm,
  } = useReportData()
  const t = useT()
  const saveActive = useProjectsStore((state) => state.saveActive)
  const closeActive = useProjectsStore((state) => state.closeActive)
  const referenceNumber = useProjectsStore((state) => state.projects.find((p) => p.id === state.activeProjectId)?.referenceNumber)
  const [saved, setSaved] = useState(false)
  const handleSave = () => {
    saveActive()
    setSaved(true)
    window.setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div>
      <StepHeader
        step={7}
        title={t("Final Configuration Report")}
        subtitle={t("Complete system summary. Review all selections, then download the PDF report below.")}
      />

      {referenceNumber && (
        <p className="mb-4 text-right text-xs text-muted-foreground">
          {t("Reference No.")}: <span className="font-semibold tabular-nums text-graphite">{referenceNumber}</span>
        </p>
      )}

      {/* ─── Project Context ─── */}
      <ReportSection title="Project Context">
        <Row label="Sell Market" value={sellRegionName(s) ?? "—"} />
        <Row label="Regulation" value={s.regulation ?? "—"} />
        <Row label="Speed Limit" value={s.speedLimitKmh ? `${s.speedLimitKmh} km/h` : "—"} />
        {!isUsMarket && <Row label="Rated Power" value={s.ratedPowerW ? `${s.ratedPowerW} W` : "—"} />}
        <Row label="Bike Category" value={s.bikeCategory ?? "—"} />
        <Row label="Wheel Size" value={s.wheelSize ?? "—"} />
        <Row label="Tyre Width" value={s.tyreWidth ?? "—"} />
        <Row label="Circumference" value={s.tyreCircumferenceMm ? `${s.tyreCircumferenceMm} mm` : "Default 2200 mm"} />
      </ReportSection>

      {/* ─── Drive System & Package ─── */}
      <ReportSection title="Drive System & Package">
        <Row label="Drive Type" value={s.driveType === "mid" ? "Mid-Drive" : s.driveType === "hub" ? "Hub Motor" : "—"} highlight />
        <Row label="Voltage Platform" value={s.voltagePlatform ? `${s.voltagePlatform}V` : "—"} highlight />
      </ReportSection>

      {/* ─── Motor Package ─── */}
      <ReportSection title="Motor Package">
        <Row label="Motor Model" value={motor ? motor.display_name : "—"} />
        {motor?.speed_limits_kmh.length ? <Row label="Motor Speed Limit" value={s.motorSpeedLimitKmh ? `${s.motorSpeedLimitKmh} km/h` : "—"} /> : null}
        <Row label="Rated Power" value={motor?.rated_power_w ? `${motor.rated_power_w} W` : "—"} />
        <Row label="Peak Power" value={motor?.peak_power_w ? `${motor.peak_power_w} W` : "—"} />
        <Row label="Motor Torque" value={motor?.torque_nm ? `${motor.torque_nm} Nm` : "—"} />
        {motor?.weight_kg && <Row label="Motor Weight" value={`${motor.weight_kg} kg`} />}
      </ReportSection>

      {/* ─── Package Configuration ─── */}
      <ReportSection title="Package Configuration">
        {isMid ? (
          <Row label="Controller" value="Integrated" />
        ) : (
          <PackageRow s={s} itemKey="controllerId" fallback={controller ? controller.model : "—"} />
        )}
        <PackageRow s={s} itemKey="displayId" fallback={display ? display.model : "—"} />
        {!isMid && (
          <PackageRow s={s} itemKey="torqueSensorId" fallback={torqueSensorSkipped ? "Not Needed" : s.torqueSensorId ?? "—"} />
        )}
        {!isMid && (
          <PackageRow s={s} itemKey="cadenceSensorId" fallback={s.skippedItems.includes("cadenceSensorId") ? "Not Needed" : s.cadenceSensorId ?? "—"} />
        )}
        <PackageRow s={s} itemKey="speedSensorId" fallback={speedSensorSkipped ? "Not Needed" : speedSensorModel ?? "—"} />
      </ReportSection>

      {/* ─── Drivetrain ─── */}
      <ReportSection title="Drivetrain">
        {s.selectedChainringTeeth != null && <Row label="Chainring (Bike Components)" value={`${s.selectedChainringTeeth}T`} />}
                {spiderOffsetMm != null && <Row label="Spider Offset" value={`${spiderOffsetMm} mm`} />}
                {s.frontTeeth != null && <Row label="Front Chainring" value={`${s.frontTeeth}T`} />}
        {s.rearTeeth != null && <Row label="Smallest Rear Sprocket" value={`${s.rearTeeth}T`} />}
        {s.largestRearTeeth != null && <Row label="Largest Rear Sprocket" value={`${s.largestRearTeeth}T`} />}
        {s.gvwKg != null && <Row label="Estimated GVW" value={`${s.gvwKg} kg`} />}

        <div className="mt-3 flex items-start gap-2 bg-surface border-l-2 border-primary px-4 py-3">
          <p className="text-xs text-muted-foreground">
            {isMid
              ? t("Mid-drive motor torque passes through the drivetrain. Gearing selection directly affects speed range, climbing torque and drivetrain load.")
              : t("Hub motor torque is delivered directly at the wheel. Pedal drivetrain gearing mainly affects rider cadence and pedalling comfort.")}
          </p>
        </div>
      </ReportSection>

      {/* ─── Climbing Ability ──������� */}
      <ReportSection title="Climbing Ability">
        <Row label="Rider Weight" value={`${climbing.riderWeightKg} kg`} />
        <Row label="Assistance Mode" value={climbing.assistanceModeLabel} />
        <Row label="Pedal Effort" value={climbing.pedalEffortLabel} />

        {!climbing.result ? (
          <p className="mt-2 text-xs text-muted-foreground">
            {t("Motor, drivetrain gearing and wheel circumference must be configured to estimate climbing ability.")}
          </p>
        ) : climbing.result.status === "missing-data" ? (
          <div className="mt-3 flex items-start gap-2 bg-warning/10 border border-warning/30 px-4 py-3">
            <AlertTriangle className="w-4 h-4 text-warning flex-shrink-0 mt-0.5" />
            <p className="text-sm text-warning-foreground">
              {t("Missing {fields} — climbing ability cannot be estimated.", { fields: climbing.result.missingFields.map((f) => t(f)).join(", ") })}
            </p>
          </div>
        ) : (
          <>
            <Row label="Motor-Assist Torque" value={`${Math.round(climbing.result.assistance.motorTorqueDeliveredNm * 10) / 10} Nm`} />
            <Row label="Total Wheel Torque" value={`${Math.round(climbing.result.totalWheelTorqueNm * 10) / 10} Nm`} />
            {climbing.result.status === "exceeded" ? (
              <div className="mt-3 flex items-start gap-2 bg-surface border-l-2 border-primary px-4 py-3">
                <p className="text-xs text-muted-foreground">
                  {t("The theoretical force model limit is exceeded; real performance will be traction- and geometry-limited.")}
                </p>
              </div>
            ) : (
              <>
                <Row label="Maximum Theoretical Grade" value={`${climbing.result.gradePercent?.toFixed(1)}%`} highlight />
                {climbing.result.scenario && <Row label="Comparable To" value={climbing.result.scenario.label} />}
              </>
            )}
            <div className="mt-3 flex items-start gap-2 bg-surface border-l-2 border-primary px-4 py-3">
              <p className="text-xs text-muted-foreground">
                {t("Sustained real-world climbing also depends on motor power and efficiency at operating speed, thermal limits, tyre traction, bicycle geometry and balance, road surface, rolling resistance, and wind and rider technique.")}
              </p>
            </div>
          </>
        )}
      </ReportSection>

      {harnessSlots.length > 0 && <ReportSection title={`${motor?.model ?? "7000 Series"} Harness Slots`}>
        {harnessSlots.map(slot => <Row key={slot.id} label={slot.label} value={slot.model ? `${slot.model} · ${harnessLengthLabel(slot)}` : "empty"} />)}
      </ReportSection>}

      {harnessSections.find(section => section.id === "speedSensor")?.catalogLengthMm != null && <p className="mb-3 text-xs text-muted-foreground">
        Catalog sensor lead: {harnessSections.find(section => section.id === "speedSensor")!.catalogLengthMm} mm. The configured P5 section length is listed separately below.
      </p>}

      {/* ─── Cable & Harness Specification ─── */}
      <ReportSection title="Cable & Harness Specification">
        <div className="overflow-x-auto -mx-1">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-graphite text-white">
                {["Connection", "Connector", "Pins", "Cable Type", "Length", "Extension"].map((h) => (
                  <th key={h} className="px-3 py-2 font-semibold text-left text-xs">{t(h)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cableRows.map((c, i) => (
                <tr key={c.connection} className={i % 2 === 0 ? "bg-card" : "bg-surface"}>
                  <td className="px-3 py-2 font-semibold text-foreground">{t(c.connection)}</td>
                  <td className="px-3 py-2 text-muted-foreground">{t(c.connector)}</td>
                  <td className="px-3 py-2 font-semibold text-foreground">{c.pins ?? "—"}</td>
                  <td className="px-3 py-2 text-muted-foreground">{t(c.cableType)}</td>
                  <td className="px-3 py-2 font-semibold text-primary">{c.lengthM == null ? t("Unspecified") : `${Number(c.lengthM.toFixed(3))} m`}</td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {c.extensionLengthM != null ? `+${c.extensionLengthM.toFixed(2)} m` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground mt-3">
          {t("Cable lengths reflect the values set on the System Diagram step and are included in the downloadable PDF report.")}
        </p>
      </ReportSection>

      {/* ─── Battery / Charger ─── */}
      <ReportSection title="Battery & Charging">
        <PackageRow s={s} itemKey="batteryId" fallback={batterySkipped ? "Not Needed" : battery ? battery.model : "—"} />
        {battery && batteryEnergyWhLabel(battery, s.voltagePlatform) && <Row label="Energy Capacity" value={batteryEnergyWhLabel(battery, s.voltagePlatform) ?? ""} />}
        {battery && batteryCapacityAhLabel(battery, s.voltagePlatform) && <Row label="Rated Capacity" value={batteryCapacityAhLabel(battery, s.voltagePlatform) ?? ""} />}
        {battery && batteryNormalDischargeLabel(battery, s.voltagePlatform) && <Row label="Normal Discharge Current" value={batteryNormalDischargeLabel(battery, s.voltagePlatform) ?? ""} />}
        {battery && batteryDischargeLabel(battery, s.voltagePlatform) && <Row label="Max Discharge Current" value={batteryDischargeLabel(battery, s.voltagePlatform) ?? ""} />}
        {battery?.weight_kg && <Row label="Battery Weight" value={`${battery.weight_kg} kg`} />}
  {showsChargerSection(s) && <PackageRow s={s} itemKey="chargerId" fallback={charger ? charger.model : "—"} />}
  {CHARGING_PORT_ENABLED && showsChargerSection(s) && <PackageRow s={s} itemKey="chargingPortId" fallback={chargingPort ? chargingPort.model : "—"} />}
      </ReportSection>

      {/* ─── Accessories ─── */}
      <ReportSection title="Lighting">
        {lights.map((l) => (
          <Row key={l.id} label={l.name} value={lightReportValue(l)} highlight={l.equipped} />
        ))}
      </ReportSection>

      {(accessories.some((a) => a.category !== "lights") || electricBrake) && (
        <ReportSection title="Accessories">
          {accessories.filter((a) => a.category !== "lights").map((a) => (
            <Row key={a.id} label={t(a.category.toUpperCase())} value={a.name} />
          ))}
          {electricBrake && (
            <>
              <Row label="Electric Brake Brand" value={electricBrake.pending ? "Pending — to be completed later" : electricBrake.brand || "—"} />
              <Row label="Electric Brake Model" value={electricBrake.pending ? "Pending — to be completed later" : electricBrake.model || "—"} />
            </>
          )}
        </ReportSection>
      )}

      {/* ─── Scope of Supply ─── */}
      <ReportSection title="Scope of Supply">
        {scopeOfSupplyItems.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t("No components have been selected yet.")}</p>
        ) : (
          scopeOfSupplyItems.map((item, i) => <Row key={`${item.label}-${i}`} label={item.label} value={item.value} thirdParty={item.thirdParty} />)
        )}
      </ReportSection>

      {/* ─── Requires Sample / Additional Cost / Sales Consultation ─── */}
      <ReportSection title="Requires Sample, Additional Cost, or Sales Consultation">
        {salesConsultationItems.length === 0 ? (
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-primary" />
            <p className="text-sm text-foreground">
              {t("No items in this configuration currently require a sample, additional cost, or sales-team consultation.")}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {salesConsultationItems.map((msg, i) => (
              // The first entries mirror thirdPartyItems and embed supplier names, so they use a parameterised template.

              <div key={i} className="flex items-start gap-2 border border-warning/30 bg-warning/10 px-3 py-2">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
                <p className="text-xs text-warning-foreground/90">
                  {i < thirdPartyItems.length
                    ? t("{label}: 3rd party supplier{supplier} — full technical documents and a component sample are required for integration and compatibility testing. Extra cost and delivery time apply; contact sales for details.", {
                        label: t(thirdPartyItems[i].label),
                        supplier: thirdPartyItems[i].summary ? ` (${thirdPartyItems[i].summary})` : "",
                      })
                    : t(msg)}
                </p>
              </div>
            ))}
          </div>
        )}
      </ReportSection>

      {/* ─── System Compatibility ─── */}
      <ReportSection title="System Compatibility Check">
        {[
          { ok: !!s.motorId, label: "Motor package selected" },
          { ok: !(s.driveType === "hub" && !s.controllerId && !hasThirdPartySupplier(s, "controllerId")), label: "Controller configured" },
          { ok: !!s.speedSensorId || speedSensorSkipped || hasThirdPartySupplier(s, "speedSensorId"), label: "Speed sensor configured" },
          { ok: !!s.batteryId || batterySkipped || hasThirdPartySupplier(s, "batteryId"), label: "Battery configured" },
          { ok: Boolean(s.frontTeeth && s.rearTeeth && s.largestRearTeeth), label: "Drivetrain configured" },
        ].map(({ ok, label }) => (
          <div key={label} className="flex items-center gap-2 py-1.5 border-b border-border/40 last:border-0">
            {ok ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-primary flex-shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 text-warning flex-shrink-0" />
            )}
            <span className={cn("text-xs", ok ? "text-foreground" : "text-warning")}>{t(label)}</span>
          </div>
        ))}
      </ReportSection>

      {/* ─── 3rd Party Supplier Components ─── */}
      {thirdPartyItems.length > 0 && (
        <div className="mb-5 border border-warning bg-warning/10 px-5 py-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-graphite">
                {t("3rd Party Supplier Components")}
              </p>
              <ul className="mt-2 space-y-1">
                {thirdPartyItems.map((item) => (
                  <li key={item.key} className="text-sm text-graphite">
                    <span className="font-semibold ">{t(item.label)}:</span>{" "}
                    {item.summary || <span className="italic text-muted-foreground">{t("supplier name not provided")}</span>}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {t("Full technical documents and component samples are required for integration and compatibility testing. This introduces extra cost and delivery time; contact sales for details.")}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ─── Assumptions ─── */}
      <ReportSection title="Assumptions">
        <p className="text-xs leading-relaxed text-muted-foreground mb-2">
          {t("Configuration is compatible with the selected regulation based on rated power and speed limit inputs.")}
        </p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t("Complete bicycle certification requires final vehicle testing and validation; this report is a planning estimate only.")}
        </p>
      </ReportSection>

      {/* Footer actions */}
      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        <DiagramPdfButton className="h-auto gap-2 rounded-none border-primary px-4 py-2 text-xs font-semibold text-primary hover:bg-primary hover:text-primary-foreground [&_svg]:size-3.5" />
        <button
          type="button"
          onClick={closeActive}
          className="flex items-center gap-2 border border-border px-4 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary hover:text-primary"
        >
          <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
          {t("Back to My Projects")}
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="flex items-center gap-2 border border-primary px-4 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
        >
          {saved ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Save className="h-3.5 w-3.5" aria-hidden="true" />}
          {saved ? t("Saved") : t("Save Configuration")}
        </button>
      </div>
    </div>
  )
}
