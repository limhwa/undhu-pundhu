import { formatInTimeZone } from 'date-fns-tz'
import { APP_TIME_ZONE } from '@/lib/timezone'

export type ValidActivity = 'gym' | 'basketball' | 'coding_ai'

export type ReflectionCategory =
  | 'Phone distraction / Dopamine loop'
  | 'Tiredness / Bad sleep'
  | 'Procrastination'
  | 'Low discipline'
  | 'Poor planning'

export type StudyCalcInput = {
  date: Date | string
  dismissal_time?: string | null
  wake_up_time?: string | null
  study_start_time?: string | null
  blocks_completed?: number | null
  valid_activity?: ValidActivity | null
  hindi_school_attended?: boolean | null
}

export type StudyCalculationSettings = {
  endOfDayCutoffTime: string
  personalBufferHours: number
  weekendDefaultStudyStartTime: string
  saturdayHindiSchoolReductionBlocks: number
  validActivityReductionBlocks: number
}

export type DayInfo = {
  date: string
  day_auto: string
  dayIndex: number
  isSaturday: boolean
  isSunday: boolean
  is_weekend: boolean
}

export type StudyCalcResult = DayInfo & {
  max_study_hours: number
  baseline_study_blocks: number
  valid_activity_adjustment: number
  hindi_school_adjustment: number
  adjusted_baseline: number
  blocks_completed: number
  baseline_hit: boolean
  target_hit_after_adjustment: boolean
  baseline_flag: boolean
  wake_up_flag: boolean
  valid_activity_used: boolean
  hindi_school_attended: boolean
  flag_reason: string[]
  is_flagged: boolean
}

export const DEFAULT_STUDY_CALC_SETTINGS: StudyCalculationSettings = {
  endOfDayCutoffTime: '22:30',
  personalBufferHours: 3,
  weekendDefaultStudyStartTime: '08:00',
  saturdayHindiSchoolReductionBlocks: 3,
  validActivityReductionBlocks: 1,
}

const WEEKEND_WAKE_UP_TARGET = '07:00'
const VALID_ACTIVITIES = new Set<ValidActivity>(['gym', 'basketball', 'coding_ai'])

const REFLECTION_RULES: Array<{ category: ReflectionCategory; terms: string[] }> = [
  {
    category: 'Phone distraction / Dopamine loop',
    terms: ['phone', 'scroll', 'instagram', 'tiktok', 'youtube shorts'],
  },
  {
    category: 'Tiredness / Bad sleep',
    terms: ['tired', 'sleepy', 'sleep', 'exhausted'],
  },
  {
    category: 'Procrastination',
    terms: ['later', 'delay', 'tomorrow', 'postpone'],
  },
  {
    category: 'Low discipline',
    terms: ['lazy', 'discipline', 'careless'],
  },
  {
    category: 'Poor planning',
    terms: ['plan', 'schedule', 'forgot'],
  },
]

/**
 * Documented calculation cases, used until a test runner is added:
 * - Weekday 15:30 dismissal with defaults: (22:30 - 15:30) - 3 = 4 max hours; ceil(4 / 2 - 1) = 1 block.
 * - Sunday missing study_start_time with defaults: use 08:00; (22:30 - 08:00) - 3 = 11.5 max hours; ceil(11.5 / 2 - 1) = 5 blocks.
 * - Saturday with coding_ai and Hindi school: adjusted baseline = baseline - 1 - 3, clamped at 0.
 * - Weekend wake_up_time 07:01: wake_up_flag is true; 07:00 is not late.
 * - Reflection text "I kept scrolling and felt exhausted" suggests Phone distraction / Dopamine loop and Tiredness / Bad sleep.
 */

// Returns the canonical Singapore-local date metadata used by study_logs.
export function getDayInfo(date: Date | string): DayInfo {
  const singaporeDate = getSingaporeDateKey(date)
  const referenceDate = new Date(`${singaporeDate}T12:00:00+08:00`)
  const dayIndex = Number(formatInTimeZone(referenceDate, APP_TIME_ZONE, 'i'))
  const isSaturday = dayIndex === 6
  const isSunday = dayIndex === 7

  return {
    date: singaporeDate,
    day_auto: formatInTimeZone(referenceDate, APP_TIME_ZONE, 'EEEE'),
    dayIndex,
    isSaturday,
    isSunday,
    is_weekend: isSaturday || isSunday,
  }
}

// Main study target calculator. Feed this from forms or database rows to keep target logic centralized.
export function calculateStudyLog(
  input: StudyCalcInput,
  settingsOverrides: Partial<StudyCalculationSettings> = {},
): StudyCalcResult {
  const settings = normalizeStudyCalculationSettings(settingsOverrides)
  const dayInfo = getDayInfo(input.date)
  const blocksCompleted = Math.max(0, Math.trunc(input.blocks_completed ?? 0))
  const validActivityUsed = isValidActivity(input.valid_activity)
  const hindiSchoolAttended = dayInfo.isSaturday && Boolean(input.hindi_school_attended)
  const maxStudyHours = calculateMaxStudyHours(
    dayInfo.is_weekend,
    input.dismissal_time,
    input.study_start_time,
    settings,
  )
  const baselineStudyBlocks = Math.max(0, Math.ceil(maxStudyHours / 2 - 1))
  const activityReduction = validActivityUsed ? settings.validActivityReductionBlocks : 0
  const hindiReduction =
    dayInfo.isSaturday && hindiSchoolAttended ? settings.saturdayHindiSchoolReductionBlocks : 0
  const adjustedBaseline = Math.max(0, baselineStudyBlocks - activityReduction - hindiReduction)
  const baselineHit = blocksCompleted >= adjustedBaseline
  const targetHitAfterAdjustment = baselineHit && blocksCompleted < baselineStudyBlocks
  const baselineFlag = !baselineHit
  const wakeUpFlag = dayInfo.is_weekend && isTimeAfter(input.wake_up_time, WEEKEND_WAKE_UP_TARGET)
  const flagReason = [
    ...(baselineFlag ? ['Baseline not hit'] : []),
    ...(wakeUpFlag ? ['Late weekend wake-up'] : []),
  ]

  return {
    ...dayInfo,
    max_study_hours: maxStudyHours,
    baseline_study_blocks: baselineStudyBlocks,
    valid_activity_adjustment: activityReduction,
    hindi_school_adjustment: hindiReduction,
    adjusted_baseline: adjustedBaseline,
    blocks_completed: blocksCompleted,
    baseline_hit: baselineHit,
    target_hit_after_adjustment: targetHitAfterAdjustment,
    baseline_flag: baselineFlag,
    wake_up_flag: wakeUpFlag,
    valid_activity_used: validActivityUsed,
    hindi_school_attended: hindiSchoolAttended,
    flag_reason: flagReason,
    is_flagged: baselineFlag || wakeUpFlag,
  }
}

// Lightweight keyword tagging for reflection text; callers can store the returned labels directly.
export function suggestReflectionCategories(text: string): ReflectionCategory[] {
  const normalizedText = text.toLocaleLowerCase()

  return REFLECTION_RULES.filter((rule) =>
    rule.terms.some((term) => normalizedText.includes(term)),
  ).map((rule) => rule.category)
}

function calculateMaxStudyHours(
  isWeekend: boolean,
  dismissalTime: string | null | undefined,
  studyStartTime: string | null | undefined,
  settings: StudyCalculationSettings,
) {
  const startTime = isWeekend
    ? (normalizeTimeString(studyStartTime) ?? settings.weekendDefaultStudyStartTime)
    : normalizeTimeString(dismissalTime)
  const rawHours = getTimeDifferenceHours(startTime, settings.endOfDayCutoffTime) - settings.personalBufferHours

  return roundToTwoDecimals(Math.max(0, rawHours))
}

function normalizeStudyCalculationSettings(settings: Partial<StudyCalculationSettings>) {
  return {
    endOfDayCutoffTime: getValidTimeSetting(
      settings.endOfDayCutoffTime,
      DEFAULT_STUDY_CALC_SETTINGS.endOfDayCutoffTime,
    ),
    personalBufferHours: getNonNegativeNumber(
      settings.personalBufferHours,
      DEFAULT_STUDY_CALC_SETTINGS.personalBufferHours,
    ),
    weekendDefaultStudyStartTime: getValidTimeSetting(
      settings.weekendDefaultStudyStartTime,
      DEFAULT_STUDY_CALC_SETTINGS.weekendDefaultStudyStartTime,
    ),
    saturdayHindiSchoolReductionBlocks: getNonNegativeInteger(
      settings.saturdayHindiSchoolReductionBlocks,
      DEFAULT_STUDY_CALC_SETTINGS.saturdayHindiSchoolReductionBlocks,
    ),
    validActivityReductionBlocks: getNonNegativeInteger(
      settings.validActivityReductionBlocks,
      DEFAULT_STUDY_CALC_SETTINGS.validActivityReductionBlocks,
    ),
  }
}

function getSingaporeDateKey(date: Date | string) {
  if (date instanceof Date) {
    return formatInTimeZone(date, APP_TIME_ZONE, 'yyyy-MM-dd')
  }

  const trimmedDate = date.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
    return trimmedDate
  }

  return formatInTimeZone(trimmedDate, APP_TIME_ZONE, 'yyyy-MM-dd')
}

function isValidActivity(activity?: ValidActivity | string | null): activity is ValidActivity {
  return typeof activity === 'string' && VALID_ACTIVITIES.has(activity as ValidActivity)
}

function getTimeDifferenceHours(startTime: string | null | undefined, endTime: string) {
  const startMinutes = parseTimeToMinutes(startTime)
  const endMinutes = parseTimeToMinutes(endTime)

  if (startMinutes === null || endMinutes === null || startMinutes >= endMinutes) {
    return 0
  }

  return (endMinutes - startMinutes) / 60
}

function isTimeAfter(time: string | null | undefined, targetTime: string) {
  const minutes = parseTimeToMinutes(time)
  const targetMinutes = parseTimeToMinutes(targetTime)

  return minutes !== null && targetMinutes !== null && minutes > targetMinutes
}

function parseTimeToMinutes(time: string | null | undefined) {
  const normalizedTime = normalizeTimeString(time)
  if (!normalizedTime) {
    return null
  }

  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(normalizedTime)
  if (!match) {
    return null
  }

  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) {
    return null
  }

  return hours * 60 + minutes
}

function normalizeTimeString(time: string | null | undefined) {
  const normalizedTime = time?.trim()
  return normalizedTime ? normalizedTime : null
}

function getValidTimeSetting(value: string | null | undefined, fallback: string) {
  const normalizedValue = normalizeTimeString(value)
  return normalizedValue && parseTimeToMinutes(normalizedValue) !== null ? normalizedValue : fallback
}

function getNonNegativeNumber(value: number | null | undefined, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : fallback
}

function getNonNegativeInteger(value: number | null | undefined, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : fallback
}

function roundToTwoDecimals(value: number) {
  return Math.round(value * 100) / 100
}
