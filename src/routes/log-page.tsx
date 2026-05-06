import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { AlertTriangle, CalendarDays, CheckCircle2, Save, Sparkles } from 'lucide-react'
import { useAuth } from '@/components/auth/auth-context'
import { PageHeader } from '@/components/study/page-header'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import {
  calculateStudyLog,
  suggestReflectionCategories,
  type ReflectionCategory,
  type StudyCalcResult,
  type ValidActivity,
} from '@/lib/study-calc'
import { getStoredStudyDefaults } from '@/lib/study-settings'
import { supabase } from '@/lib/supabase'
import { APP_TIME_ZONE_LABEL, getSingaporeDateInputValue } from '@/lib/timezone'
import { getSupabaseErrorMessage } from '@/lib/app-errors'
import { cn } from '@/lib/utils'

type ActivitySelectValue = 'none' | ValidActivity

type LogFormState = {
  date: string
  dismissalTime: string
  wakeUpTime: string
  studyStartTime: string
  blocksCompleted: number
  validActivity: ValidActivity | null
  hindiSchoolAttended: boolean
  reflectionText: string
  reflectionCategories: ReflectionCategory[]
}

type FormErrors = Partial<Record<keyof LogFormState, string>>

const reflectionCategories: ReflectionCategory[] = [
  'Phone distraction / Dopamine loop',
  'Tiredness / Bad sleep',
  'Procrastination',
  'Low discipline',
  'Poor planning',
]

const activityLabels: Record<ActivitySelectValue, string> = {
  none: 'None',
  gym: 'Gym',
  basketball: 'Basketball',
  coding_ai: 'Coding / AI learning',
}

const initialFormState: LogFormState = {
  date: getSingaporeDateInputValue(),
  dismissalTime: '',
  wakeUpTime: '',
  studyStartTime: '',
  blocksCompleted: 0,
  validActivity: null,
  hindiSchoolAttended: false,
  reflectionText: '',
  reflectionCategories: [],
}

export function LogPage() {
  const { user } = useAuth()
  const [formState, setFormState] = useState<LogFormState>(initialFormState)
  const [studyDefaults, setStudyDefaults] = useState(() => getStoredStudyDefaults())
  const [errors, setErrors] = useState<FormErrors>({})
  const [isReflectionOpen, setIsReflectionOpen] = useState(false)
  const [isReflectionPromptOpen, setIsReflectionPromptOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  const calculation = useMemo(
    () =>
      calculateStudyLog({
        date: formState.date || getSingaporeDateInputValue(),
        dismissal_time: formState.dismissalTime,
        wake_up_time: formState.wakeUpTime,
        study_start_time: formState.studyStartTime,
        blocks_completed: formState.blocksCompleted,
        valid_activity: formState.validActivity,
        hindi_school_attended: formState.hindiSchoolAttended,
      },
      studyDefaults,
    ),
    [formState, studyDefaults],
  )

  const suggestedCategories = useMemo(
    () => suggestReflectionCategories(formState.reflectionText),
    [formState.reflectionText],
  )

  const previewTone = getPreviewTone(calculation)

  useEffect(() => {
    function refreshStudyDefaults() {
      setStudyDefaults(getStoredStudyDefaults())
    }

    window.addEventListener('storage', refreshStudyDefaults)
    window.addEventListener('focus', refreshStudyDefaults)

    return () => {
      window.removeEventListener('storage', refreshStudyDefaults)
      window.removeEventListener('focus', refreshStudyDefaults)
    }
  }, [])

  function updateField<Key extends keyof LogFormState>(field: Key, value: LogFormState[Key]) {
    setFormState((current) => ({ ...current, [field]: value }))
    setSaveMessage(null)
    setSaveError(null)
  }

  function handleReflectionChange(text: string) {
    const suggestions = suggestReflectionCategories(text)

    setFormState((current) => ({
      ...current,
      reflectionText: text,
      reflectionCategories: mergeCategories(current.reflectionCategories, suggestions),
    }))
    setSaveMessage(null)
    setSaveError(null)
  }

  function toggleReflectionCategory(category: ReflectionCategory, checked: boolean) {
    setFormState((current) => ({
      ...current,
      reflectionCategories: checked
        ? mergeCategories(current.reflectionCategories, [category])
        : current.reflectionCategories.filter((item) => item !== category),
    }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await attemptSave(false)
  }

  async function attemptSave(forceSave = false) {
    const nextErrors = validateLogForm(formState, calculation)
    setErrors(nextErrors)
    setSaveMessage(null)
    setSaveError(null)

    if (Object.keys(nextErrors).length > 0) {
      return
    }

    if (calculation.is_flagged && formState.reflectionText.trim().length === 0 && !forceSave) {
      setIsReflectionPromptOpen(true)
      return
    }

    await saveLog()
  }

  async function saveLog() {
    if (!supabase || !user) {
      setSaveError('You need to be signed in before saving a log.')
      return
    }

    setIsSaving(true)

    const reflectionText = formState.reflectionText.trim()
    const payload = {
      user_id: user.id,
      date: calculation.date,
      day_auto: calculation.day_auto,
      is_weekend: calculation.is_weekend,
      wake_up_time: calculation.is_weekend ? nullIfBlank(formState.wakeUpTime) : null,
      wake_up_flag: calculation.wake_up_flag,
      dismissal_time: calculation.is_weekend ? null : nullIfBlank(formState.dismissalTime),
      study_start_time: calculation.is_weekend ? nullIfBlank(formState.studyStartTime) : null,
      max_study_hours: calculation.max_study_hours,
      baseline_study_blocks: calculation.baseline_study_blocks,
      adjusted_baseline: calculation.adjusted_baseline,
      blocks_completed: calculation.blocks_completed,
      baseline_hit: calculation.baseline_hit,
      baseline_flag: calculation.baseline_flag,
      valid_activity: formState.validActivity,
      valid_activity_used: calculation.valid_activity_used,
      hindi_school_attended: calculation.hindi_school_attended,
      reflection_text: reflectionText.length > 0 ? reflectionText : null,
      reflection_category:
        formState.reflectionCategories.length > 0 ? formState.reflectionCategories : null,
      flag_reason: calculation.flag_reason.length > 0 ? calculation.flag_reason : null,
    }

    const { error } = await supabase.from('study_logs').upsert(payload, {
      onConflict: 'user_id,date',
    })

    setIsSaving(false)

    if (error) {
      setSaveError(getSupabaseErrorMessage(error))
      return
    }

    setIsReflectionPromptOpen(false)
    setSaveMessage(`Saved ${calculation.day_auto}, ${calculation.date}. Re-saving this date will update the same row.`)
  }

  return (
    <section className="space-y-6">
      <PageHeader
        title="Log"
        description={`Create or update one daily study log. All calculations use ${APP_TIME_ZONE_LABEL}.`}
        action={
          <Badge variant={calculation.is_weekend ? 'secondary' : 'outline'} className="w-fit rounded-md">
            <CalendarDays className="size-3" aria-hidden="true" />
            {calculation.day_auto}
          </Badge>
        }
      />

      <form className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]" onSubmit={handleSubmit}>
        <Card className="rounded-lg">
          <CardHeader>
            <CardTitle>Daily entry</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="date">Date</Label>
                <Input
                  id="date"
                  type="date"
                  value={formState.date}
                  onChange={(event) => updateField('date', event.target.value)}
                  aria-invalid={Boolean(errors.date)}
                />
                {errors.date ? <p className="text-sm text-destructive">{errors.date}</p> : null}
              </div>

              <div className="grid gap-2">
                <Label>Auto-detected day</Label>
                <div className="flex min-h-8 items-center rounded-lg border bg-muted/40 px-2.5 text-sm">
                  {calculation.day_auto}
                </div>
              </div>
            </div>

            {!calculation.is_weekend ? (
              <div className="grid gap-2">
                <Label htmlFor="dismissal-time">Dismissal time</Label>
                <Input
                  id="dismissal-time"
                  type="time"
                  value={formState.dismissalTime}
                  onChange={(event) => updateField('dismissalTime', event.target.value)}
                  aria-invalid={Boolean(errors.dismissalTime)}
                />
                {errors.dismissalTime ? <p className="text-sm text-destructive">{errors.dismissalTime}</p> : null}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="wake-up-time">Wake-up time</Label>
                  <Input
                    id="wake-up-time"
                    type="time"
                    value={formState.wakeUpTime}
                    onChange={(event) => updateField('wakeUpTime', event.target.value)}
                    aria-invalid={Boolean(errors.wakeUpTime)}
                  />
                  {errors.wakeUpTime ? <p className="text-sm text-destructive">{errors.wakeUpTime}</p> : null}
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="study-start-time">Study start time</Label>
                  <Input
                    id="study-start-time"
                    type="time"
                    value={formState.studyStartTime}
                    onChange={(event) => updateField('studyStartTime', event.target.value)}
                    aria-invalid={Boolean(errors.studyStartTime)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Optional; defaults to {studyDefaults.weekendDefaultStudyStartTime}.
                  </p>
                  {errors.studyStartTime ? <p className="text-sm text-destructive">{errors.studyStartTime}</p> : null}
                </div>
              </div>
            )}

            {calculation.isSaturday ? (
              <label className="flex items-start gap-3 rounded-lg border bg-muted/30 p-3 text-sm">
                <Checkbox
                  checked={formState.hindiSchoolAttended}
                  onCheckedChange={(checked) => updateField('hindiSchoolAttended', checked === true)}
                />
                <span className="grid gap-1">
                  <span className="font-medium">I attended Hindi school.</span>
                  <span className="text-muted-foreground">
                    Applies a {studyDefaults.saturdayHindiSchoolReductionBlocks}-block reduction.
                  </span>
                </span>
              </label>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="blocks-completed">Blocks completed</Label>
                <Input
                  id="blocks-completed"
                  min={0}
                  max={20}
                  type="number"
                  value={formState.blocksCompleted}
                  onChange={(event) => updateField('blocksCompleted', Number(event.target.value))}
                  aria-invalid={Boolean(errors.blocksCompleted)}
                />
                {errors.blocksCompleted ? <p className="text-sm text-destructive">{errors.blocksCompleted}</p> : null}
              </div>

              <div className="grid gap-2">
                <Label htmlFor="valid-activity">Valid activity</Label>
                <Select
                  value={formState.validActivity ?? 'none'}
                  onValueChange={(value) =>
                    updateField('validActivity', value === 'none' ? null : (value as ValidActivity))
                  }
                >
                  <SelectTrigger id="valid-activity" className="w-full">
                    <SelectValue placeholder="None" />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(activityLabels) as ActivitySelectValue[]).map((value) => (
                      <SelectItem key={value} value={value}>
                        {activityLabels[value]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Separator />

            <section className="grid gap-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-medium">Reflection</h2>
                  <p className="text-sm text-muted-foreground">Optional unless you want to explain a flagged day.</p>
                </div>
                <Button type="button" variant="outline" onClick={() => setIsReflectionOpen((current) => !current)}>
                  <Sparkles className="size-4" aria-hidden="true" />
                  {isReflectionOpen ? 'Hide reflection' : 'Add reflection'}
                </Button>
              </div>

              {isReflectionOpen ? (
                <div className="grid gap-4 rounded-lg border bg-muted/20 p-3">
                  <div className="grid gap-2">
                    <Label htmlFor="reflection-text">Reflection text</Label>
                    <Textarea
                      id="reflection-text"
                      maxLength={2000}
                      rows={5}
                      value={formState.reflectionText}
                      placeholder="What happened today? What should change tomorrow?"
                      onChange={(event) => handleReflectionChange(event.target.value)}
                      aria-invalid={Boolean(errors.reflectionText)}
                    />
                    <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                      <span>{errors.reflectionText ?? 'Auto-suggestions appear as you type.'}</span>
                      <span>{formState.reflectionText.length}/2000</span>
                    </div>
                  </div>

                  {suggestedCategories.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {suggestedCategories.map((category) => (
                        <Badge key={category} variant="secondary" className="rounded-md">
                          Suggested: {category}
                        </Badge>
                      ))}
                    </div>
                  ) : null}

                  <div className="grid gap-3">
                    <Label>Reflection categories</Label>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {reflectionCategories.map((category) => (
                        <label key={category} className="flex items-center gap-2 rounded-lg border bg-background p-2 text-sm">
                          <Checkbox
                            checked={formState.reflectionCategories.includes(category)}
                            onCheckedChange={(checked) => toggleReflectionCategory(category, checked === true)}
                          />
                          <span>{category}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}
            </section>

            {saveMessage ? (
              <div className="flex items-start gap-2 rounded-lg border border-primary/20 bg-primary/10 p-3 text-sm">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <p>{saveMessage}</p>
              </div>
            ) : null}

            {saveError ? (
              <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <p>{saveError}</p>
              </div>
            ) : null}

            <Button type="submit" disabled={isSaving} className="w-full sm:w-fit">
              <Save className="size-4" aria-hidden="true" />
              {isSaving ? 'Saving...' : 'Save log'}
            </Button>
          </CardContent>
        </Card>

        <LivePreview calculation={calculation} tone={previewTone} />
      </form>

      <AlertDialog open={isReflectionPromptOpen} onOpenChange={setIsReflectionPromptOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reflection strongly recommended</AlertDialogTitle>
            <AlertDialogDescription>
              This day is flagged. Add a short reflection now so the reason is not lost, or save anyway and fill it in later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => {
                setIsReflectionOpen(true)
              }}
            >
              Add reflection
            </AlertDialogCancel>
            <AlertDialogAction onClick={() => void attemptSave(true)}>Save anyway</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}

function LivePreview({ calculation, tone }: { calculation: StudyCalcResult; tone: 'success' | 'warning' | 'danger' }) {
  return (
    <Card
      className={cn(
        'rounded-lg lg:sticky lg:top-28 lg:self-start',
        tone === 'success' && 'border-green-500/40 bg-green-500/10',
        tone === 'warning' && 'border-yellow-500/40 bg-yellow-500/10',
        tone === 'danger' && 'border-destructive/40 bg-destructive/10',
      )}
    >
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle>Live preview</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">{calculation.day_auto}</p>
          </div>
          <Badge variant={tone === 'danger' ? 'destructive' : 'outline'} className={cn('rounded-md', tone === 'success' && 'border-green-500/40 text-green-700 dark:text-green-400', tone === 'warning' && 'border-yellow-500/40 text-yellow-700 dark:text-yellow-300')}>
            {calculation.is_flagged
              ? 'Flagged'
              : calculation.target_hit_after_adjustment
                ? 'Hit with adjustment'
                : 'Target hit'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2 text-sm">
          <PreviewRow label="Max study hours" value={`${calculation.max_study_hours}h`} />
          <PreviewRow label="Baseline study blocks" value={String(calculation.baseline_study_blocks)} />
          <PreviewRow label="Valid activity adjustment" value={formatAdjustment(calculation.valid_activity_adjustment)} />
          <PreviewRow label="Hindi school adjustment" value={formatAdjustment(calculation.hindi_school_adjustment)} />
          <PreviewRow label="Adjusted baseline" value={String(calculation.adjusted_baseline)} />
          <PreviewRow label="Blocks completed" value={String(calculation.blocks_completed)} />
          <PreviewRow label="Target hit status" value={calculation.baseline_hit ? 'Hit' : 'Not hit'} />
          <PreviewRow label="Flag status" value={calculation.is_flagged ? 'Flagged' : 'Clear'} />
        </div>

        <Separator />

        <div className="space-y-2">
          <p className="text-sm font-medium">Flag reasons</p>
          {calculation.flag_reason.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {calculation.flag_reason.map((reason) => (
                <Badge key={reason} variant="destructive" className="rounded-md">
                  {reason}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">None</p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function PreviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md bg-background/70 px-3 py-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  )
}

function getPreviewTone(calculation: StudyCalcResult) {
  if (calculation.is_flagged) {
    return 'danger'
  }

  if (calculation.target_hit_after_adjustment) {
    return 'warning'
  }

  return 'success'
}

function validateLogForm(formState: LogFormState, calculation: StudyCalcResult) {
  const nextErrors: FormErrors = {}

  if (!formState.date) {
    nextErrors.date = 'Date is required.'
  }

  if (!Number.isInteger(formState.blocksCompleted) || formState.blocksCompleted < 0 || formState.blocksCompleted > 20) {
    nextErrors.blocksCompleted = 'Blocks completed must be between 0 and 20.'
  }

  if (calculation.is_weekend) {
    if (!formState.wakeUpTime) {
      nextErrors.wakeUpTime = 'Wake-up time is required on weekends.'
    } else if (!isValidTime(formState.wakeUpTime)) {
      nextErrors.wakeUpTime = 'Use a valid HH:MM time.'
    }

    if (formState.studyStartTime && !isValidTime(formState.studyStartTime)) {
      nextErrors.studyStartTime = 'Use a valid HH:MM time.'
    }
  } else if (!formState.dismissalTime) {
    nextErrors.dismissalTime = 'Dismissal time is required on weekdays.'
  } else if (!isValidTime(formState.dismissalTime)) {
    nextErrors.dismissalTime = 'Use a valid HH:MM time.'
  }

  if (formState.reflectionText.length > 2000) {
    nextErrors.reflectionText = 'Reflection must be 2000 characters or fewer.'
  }

  return nextErrors
}

function isValidTime(time: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(time)
  if (!match) {
    return false
  }

  const hours = Number(match[1])
  const minutes = Number(match[2])
  return hours <= 23 && minutes <= 59
}

function nullIfBlank(value: string) {
  const trimmedValue = value.trim()
  return trimmedValue.length > 0 ? trimmedValue : null
}

function mergeCategories(current: ReflectionCategory[], next: ReflectionCategory[]) {
  return Array.from(new Set([...current, ...next]))
}

function formatAdjustment(blocks: number) {
  return blocks > 0 ? `-${blocks} block${blocks === 1 ? '' : 's'}` : '0 blocks'
}
