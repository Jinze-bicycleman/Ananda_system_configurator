"use client"

import { useMemo, useState } from "react"
import { AlertTriangle, Info } from "lucide-react"
import { Slider } from "@/components/ui/slider"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { SectionLabel } from "../ui-primitives"
import { ClimbingSlopeVisual } from "./climbing-slope-visual"
import { ClimbingSeverityScale } from "./climbing-severity-scale"
import {
  DEFAULT_BIKE_WEIGHT_KG,
  PEDAL_EFFORT_PRESETS,
  RIDER_WEIGHT_MAX_KG,
  RIDER_WEIGHT_MIN_KG,
  computeClimbingAbility,
  gradePercentToAngleDegrees,
  type HubDrivePosition,
  type MotorType,
  type PedalEffortKey,
} from "@/lib/ananda-climbing"
import { useMotorAssistModes } from "@/lib/ananda-packages"
import { useT } from "@/lib/i18n/provider"

export function ClimbingAbilityPanel({
  motorId,
  motorType,
  motorMaxTorqueNm,
  frontChainringTeeth,
  largestRearTeeth,
  wheelRadiusMetres,
  isGearHub,
  hubGearDownRatio,
  drivePosition = null,
  riderWeightKg,
  onRiderWeightChange,
  assistanceModeKey,
  onAssistanceModeChange,
  pedalEffortKey,
  onPedalEffortChange,
}: {
  drivePosition?: HubDrivePosition | null
  motorId: string | null
  motorType: MotorType | null
  motorMaxTorqueNm: number | null
  frontChainringTeeth: number | null
  largestRearTeeth: number | null
  wheelRadiusMetres: number | null
  isGearHub: boolean
  hubGearDownRatio: number | null
  riderWeightKg: number
  onRiderWeightChange: (kg: number) => void
  assistanceModeKey: string
  onAssistanceModeChange: (key: string) => void
  pedalEffortKey: PedalEffortKey
  onPedalEffortChange: (key: PedalEffortKey) => void
}) {
  const t = useT()
  const { modes, isLoading: modesLoading } = useMotorAssistModes(motorId)
  const [showRawMissing, setShowRawMissing] = useState(false)

  const activeMode = modes.find((m) => m.mode_key === assistanceModeKey) ?? modes[0] ?? null
  const pedalPreset = PEDAL_EFFORT_PRESETS.find((p) => p.key === pedalEffortKey) ?? PEDAL_EFFORT_PRESETS[1]

  const result = useMemo(() => {
    if (!motorType || !activeMode) return null
    return computeClimbingAbility({
      motorType,
      motorMaxTorqueNm,
      riderPedalTorqueNm: pedalPreset.torqueNm,
      assistanceMultiplier: activeMode.assistance_multiplier,
      frontChainringTeeth,
      largestRearTeeth,
      riderWeightKg,
      bikeWeightKg: DEFAULT_BIKE_WEIGHT_KG,
      wheelRadiusMetres,
      isGearHub,
      hubGearDownRatio,
      drivePosition,
    })
  }, [motorType, activeMode, motorMaxTorqueNm, pedalPreset, frontChainringTeeth, largestRearTeeth, riderWeightKg, wheelRadiusMetres, isGearHub, hubGearDownRatio, drivePosition])

  const systemWeightKg = riderWeightKg + DEFAULT_BIKE_WEIGHT_KG

  const gearContextLabel =
    drivePosition === "front"
      ? t("Front-drive hub motor · wheel torque is 1:1")
      : largestRearTeeth != null && frontChainringTeeth != null
      ? t("Lowest climbing gear · {rear}T / {front}T", { rear: largestRearTeeth, front: frontChainringTeeth })
      : t("Theoretical peak, low-speed climbing estimate")

  return (
    <div className="flex flex-col gap-5 border border-border bg-card p-5">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <SectionLabel>{t("Climbing ability")}</SectionLabel>
        <p className="text-xs text-muted-foreground sm:-mt-4">{gearContextLabel}</p>
      </div>

      {/* Rider weight slider */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <label htmlFor="rider-weight-slider" className="text-sm font-semibold text-graphite">
            {t("Rider weight")}
          </label>
          <span className="text-sm font-semibold tabular-nums text-primary">{riderWeightKg} kg</span>
        </div>
        <Slider
          id="rider-weight-slider"
          min={RIDER_WEIGHT_MIN_KG}
          max={RIDER_WEIGHT_MAX_KG}
          step={1}
          value={[riderWeightKg]}
          onValueChange={([v]) => onRiderWeightChange(v)}
          aria-label={t("Rider weight in kilograms")}
          aria-valuetext={t("{kg} kilograms", { kg: riderWeightKg })}
        />
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{t("Bike weight")}: {DEFAULT_BIKE_WEIGHT_KG} kg</span>
          <span className="tabular-nums">{t("Total system weight")}: {systemWeightKg} kg</span>
        </div>
      </div>

      {/* Assistance mode */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-semibold text-graphite">{t("Assistance mode")}</span>
          <Tooltip>
            <TooltipTrigger aria-label={t("What does assistance mode mean?")}>
              <Info className="h-3.5 w-3.5 text-muted-foreground" />
            </TooltipTrigger>
            <TooltipContent className="max-w-xs text-xs">
              {t("100% assistance means the motor requests torque equal to the rider's input, subject to the motor's maximum torque.")}
            </TooltipContent>
          </Tooltip>
        </div>
        {modesLoading ? (
          <div className="h-9 w-full animate-pulse bg-muted" />
        ) : (
          <div className="choice-group grid grid-cols-2 sm:grid-cols-5 mb-3" role="group" aria-label={t("Assistance mode")}>
            {modes.map((m) => (
              <div key={m.mode_key} className="relative flex min-w-0 flex-col">
              <button
                key={m.mode_key}
                type="button"
                onClick={() => onAssistanceModeChange(m.mode_key)}
                aria-pressed={activeMode?.mode_key === m.mode_key}
                className={cn(
 "flex min-w-0 flex-col items-center justify-center gap-0.5 border px-2 py-2 text-center transition-colors",
                  m.mode_key === "eco" && "bg-[rgba(69,221,102,0.64)]",
                  m.mode_key === "trail" && "bg-[rgba(0,59,244,0.95)]",
                  m.mode_key === "sport" && "bg-[rgba(244,210,3,0.97)]",
                  m.mode_key === "turbo" && "bg-[rgba(232,160,0,0.96)]",
                  m.mode_key === "boost" && "bg-[rgba(238,39,0,0.93)]",
                  activeMode?.mode_key === m.mode_key
                    ? "rounded-b-none border-primary text-primary"
                    : "border-border text-graphite hover:border-primary/40",
                )}
              >
                <span
                  className="text-sm leading-tight"
                  style={m.mode_key === "trail" ? { color: "#ebebeb" } : undefined}
                >
                  {m.mode_key === "trail" ? t("Tour") : t(m.display_label)}
                </span>
                <span
                  className="text-xs tabular-nums text-muted-foreground"
                  style={m.mode_key === "trail" ? { color: "#ecf0e8" } : undefined}
                >
                  {m.assistance_multiplier.toFixed(1)}×
                </span>
              </button>
              {activeMode?.mode_key === m.mode_key && (
                <span className="flex w-full items-center justify-center rounded-b-md border border-t-0 border-primary bg-primary px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-primary-foreground">
                  {t("Selected")}
                </span>
              )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pedal effort */}
      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold text-graphite">{t("Rider pedalling effort")}</span>
        <div className="choice-group" role="group" aria-label={t("Rider pedalling effort")}>
          {PEDAL_EFFORT_PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => onPedalEffortChange(p.key)}
              aria-pressed={pedalEffortKey === p.key}
              className={cn(
 "flex min-w-0 flex-col items-center justify-center gap-0.5 border px-2 py-2 text-center transition-colors",
                pedalEffortKey === p.key
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border text-graphite hover:border-primary/40",
              )}
            >
              <span className="text-sm leading-tight">{t(p.label)}</span>
              <span className="text-xs tabular-nums text-muted-foreground">{p.torqueNm} Nm</span>
            </button>
          ))}
        </div>
      </div>

      {/* Live output */}
      {!motorType ? (
        <EmptyClimbingState missing={[t("motor selection")]} />
      ) : result === null ? (
        <EmptyClimbingState missing={[t("assistance mode")]} />
      ) : result.status === "missing-data" ? (
        <EmptyClimbingState missing={result.missingFields} />
      ) : (
        <div className="flex flex-col gap-5">
          {/* Calculation summary: 4 equal columns on desktop, 2x2 on mobile. */}
          {result.drivePosition === "front" ? (
            <div className="grid grid-cols-2 gap-4 border-y border-border py-4 sm:grid-cols-3">
              <CalcSummaryStat label={t("Rider crank torque")} value={pedalPreset.torqueNm} unit="Nm" />
              <CalcSummaryStat
                label={t("Front wheel motor torque")}
                value={Math.round(result.motorWheelTorqueNm * 10) / 10}
                unit="Nm"
                highlight
              />
              <CalcSummaryStat label={t("System weight")} value={systemWeightKg} unit="kg" />
            </div>
          ) : result.drivePosition === "rear" ? (
            <div className="grid grid-cols-2 gap-4 border-y border-border py-4 sm:grid-cols-5">
              <CalcSummaryStat label={t("Rider crank torque")} value={pedalPreset.torqueNm} unit="Nm" />
              <CalcSummaryStat
                label={t("Hub motor torque (rear wheel, 1:1)")}
                value={Math.round(result.motorWheelTorqueNm * 10) / 10}
                unit="Nm"
              />
              <CalcSummaryStat
                label={t("Rider torque at rear wheel")}
                value={Math.round(result.riderWheelTorqueNm * 10) / 10}
                unit="Nm"
              />
              <CalcSummaryStat
                label={t("Total rear wheel torque")}
                value={Math.round(result.totalWheelTorqueNm * 10) / 10}
                unit="Nm"
                highlight
              />
              <CalcSummaryStat label={t("System weight")} value={systemWeightKg} unit="kg" />
            </div>
          ) : (
          <div className="grid grid-cols-2 gap-4 border-y border-border py-4 sm:grid-cols-4">
            <CalcSummaryStat
              label={t("Rider contribution")}
              value={pedalPreset.torqueNm}
              unit="Nm"
              formula={t("Preset by pedalling effort")}
              tip={t("The crank torque the rider is assumed to apply, taken from the selected pedalling effort preset.")}
            />
            <CalcSummaryStat
              label={t("Motor-assist torque")}
              value={Math.round(result.assistance.motorTorqueDeliveredNm * 10) / 10}
              unit="Nm"
              formula={t("Rider torque × assist multiplier")}
              tip={t("Motor torque = rider contribution × the assistance mode multiplier, limited to the motor's maximum torque.")}
            />
            <CalcSummaryStat
              label={t("Total wheel torque")}
              value={Math.round(result.totalWheelTorqueNm * 10) / 10}
              unit="Nm"
              highlight
              formula={t("(Rider + motor) × gear ratio × efficiency")}
              tip={t("Combined crank torque multiplied by the lowest climbing gear ratio and drivetrain efficiency gives the torque at the wheel.")}
            />
            <CalcSummaryStat
              label={t("System weight")}
              value={systemWeightKg}
              unit="kg"
              formula={t("Rider weight + bike weight")}
              tip={t("Rider weight from the slider plus the default bike weight; used to compute the maximum climbable grade.")}
            />
          </div>
          )}

          {result.drivePosition === "front" && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t("Front-drive hub motor: torque is applied 1:1 to the front wheel. Rider torque goes to the rear wheel and is not added, and the bicycle drivetrain ratio is not applied.")}
            </p>
          )}
          {result.drivePosition === "rear" && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t("Rear-drive hub motor: motor torque is applied 1:1 to the rear wheel. Only the rider's contribution is multiplied by the drivetrain ratio and efficiency.")}
            </p>
          )}

          {result.assistance.isCappedByMotorMax && (
            <div className="flex items-start gap-2.5 bg-warning/10 border border-warning/30 px-4 py-3">
              <AlertTriangle className="w-4 h-4 text-warning flex-shrink-0 mt-0.5" />
              <p className="text-sm text-warning-foreground">{t("Limited by motor maximum torque.")}</p>
            </div>
          )}

          {result.status === "exceeded" ? (
            <div className="flex items-start gap-2.5 bg-destructive/10 border border-destructive/30 px-4 py-3">
              <AlertTriangle className="w-4 h-4 text-destructive flex-shrink-0 mt-0.5" />
              <p className="text-sm text-destructive">
                {t("The theoretical force model limit is exceeded; real performance will be traction- and geometry-limited.")}
              </p>
            </div>
          ) : (
            <>
              {(() => {
                const gradePercent = result.gradePercent as number
                const angleDegrees = gradePercentToAngleDegrees(gradePercent)
                const riseMetres = gradePercent
                return (
                  <>
                    <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
                      <div className="min-w-0 lg:w-[65%]">
                        <ClimbingSlopeVisual gradePercent={gradePercent} angleDegrees={angleDegrees} riseMetres={riseMetres} />
                      </div>
                      <div
                        className="flex min-w-0 flex-col items-center gap-1 text-center lg:w-[35%] lg:items-start lg:text-left"
                        aria-live="polite"
                      >
                        <p className="text-4xl font-semibold tabular-nums leading-none text-primary sm:text-5xl">
                          {gradePercent.toFixed(1)}%
                        </p>
                        <p className="text-sm font-semibold tabular-nums text-graphite">
                          {angleDegrees.toFixed(1)}&deg; {t("equivalent angle")}
                        </p>
                        {result.scenario && (
                          <p className="text-sm font-medium text-muted-foreground">{t(result.scenario.label)}</p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          {t("Maximum theoretical grade")}
                        </p>
                      </div>
                    </div>

                    <ClimbingSeverityScale gradePercent={gradePercent} />
                  </>
                )
              })()}
            </>
          )}

          <p className="text-xs leading-relaxed text-muted-foreground">
            {t("Sustained real-world climbing also depends on motor power and efficiency at operating speed, thermal limits, tyre traction, bicycle geometry and balance, road surface, rolling resistance, and wind and rider technique.")}
          </p>
        </div>
      )}
    </div>
  )
}

function CalcSummaryStat({
  label,
  value,
  unit,
  highlight,
  formula,
  tip,
}: {
  label: string
  value: number
  unit: string
  highlight?: boolean
  formula?: string
  tip?: string
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-xs text-muted-foreground text-balance">{label}</span>
      <span
        className={cn(
 "text-lg font-semibold tabular-nums sm:text-xl",
          highlight ? "text-primary" : "text-graphite",
        )}
      >
        {value} <span className="text-sm font-semibold">{unit}</span>
      </span>
      {formula && (
        <span className="flex items-start gap-1 text-[11px] leading-snug text-muted-foreground">
          <span className="min-w-0 text-pretty">{formula}</span>
          {tip && (
            <Tooltip>
              <TooltipTrigger aria-label={`${label}: ${tip}`} className="mt-px flex-shrink-0">
                <Info className="h-3 w-3" />
              </TooltipTrigger>
              <TooltipContent className="max-w-xs text-xs">{tip}</TooltipContent>
            </Tooltip>
          )}
        </span>
      )}
    </div>
  )
}

function EmptyClimbingState({ missing }: { missing: string[] }) {
  const t = useT()
  return (
    <div className="flex items-start gap-2.5 bg-graphite/5 border border-graphite/20 px-4 py-3">
      <Info className="w-4 h-4 text-graphite flex-shrink-0 mt-0.5" />
      <p className="text-sm text-graphite">
        <span className="font-semibold">N/A</span> — {t("missing")} {missing.map((m) => t(m)).join(", ")}.
      </p>
    </div>
  )
}
