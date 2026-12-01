"use client"

import { useEffect, useMemo, useState } from "react"
import { useAnandaStore } from "@/lib/ananda-store"
import { useMotors } from "@/lib/ananda-packages"
import { cn } from "@/lib/utils"
import { StepHeader } from "./ui-primitives"
import { DrivetrainSummary } from "./drivetrain/drivetrain-summary"
import { SpeedCadenceGraph } from "./drivetrain/speed-cadence-graph"
import { ClimbingAbilityPanel } from "./drivetrain/climbing-ability-panel"
import { InlineError } from "./drivetrain/drivetrain-states"
import { validateToothCounts, resolveWheelRadiusMetres, type MotorType, type PedalEffortKey } from "@/lib/ananda-climbing"
import { DEFAULT_SMALLEST_REAR_TEETH, DEFAULT_LARGEST_REAR_TEETH } from "@/lib/ananda-store"
import { Pencil } from "lucide-react"
import { useT } from "@/lib/i18n/provider"

export function Step4Drivetrain({ onEditStep }: { onEditStep?: (stepNumber: number) => void }) {
  const s = useAnandaStore()
  const t = useT()
  const { motors } = useMotors()
  const motor = motors.find((m) => m.id === s.motorId) ?? null

  const [gvwInput, setGvwInput] = useState(s.gvwKg != null ? String(s.gvwKg) : "")

  const isMid = s.driveType === "mid"
  const motorType: MotorType = motor?.motor_type === "hub" ? "hub" : motor?.motor_type === "mid_drive" ? "mid_drive" : isMid ? "mid_drive" : "hub"

  // Local text state for the three tooth-count inputs so the field can be
  // temporarily empty while typing without immediately writing `null` /
  // NaN into the store, while still validating live.
  const [frontInput, setFrontInput] = useState(s.frontTeeth != null ? String(s.frontTeeth) : "")
  const [smallestInput, setSmallestInput] = useState(s.rearTeeth != null ? String(s.rearTeeth) : "")
  const [largestInput, setLargestInput] = useState(s.largestRearTeeth != null ? String(s.largestRearTeeth) : "")

  // Gear-hub-only inputs — the up/down internal-gear ratios taken straight
  // from the hub's datasheet.
  const [hubUpInput, setHubUpInput] = useState(s.hubGearUpRatio != null ? String(s.hubGearUpRatio) : "")
  const [hubDownInput, setHubDownInput] = useState(s.hubGearDownRatio != null ? String(s.hubGearDownRatio) : "")

  // A rear-drive hub motor occupies the rear hub, so an internal gear hub is never available with it.
  const gearHubBlocked = s.driveType === "hub" && s.hubDrivePosition === "rear"
  const isGearHub = s.drivetrainSystemKind === "gear_hub" && !gearHubBlocked
  const hubDrivePosition = s.driveType === "hub" ? s.hubDrivePosition : null

  useEffect(() => {
    if (gearHubBlocked && s.drivetrainSystemKind === "gear_hub") {
      s.setField("drivetrainSystemKind", "derailleur")
      s.setField("hubGearUpRatio", null)
      s.setField("hubGearDownRatio", null)
      setHubUpInput("")
      setHubDownInput("")
      setSmallestInput(String(DEFAULT_SMALLEST_REAR_TEETH))
      setLargestInput(String(DEFAULT_LARGEST_REAR_TEETH))
      s.setField("rearTeeth", DEFAULT_SMALLEST_REAR_TEETH)
      s.setField("largestRearTeeth", DEFAULT_LARGEST_REAR_TEETH)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gearHubBlocked, s.drivetrainSystemKind])

  const parseTeeth = (raw: string): number | null => {
    if (raw.trim() === "") return null
    const n = Number.parseInt(raw, 10)
    return Number.isFinite(n) ? n : null
  }
  const parseRatio = (raw: string): number | null => {
    if (raw.trim() === "") return null
    const n = Number.parseFloat(raw)
    return Number.isFinite(n) && n > 0 ? n : null
  }

  // A gear hub has one physical rear sprocket, so the derailleur smallest/largest
  // sprocket rules do not apply; only the chainring, sprocket and hub ratios are checked.
  const validation = useMemo(() => {
    if (isGearHub) {
      const messages: string[] = []
      const positiveInt = (n: number | null) => n != null && Number.isInteger(n) && n > 0
      if (!positiveInt(parseTeeth(frontInput))) messages.push("Chainring teeth must be a positive whole number.")
      if (!positiveInt(parseTeeth(largestInput))) messages.push("Rear sprocket teeth must be a positive whole number.")
      return { isValid: messages.length === 0, messages }
    }
    return validateToothCounts(parseTeeth(frontInput), parseTeeth(smallestInput), parseTeeth(largestInput))
  }, [isGearHub, frontInput, smallestInput, largestInput])

  const commitFront = (raw: string) => {
    setFrontInput(raw)
    s.setField("frontTeeth", parseTeeth(raw))
  }
  const commitSmallest = (raw: string) => {
    setSmallestInput(raw)
    s.setField("rearTeeth", parseTeeth(raw))
  }
  const commitLargest = (raw: string) => {
    setLargestInput(raw)
    s.setField("largestRearTeeth", parseTeeth(raw))
  }
  const commitHubUp = (raw: string) => {
    setHubUpInput(raw)
    s.setField("hubGearUpRatio", parseRatio(raw))
  }
  const commitHubDown = (raw: string) => {
    setHubDownInput(raw)
    s.setField("hubGearDownRatio", parseRatio(raw))
  }
  // A gear hub has a single physical rear sprocket, so the smallest and
  // largest rear teeth are both that value; the hub's internal ratios carry
  // the gear range.
  const commitHubRearSprocket = (raw: string) => {
    const teeth = parseTeeth(raw)
    setSmallestInput(raw)
    setLargestInput(raw)
    s.setField("rearTeeth", teeth)
    s.setField("largestRearTeeth", teeth)
  }

  const selectSystemKind = (kind: "derailleur" | "gear_hub") => {
    s.setField("drivetrainSystemKind", kind)
    // Switching kinds invalidates the previously computed rear-teeth values.
    if (kind === "derailleur") {
      setSmallestInput(String(DEFAULT_SMALLEST_REAR_TEETH))
      setLargestInput(String(DEFAULT_LARGEST_REAR_TEETH))
      s.setField("rearTeeth", DEFAULT_SMALLEST_REAR_TEETH)
      s.setField("largestRearTeeth", DEFAULT_LARGEST_REAR_TEETH)
    } else {
      setSmallestInput("")
      setLargestInput("")
      s.setField("rearTeeth", null)
      s.setField("largestRearTeeth", null)
    }
  }

  // The speed graph works in "equivalent rear teeth": a gear hub's internal
  // ratio r scales the gear ratio by r, which equals dividing the rear teeth by r.
  const hubRearTeeth = parseTeeth(largestInput)
  const graphSmallestRearTeeth =
    isGearHub ? (hubRearTeeth != null && s.hubGearUpRatio ? hubRearTeeth / s.hubGearUpRatio : null) : parseTeeth(smallestInput)
  const graphLargestRearTeeth =
    isGearHub ? (hubRearTeeth != null && s.hubGearDownRatio ? hubRearTeeth / s.hubGearDownRatio : null) : parseTeeth(largestInput)

  const chainringTeeth = s.selectedChainringTeeth
  const frontTeethEntered = parseTeeth(frontInput)
  const chainringMismatched = chainringTeeth != null && frontTeethEntered != null && frontTeethEntered !== chainringTeeth

  const wheelRadiusMetres = useMemo(() => {
    const wheelSizeInch = s.wheelSize ? Number.parseFloat(s.wheelSize) || null : null
    return resolveWheelRadiusMetres(s.tyreCircumferenceMm, wheelSizeInch)
  }, [s.tyreCircumferenceMm, s.wheelSize])

  const handleGvwBlur = () => {
    const parsed = gvwInput ? Number.parseFloat(gvwInput) : null
    s.setField("gvwKg", Number.isFinite(parsed as number) ? parsed : null)
  }

  const gvwSkipped = s.skippedItems.includes("gvwKg")
  const toggleGvwSkip = () => {
    if (gvwSkipped) {
      s.setItemSkipped("gvwKg", false)
    } else {
      s.setItemSkipped("gvwKg", true)
      setGvwInput("")
      s.setField("gvwKg", null)
    }
  }

  return (
    <div>
      <StepHeader
        step={4}
        title={t("Drivetrain & Climbing")}
        subtitle={t("Enter the gearing on your bike and see the resulting speed range, cadence and climbing ability with the selected motor.")}
      />

      <DrivetrainSummary onEditStep={(step) => onEditStep?.(step)} />

      <div className="mb-6 max-w-xs">
        <label className="block text-xs font-semibold text-graphite mb-2">
          {t("Estimated System Weight (rider + bike + cargo)")}
        </label>
        <div className="flex items-center gap-2">
          <input
            type="number"
            value={gvwInput}
            onChange={(e) => setGvwInput(e.target.value)}
            onBlur={handleGvwBlur}
            disabled={gvwSkipped}
            placeholder={gvwSkipped ? t("Skipped") : t("e.g. 120")}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm tabular-nums focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground"
          />
          <span className="text-sm font-medium text-muted-foreground">kg</span>
          <button
            type="button"
            onClick={toggleGvwSkip}
            className={cn(
              "shrink-0 whitespace-nowrap rounded-md border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
              gvwSkipped ? "border-primary bg-primary/5 text-primary" : "border-border text-muted-foreground hover:border-primary hover:text-primary",
            )}
          >
            {gvwSkipped ? t("Restore") : t("Skip")}
          </button>
        </div>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {gvwSkipped
            ? t("Skipped — estimated system weight will not be validated.")
            : t("Used alongside rider weight to estimate total system weight for the climbing calculation.")}
        </p>
      </div>

      <div id="field-drivetrainTeeth" className="mb-8 rounded-lg border border-border bg-card p-5">
        <p className="mb-4 text-base font-semibold text-graphite">{t("Drivetrain gearing")}</p>

        <div className="mb-5 flex flex-wrap gap-2">
          {(
            [
              { id: "derailleur" as const, label: t("Derailleur System") },
              { id: "gear_hub" as const, label: t("Gear Hub System") },
            ]
          ).filter((opt) => !(gearHubBlocked && opt.id === "gear_hub")).map((opt) => {
            const selected = (isGearHub ? "gear_hub" : "derailleur") === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={selected}
                onClick={() => selectSystemKind(opt.id)}
                className={cn(
                  "rounded-md border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                  selected ? "border-primary bg-primary/15 font-semibold text-primary shadow-sm ring-1 ring-primary" : "border-border bg-card text-graphite hover:border-primary/40 hover:bg-secondary/60",
                )}
              >
                {opt.label}
              </button>
            )
          })}
        </div>

        {gearHubBlocked && (
          <p className="mb-4 text-sm text-muted-foreground">
            {t("A rear-drive hub motor occupies the rear hub, so an internal gear hub is not available. Use a derailleur system.")}
          </p>
        )}

        {isGearHub ? (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-y-0 lg:grid-cols-4">
              <ToothCountField
                id="front-chainring-teeth"
                label={t("Chainring teeth")}
                value={frontInput}
                onChange={commitFront}
                invalid={chainringMismatched}
                hint={chainringTeeth != null ? t("Must match the {teeth}T chainring from Bike Components", { teeth: chainringTeeth }) : undefined}
              />
              <ToothCountField
                id="hub-rear-sprocket-teeth"
                label={t("Rear sprocket teeth")}
                value={largestInput}
                onChange={commitHubRearSprocket}
              />
              <RatioField id="hub-up-ratio" label={t("Hub gear up ratio")} value={hubUpInput} onChange={commitHubUp} />
              <RatioField id="hub-down-ratio" label={t("Hub gear down ratio")} value={hubDownInput} onChange={commitHubDown} />
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              {t("Enter the rear sprocket teeth, plus the up (highest) and down (lowest) internal gear ratios from your gear hub's datasheet — e.g. a Shimano Alfine 8 is 1.615 (up) / 0.527 (down).")}
            </p>
          </>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-y-0">
            <ToothCountField
              id="front-chainring-teeth"
              label={t("Front chainring teeth")}
              value={frontInput}
              onChange={commitFront}
              invalid={chainringMismatched}
              hint={chainringTeeth != null ? t("Must match the {teeth}T chainring from Bike Components", { teeth: chainringTeeth }) : undefined}
            />
            <ToothCountField
              id="smallest-rear-teeth"
              label={t("Smallest rear sprocket teeth")}
              value={smallestInput}
              onChange={commitSmallest}
              defaultValue={DEFAULT_SMALLEST_REAR_TEETH}
            />
            <ToothCountField
              id="largest-rear-teeth"
              label={t("Largest rear sprocket teeth")}
              value={largestInput}
              onChange={commitLargest}
              defaultValue={DEFAULT_LARGEST_REAR_TEETH}
            />
          </div>
        )}
        {chainringMismatched && (
          <div className="mt-4">
            <InlineError>
              {t("Front chainring ({entered}T) does not match the {teeth}T chainring selected under Bike Components. Enter {teeth} or change the chainring selection.", { entered: frontTeethEntered ?? "", teeth: chainringTeeth ?? "" })}
            </InlineError>
          </div>
        )}
        {!validation.isValid && (frontInput || smallestInput || largestInput) && (
          <div className="mt-4 space-y-2">
            {validation.messages.map((m) => (
              <InlineError key={m}>{t(m)}</InlineError>
            ))}
          </div>
        )}
      </div>

      <div className="mb-8">
        <SpeedCadenceGraph
          frontTeeth={parseTeeth(frontInput)}
          smallestRearTeeth={graphSmallestRearTeeth}
          largestRearTeeth={graphLargestRearTeeth}
          wheelCircumferenceMetres={s.tyreCircumferenceMm ? s.tyreCircumferenceMm / 1000 : null}
          speedLimitKmh={s.speedLimitKmh}
        />
      </div>

      <ClimbingAbilityPanel
        motorId={s.motorId}
        motorType={motor ? motorType : null}
        motorMaxTorqueNm={motor?.torque_nm ?? null}
        frontChainringTeeth={parseTeeth(frontInput)}
        largestRearTeeth={parseTeeth(largestInput)}
        wheelRadiusMetres={wheelRadiusMetres}
        isGearHub={isGearHub}
        hubGearDownRatio={s.hubGearDownRatio}
        drivePosition={hubDrivePosition}
        riderWeightKg={s.climbingRiderWeightKg}
        onRiderWeightChange={(kg) => s.setField("climbingRiderWeightKg", kg)}
        assistanceModeKey={s.climbingAssistanceModeKey}
        onAssistanceModeChange={(key) => s.setField("climbingAssistanceModeKey", key)}
        pedalEffortKey={s.climbingPedalEffortKey}
        onPedalEffortChange={(key: PedalEffortKey) => s.setField("climbingPedalEffortKey", key)}
      />
    </div>
  )
}

function RatioField({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (raw: string) => void
}) {
  const t = useT()
  return (
    <div className="flex flex-col gap-1.5 sm:row-span-3 sm:grid sm:grid-rows-subgrid sm:gap-y-1.5">
      <label htmlFor={id} className="self-end pb-2.5 text-xs font-semibold text-graphite">
        {label}
      </label>
      <input
        id={id}
        type="number"
        min={0}
        step={0.001}
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={id === "hub-down-ratio" ? t("e.g. 0.8") : t("e.g. 1.615")}
        className="w-full border border-border px-3 py-2 text-sm font-semibold tabular-nums focus:border-primary outline-none"
      />
    </div>
  )
}

function ToothCountField({
  id,
  label,
  value,
  onChange,
  defaultValue,
  invalid,
  hint,
}: {
  id: string
  label: string
  value: string
  onChange: (raw: string) => void
  /** When set, the field is prefilled with this default and visibly flagged as editable. */
  defaultValue?: number
  invalid?: boolean
  hint?: string
}) {
  const t = useT()
  const hasDefault = defaultValue != null
  const isUntouchedDefault = hasDefault && value === String(defaultValue)
  return (
    <div className="flex flex-col gap-1.5 sm:row-span-3 sm:grid sm:grid-rows-subgrid sm:gap-y-1.5">
      <label htmlFor={id} className="flex items-start justify-between gap-2 self-end pb-2.5 text-xs font-semibold text-graphite">
        <span>{label}</span>
        {hasDefault && (
          <span
            className={cn(
 "shrink-0 px-1.5 py-0.5 text-xs font-semibold ",
              isUntouchedDefault ? "bg-primary/10 text-primary" : "bg-surface text-muted-foreground",
            )}
          >
            {isUntouchedDefault ? t("Default - editable") : t("Edited")}
          </span>
        )}
      </label>
      <div className="relative">
        <input
          id={id}
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={id === "largest-rear-teeth" ? t("e.g. 43") : id === "smallest-rear-teeth" ? t("e.g. 11") : t("e.g. 34")}
          aria-invalid={invalid || undefined}
          className={cn(
 "w-full border px-3 py-2 text-sm font-semibold tabular-nums outline-none focus:border-primary",
            hasDefault && "pr-9",
            invalid
              ? "border-destructive bg-destructive/5"
              : hasDefault
                ? "border-dashed border-primary/60 bg-primary/5"
                : "border-border",
          )}
        />
        {hasDefault && <Pencil className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-primary" aria-hidden="true" />}
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}
