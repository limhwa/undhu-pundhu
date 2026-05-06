import { z } from 'zod'
import { DEFAULT_STUDY_CALC_SETTINGS, type StudyCalculationSettings } from '@/lib/study-calc'

export type StudyDefaults = Pick<
  StudyCalculationSettings,
  | 'endOfDayCutoffTime'
  | 'personalBufferHours'
  | 'weekendDefaultStudyStartTime'
  | 'saturdayHindiSchoolReductionBlocks'
>

export type StudyDefaultsValidation = {
  defaults: StudyDefaults | null
  errors: Partial<Record<keyof StudyDefaults, string>>
}

export const STUDY_DEFAULTS_STORAGE_KEY = 'school-study-logger:study-defaults'

export const DEFAULT_STUDY_DEFAULTS: StudyDefaults = {
  endOfDayCutoffTime: DEFAULT_STUDY_CALC_SETTINGS.endOfDayCutoffTime,
  personalBufferHours: DEFAULT_STUDY_CALC_SETTINGS.personalBufferHours,
  weekendDefaultStudyStartTime: DEFAULT_STUDY_CALC_SETTINGS.weekendDefaultStudyStartTime,
  saturdayHindiSchoolReductionBlocks:
    DEFAULT_STUDY_CALC_SETTINGS.saturdayHindiSchoolReductionBlocks,
}

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use a valid HH:MM time.')

const studyDefaultsSchema = z.object({
  endOfDayCutoffTime: timeSchema,
  personalBufferHours: z.coerce
    .number()
    .finite('Buffer must be a number.')
    .min(0, 'Buffer cannot be negative.')
    .max(12, 'Buffer must be 12 hours or fewer.'),
  weekendDefaultStudyStartTime: timeSchema,
  saturdayHindiSchoolReductionBlocks: z.coerce
    .number()
    .int('Hindi school reduction must be a whole number.')
    .min(0, 'Hindi school reduction cannot be negative.')
    .max(20, 'Hindi school reduction must be 20 blocks or fewer.'),
})

// Settings are client-side only for v1. Invalid or missing stored values fall back safely.
export function getStoredStudyDefaults(): StudyDefaults {
  if (typeof window === 'undefined') {
    return DEFAULT_STUDY_DEFAULTS
  }

  try {
    const rawValue = window.localStorage.getItem(STUDY_DEFAULTS_STORAGE_KEY)
    const parsedValue = rawValue ? JSON.parse(rawValue) : {}
    const validation = studyDefaultsSchema.safeParse({
      ...DEFAULT_STUDY_DEFAULTS,
      ...parsedValue,
    })

    return validation.success ? validation.data : DEFAULT_STUDY_DEFAULTS
  } catch {
    return DEFAULT_STUDY_DEFAULTS
  }
}

export function saveStudyDefaults(defaults: StudyDefaults) {
  const validation = validateStudyDefaults(defaults)

  if (!validation.defaults || typeof window === 'undefined') {
    return validation
  }

  window.localStorage.setItem(STUDY_DEFAULTS_STORAGE_KEY, JSON.stringify(validation.defaults))
  return validation
}

export function resetStudyDefaults() {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(STUDY_DEFAULTS_STORAGE_KEY)
  }

  return DEFAULT_STUDY_DEFAULTS
}

export function validateStudyDefaults(defaults: StudyDefaults): StudyDefaultsValidation {
  const validation = studyDefaultsSchema.safeParse(defaults)

  if (validation.success) {
    return {
      defaults: validation.data,
      errors: {},
    }
  }

  return {
    defaults: null,
    errors: validation.error.issues.reduce<StudyDefaultsValidation['errors']>((errors, issue) => {
      const field = issue.path[0] as keyof StudyDefaults | undefined

      if (field && !errors[field]) {
        errors[field] = issue.message
      }

      return errors
    }, {}),
  }
}
