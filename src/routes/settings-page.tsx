import { useMemo, useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  Globe2,
  Monitor,
  Moon,
  RotateCcw,
  Save,
  ShieldCheck,
  Sun,
  Trash2,
} from 'lucide-react'
import { useTheme } from 'next-themes'
import { SignOutButton } from '@/components/auth/sign-out-button'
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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { isSupabaseConfigured } from '@/lib/env'
import { getSupabaseErrorMessage } from '@/lib/app-errors'
import {
  getStoredStudyDefaults,
  resetStudyDefaults,
  saveStudyDefaults,
  type StudyDefaults,
  type StudyDefaultsValidation,
} from '@/lib/study-settings'
import { supabase } from '@/lib/supabase'
import { APP_TIME_ZONE_LABEL, getSingaporeDateInputValue } from '@/lib/timezone'
import { cn } from '@/lib/utils'

type ThemePreference = 'light' | 'dark' | 'system'

type CsvStudyLog = {
  date: string | null
  day_auto: string | null
  dismissal_time: string | null
  wake_up_time: string | null
  study_start_time: string | null
  max_study_hours: number | null
  baseline_study_blocks: number | null
  adjusted_baseline: number | null
  blocks_completed: number | null
  baseline_hit: boolean | null
  baseline_flag: boolean | null
  wake_up_flag: boolean | null
  valid_activity: string | null
  hindi_school_attended: boolean | null
  reflection_text: string | null
  reflection_category: string[] | null
  flag_reason: string[] | null
}

const themeOptions: Array<{
  value: ThemePreference
  label: string
  description: string
  icon: typeof Sun
}> = [
  {
    value: 'light',
    label: 'Light',
    description: 'Bright interface.',
    icon: Sun,
  },
  {
    value: 'dark',
    label: 'Dark',
    description: 'Low-glare interface.',
    icon: Moon,
  },
  {
    value: 'system',
    label: 'System',
    description: 'Follow device setting.',
    icon: Monitor,
  },
]

const csvColumns: Array<{ key: keyof CsvStudyLog; label: string }> = [
  { key: 'date', label: 'date' },
  { key: 'day_auto', label: 'day_auto' },
  { key: 'dismissal_time', label: 'dismissal_time' },
  { key: 'wake_up_time', label: 'wake_up_time' },
  { key: 'study_start_time', label: 'study_start_time' },
  { key: 'max_study_hours', label: 'max_study_hours' },
  { key: 'baseline_study_blocks', label: 'baseline_study_blocks' },
  { key: 'adjusted_baseline', label: 'adjusted_baseline' },
  { key: 'blocks_completed', label: 'blocks_completed' },
  { key: 'baseline_hit', label: 'baseline_hit' },
  { key: 'baseline_flag', label: 'baseline_flag' },
  { key: 'wake_up_flag', label: 'wake_up_flag' },
  { key: 'valid_activity', label: 'valid_activity' },
  { key: 'hindi_school_attended', label: 'hindi_school_attended' },
  { key: 'reflection_text', label: 'reflection_text' },
  { key: 'reflection_category', label: 'reflection_category' },
  { key: 'flag_reason', label: 'flag_reason' },
]

const csvSelect = csvColumns.map((column) => column.key).join(', ')

export function SettingsPage() {
  const { resolvedTheme, setTheme, theme } = useTheme()
  const { user } = useAuth()
  const [studyDefaults, setStudyDefaults] = useState<StudyDefaults>(() => getStoredStudyDefaults())
  const [studyDefaultErrors, setStudyDefaultErrors] = useState<StudyDefaultsValidation['errors']>({})
  const [settingsMessage, setSettingsMessage] = useState<string | null>(null)
  const [dataMessage, setDataMessage] = useState<string | null>(null)
  const [dataError, setDataError] = useState<string | null>(null)
  const [isExporting, setIsExporting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [deleteConfirmation, setDeleteConfirmation] = useState('')

  const selectedTheme = isThemePreference(theme) ? theme : 'system'
  const canDeleteLogs = deleteConfirmation === 'DELETE'

  const accountLabel = useMemo(() => user?.email ?? 'Signed in user', [user?.email])

  function updateStudyDefault<Key extends keyof StudyDefaults>(field: Key, value: StudyDefaults[Key]) {
    setStudyDefaults((current) => ({ ...current, [field]: value }))
    setStudyDefaultErrors((current) => ({ ...current, [field]: undefined }))
    setSettingsMessage(null)
  }

  function handleSaveStudyDefaults() {
    const validation = saveStudyDefaults(studyDefaults)

    if (!validation.defaults) {
      setStudyDefaultErrors(validation.errors)
      setSettingsMessage(null)
      return
    }

    setStudyDefaults(validation.defaults)
    setStudyDefaultErrors({})
    setSettingsMessage('Study defaults saved on this device.')
  }

  function handleResetStudyDefaults() {
    const nextDefaults = resetStudyDefaults()
    setStudyDefaults(nextDefaults)
    setStudyDefaultErrors({})
    setSettingsMessage('Study defaults reset.')
  }

  async function handleExportCsv() {
    setDataMessage(null)
    setDataError(null)

    if (!supabase || !user) {
      setDataError('Supabase is not configured or you are not signed in.')
      return
    }

    setIsExporting(true)
    const { data, error } = await supabase
      .from('study_logs')
      .select(csvSelect)
      .eq('user_id', user.id)
      .order('date', { ascending: true })
    setIsExporting(false)

    if (error) {
      setDataError(getSupabaseErrorMessage(error))
      return
    }

    const logs = (data ?? []) as unknown as CsvStudyLog[]

    if (logs.length === 0) {
      setDataMessage('No study logs to export yet.')
      return
    }

    downloadCsv(buildCsv(logs), `study-logs-${getSingaporeDateInputValue()}.csv`)
    setDataMessage(`Exported ${logs.length} study log${logs.length === 1 ? '' : 's'} to CSV.`)
  }

  async function handleDeleteAllLogs() {
    if (!supabase || !user || !canDeleteLogs) {
      return
    }

    setDataMessage(null)
    setDataError(null)
    setIsDeleting(true)
    const { error } = await supabase.from('study_logs').delete().eq('user_id', user.id)
    setIsDeleting(false)

    if (error) {
      setDataError(getSupabaseErrorMessage(error))
      return
    }

    setDeleteConfirmation('')
    setIsDeleteDialogOpen(false)
    setDataMessage('Deleted all of your study logs.')
  }

  return (
    <section className="space-y-6">
      <PageHeader
        title="Settings"
        description="Control the app defaults, exports, and account actions stored locally for version 1."
      />

      <Tabs defaultValue="preferences" className="space-y-4">
        <TabsList className="grid h-auto w-full grid-cols-3 sm:w-fit">
          <TabsTrigger value="preferences">Preferences</TabsTrigger>
          <TabsTrigger value="data">Data</TabsTrigger>
          <TabsTrigger value="account">Account</TabsTrigger>
        </TabsList>

        <TabsContent value="preferences" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="rounded-lg">
              <CardHeader>
                <CardTitle>Theme</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  {themeOptions.map((option) => {
                    const Icon = option.icon
                    const isSelected = selectedTheme === option.value

                    return (
                      <button
                        key={option.value}
                        type="button"
                        className={cn(
                          'grid gap-2 rounded-lg border bg-background p-3 text-left text-sm transition hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                          isSelected && 'border-primary bg-primary/10',
                        )}
                        onClick={() => setTheme(option.value)}
                      >
                        <span className="flex items-center gap-2 font-medium">
                          <Icon className="size-4" aria-hidden="true" />
                          {option.label}
                        </span>
                        <span className="text-xs text-muted-foreground">{option.description}</span>
                      </button>
                    )
                  })}
                </div>
                <p className="text-sm text-muted-foreground">
                  Active display: {resolvedTheme ?? 'system'}. Theme preference is persisted in localStorage.
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-lg">
              <CardHeader>
                <CardTitle>Timezone</CardTitle>
              </CardHeader>
              <CardContent className="flex items-start gap-3">
                <div className="flex size-8 items-center justify-center rounded-md bg-muted text-muted-foreground">
                  <Globe2 className="size-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-medium">{APP_TIME_ZONE_LABEL}</p>
                  <p className="text-sm text-muted-foreground">
                    Date inputs, dashboards, and calculations stay anchored to Singapore time.
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-lg lg:col-span-2">
              <CardHeader>
                <CardTitle>Study defaults</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <SettingsField
                    id="weekend-default-study-start-time"
                    label="Weekend default study start time"
                    error={studyDefaultErrors.weekendDefaultStudyStartTime}
                  >
                    <Input
                      id="weekend-default-study-start-time"
                      type="time"
                      value={studyDefaults.weekendDefaultStudyStartTime}
                      onChange={(event) =>
                        updateStudyDefault('weekendDefaultStudyStartTime', event.target.value)
                      }
                    />
                  </SettingsField>

                  <SettingsField
                    id="end-of-day-cutoff-time"
                    label="End of day cutoff time"
                    error={studyDefaultErrors.endOfDayCutoffTime}
                  >
                    <Input
                      id="end-of-day-cutoff-time"
                      type="time"
                      value={studyDefaults.endOfDayCutoffTime}
                      onChange={(event) => updateStudyDefault('endOfDayCutoffTime', event.target.value)}
                    />
                  </SettingsField>

                  <SettingsField
                    id="fixed-personal-buffer"
                    label="Fixed personal buffer"
                    hint="Hours subtracted before blocks are calculated."
                    error={studyDefaultErrors.personalBufferHours}
                  >
                    <Input
                      id="fixed-personal-buffer"
                      min={0}
                      max={12}
                      step={0.25}
                      type="number"
                      value={studyDefaults.personalBufferHours}
                      onChange={(event) =>
                        updateStudyDefault('personalBufferHours', Number(event.target.value))
                      }
                    />
                  </SettingsField>

                  <SettingsField
                    id="hindi-school-block-reduction"
                    label="Hindi school block reduction"
                    hint="Applies only on Saturdays when Hindi school is checked."
                    error={studyDefaultErrors.saturdayHindiSchoolReductionBlocks}
                  >
                    <Input
                      id="hindi-school-block-reduction"
                      min={0}
                      max={20}
                      type="number"
                      value={studyDefaults.saturdayHindiSchoolReductionBlocks}
                      onChange={(event) =>
                        updateStudyDefault(
                          'saturdayHindiSchoolReductionBlocks',
                          Number(event.target.value),
                        )
                      }
                    />
                  </SettingsField>
                </div>

                <Separator />

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  {settingsMessage ? <StatusMessage tone="success" message={settingsMessage} /> : <div />}
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button type="button" variant="outline" onClick={handleResetStudyDefaults}>
                      <RotateCcw className="size-4" aria-hidden="true" />
                      Reset
                    </Button>
                    <Button type="button" onClick={handleSaveStudyDefaults}>
                      <Save className="size-4" aria-hidden="true" />
                      Save defaults
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="data" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="rounded-lg">
              <CardHeader>
                <CardTitle>CSV export</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Export your current Supabase study logs with calculations, flags, activities, and reflection fields.
                </p>
                <Button type="button" onClick={() => void handleExportCsv()} disabled={isExporting}>
                  <Download className="size-4" aria-hidden="true" />
                  {isExporting ? 'Exporting...' : 'Export CSV'}
                </Button>
              </CardContent>
            </Card>

            <Card className="rounded-lg border-destructive/30">
              <CardHeader>
                <CardTitle>Danger zone</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Delete every study log that belongs to your signed-in account. This does not remove the account.
                </p>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => {
                    setDeleteConfirmation('')
                    setIsDeleteDialogOpen(true)
                  }}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  Delete all my logs
                </Button>
              </CardContent>
            </Card>
          </div>

          {dataMessage ? <StatusMessage tone="success" message={dataMessage} /> : null}
          {dataError ? <StatusMessage tone="danger" message={dataError} /> : null}
        </TabsContent>

        <TabsContent value="account" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="rounded-lg">
              <CardHeader>
                <CardTitle>Account</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium">{accountLabel}</p>
                  <p className="text-sm text-muted-foreground">Supabase Auth email/password session.</p>
                </div>
                <SignOutButton showLabel />
              </CardContent>
            </Card>

            <Card className="rounded-lg">
              <CardHeader>
                <CardTitle>Supabase</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <div className="flex size-8 items-center justify-center rounded-md bg-muted text-muted-foreground">
                      <Database className="size-4" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="font-medium">Environment variables</p>
                      <p className="text-sm text-muted-foreground">
                        Supabase URL and anon key are loaded through Vite env.
                      </p>
                    </div>
                  </div>
                  <Badge variant={isSupabaseConfigured ? 'default' : 'secondary'} className="w-fit rounded-md">
                    <ShieldCheck className="size-3" aria-hidden="true" />
                    {isSupabaseConfigured ? 'Configured' : 'Missing env'}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete all study logs?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes every study_logs row for {accountLabel}. Type DELETE to confirm.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="delete-confirmation">Confirmation</Label>
            <Input
              id="delete-confirmation"
              value={deleteConfirmation}
              placeholder="DELETE"
              onChange={(event) => setDeleteConfirmation(event.target.value)}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={!canDeleteLogs || isDeleting}
              onClick={(event) => {
                event.preventDefault()
                void handleDeleteAllLogs()
              }}
            >
              {isDeleting ? 'Deleting...' : 'Delete logs'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}

function SettingsField({
  children,
  error,
  hint,
  id,
  label,
}: {
  children: ReactNode
  error?: string
  hint?: string
  id: string
  label: string
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  )
}

function StatusMessage({ message, tone }: { message: string; tone: 'success' | 'danger' }) {
  return (
    <div
      className={cn(
        'flex items-start gap-2 rounded-lg border p-3 text-sm',
        tone === 'success' && 'border-primary/20 bg-primary/10',
        tone === 'danger' && 'border-destructive/30 bg-destructive/10 text-destructive',
      )}
    >
      {tone === 'success' ? (
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
      ) : (
        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      )}
      <p>{message}</p>
    </div>
  )
}

function isThemePreference(value: string | undefined): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system'
}

function buildCsv(logs: CsvStudyLog[]) {
  const header = csvColumns.map((column) => escapeCsvCell(column.label)).join(',')
  const rows = logs.map((log) =>
    csvColumns.map((column) => escapeCsvCell(formatCsvValue(log[column.key]))).join(','),
  )

  return [header, ...rows].join('\n')
}

function formatCsvValue(value: CsvStudyLog[keyof CsvStudyLog]) {
  if (Array.isArray(value)) {
    return value.join('; ')
  }

  if (typeof value === 'boolean') {
    return value ? 'true' : 'false'
  }

  return value === null || value === undefined ? '' : String(value)
}

function escapeCsvCell(value: string) {
  const normalizedValue = value.replace(/\r?\n/g, ' ')

  if (!/[",\n]/.test(normalizedValue)) {
    return normalizedValue
  }

  return `"${normalizedValue.replace(/"/g, '""')}"`
}

function downloadCsv(csv: string, filename: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}
