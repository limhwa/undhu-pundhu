import { useEffect, useMemo, useState } from 'react'
import { format, parseISO, startOfMonth, startOfWeek } from 'date-fns'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { BarChart3, Filter, Search, Sparkles } from 'lucide-react'
import { useAuth } from '@/components/auth/auth-context'
import { PageHeader } from '@/components/study/page-header'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { supabase } from '@/lib/supabase'
import type { ReflectionCategory, ValidActivity } from '@/lib/study-calc'
import { getSupabaseErrorMessage } from '@/lib/app-errors'
import { cn } from '@/lib/utils'

type StudyLogReflection = {
  id: string
  date: string
  day_auto: string
  baseline_hit: boolean
  baseline_flag: boolean
  wake_up_flag: boolean
  valid_activity: ValidActivity | null
  blocks_completed: number
  adjusted_baseline: number
  reflection_text: string | null
  reflection_category: ReflectionCategory[] | null
  flag_reason: string[] | null
}

type CategoryFilter = 'all' | ReflectionCategory

const reflectionCategories: ReflectionCategory[] = [
  'Phone distraction / Dopamine loop',
  'Tiredness / Bad sleep',
  'Procrastination',
  'Low discipline',
  'Poor planning',
]

const activityLabels: Record<ValidActivity, string> = {
  gym: 'Gym',
  basketball: 'Basketball',
  coding_ai: 'Coding / AI learning',
}

export function ReflectionsPage() {
  const { user } = useAuth()
  const [logs, setLogs] = useState<StudyLogReflection[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [flaggedOnly, setFlaggedOnly] = useState(false)

  useEffect(() => {
    let isMounted = true

    async function loadReflections() {
      if (!supabase || !user) {
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      setErrorMessage(null)

      const { data, error } = await supabase
        .from('study_logs')
        .select(
          'id, date, day_auto, baseline_hit, baseline_flag, wake_up_flag, valid_activity, blocks_completed, adjusted_baseline, reflection_text, reflection_category, flag_reason',
        )
        .eq('user_id', user.id)
        .or('reflection_text.not.is.null,reflection_category.not.is.null')
        .order('date', { ascending: false })

      if (!isMounted) {
        return
      }

      if (error) {
        setErrorMessage(getSupabaseErrorMessage(error))
        setLogs([])
      } else {
        setLogs(normalizeReflectionRows(data ?? []))
      }

      setIsLoading(false)
    }

    void loadReflections()

    return () => {
      isMounted = false
    }
  }, [user])

  const filteredLogs = useMemo(
    () =>
      logs.filter((log) => {
        const normalizedSearch = searchQuery.trim().toLocaleLowerCase()
        const textMatches =
          normalizedSearch.length === 0 ||
          (log.reflection_text?.toLocaleLowerCase().includes(normalizedSearch) ?? false)
        const categoryMatches =
          categoryFilter === 'all' || (log.reflection_category ?? []).includes(categoryFilter)
        const startMatches = !startDate || log.date >= startDate
        const endMatches = !endDate || log.date <= endDate
        const flaggedMatches = !flaggedOnly || isLogFlagged(log)

        return textMatches && categoryMatches && startMatches && endMatches && flaggedMatches
      }),
    [categoryFilter, endDate, flaggedOnly, logs, searchQuery, startDate],
  )

  const analytics = useMemo(() => buildReflectionAnalytics(filteredLogs), [filteredLogs])
  const insights = useMemo(() => buildInsights(filteredLogs, logs), [filteredLogs, logs])

  return (
    <section className="space-y-6">
      <PageHeader
        title="Reflections"
        description="Search your saved reflections, spot patterns, and turn repeated friction into a plan."
        action={
          <Badge variant="outline" className="w-fit rounded-md">
            <Sparkles className="size-3" aria-hidden="true" />
            {filteredLogs.length} shown
          </Badge>
        }
      />

      <Card className="rounded-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="size-4" aria-hidden="true" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_220px_180px_180px_auto] lg:items-end">
          <div className="grid gap-2">
            <Label htmlFor="reflection-search">Search reflection text</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="reflection-search"
                className="pl-8"
                value={searchQuery}
                placeholder="phone, tired, delayed..."
                onChange={(event) => setSearchQuery(event.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="category-filter">Category</Label>
            <Select value={categoryFilter} onValueChange={(value) => setCategoryFilter(value as CategoryFilter)}>
              <SelectTrigger id="category-filter" className="w-full">
                <SelectValue placeholder="All categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {reflectionCategories.map((category) => (
                  <SelectItem key={category} value={category}>
                    {category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="start-date">Start date</Label>
            <Input id="start-date" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="end-date">End date</Label>
            <Input id="end-date" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
          </div>

          <label className="flex min-h-8 items-center gap-2 rounded-lg border bg-muted/30 px-3 text-sm">
            <Checkbox checked={flaggedOnly} onCheckedChange={(checked) => setFlaggedOnly(checked === true)} />
            Flagged only
          </label>
        </CardContent>
      </Card>

      {errorMessage ? (
        <Card className="rounded-lg border-destructive/30 bg-destructive/10">
          <CardContent className="py-4 text-sm text-destructive">{errorMessage}</CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(320px,0.85fr)]">
        <div className="space-y-4">
          {isLoading ? (
            <Card className="rounded-lg">
              <CardContent className="py-8 text-center text-sm text-muted-foreground">Loading reflections...</CardContent>
            </Card>
          ) : filteredLogs.length > 0 ? (
            filteredLogs.map((log) => <ReflectionCard key={log.id} log={log} />)
          ) : (
            <Card className="rounded-lg">
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                {logs.length === 0
                  ? 'No reflections yet. Add reflection text or categories from the Log page.'
                  : 'No reflections match these filters.'}
              </CardContent>
            </Card>
          )}
        </div>

        <aside className="space-y-4">
          <Card className="rounded-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="size-4" aria-hidden="true" />
                Snapshot
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm">
              <MetricRow label="Most common category" value={analytics.mostCommonCategory ?? 'None yet'} />
              <MetricRow label="Most common flag reason" value={analytics.mostCommonFlagReason ?? 'None yet'} />
              <MetricRow label="Reflections" value={String(filteredLogs.length)} />
              <MetricRow label="Flagged reflections" value={String(filteredLogs.filter(isLogFlagged).length)} />
            </CardContent>
          </Card>

          <Card className="rounded-lg">
            <CardHeader>
              <CardTitle>Category frequency</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {analytics.categoryFrequency.length > 0 ? (
                analytics.categoryFrequency.map((item) => (
                  <FrequencyBar key={item.name} name={item.name} count={item.count} max={analytics.maxCategoryCount} />
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No category data yet.</p>
              )}
            </CardContent>
          </Card>

          <ChartCard title="Weekly category counts" data={analytics.weeklyCounts} />
          <ChartCard title="Monthly category counts" data={analytics.monthlyCounts} />

          <Card className="rounded-lg">
            <CardHeader>
              <CardTitle>Auto-insights</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {insights.map((insight) => (
                <div key={insight} className="rounded-lg border bg-muted/30 p-3 text-sm">
                  {insight}
                </div>
              ))}
            </CardContent>
          </Card>
        </aside>
      </div>
    </section>
  )
}

function ReflectionCard({ log }: { log: StudyLogReflection }) {
  const isFlagged = isLogFlagged(log)

  return (
    <Card className={cn('rounded-lg', isFlagged && 'border-destructive/30')}>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>{formatDateLabel(log.date)}</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">{log.day_auto}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant={log.baseline_hit ? 'outline' : 'destructive'} className={cn('rounded-md', log.baseline_hit && 'border-green-500/40 text-green-700 dark:text-green-400')}>
              {log.baseline_hit ? 'Target hit' : 'Target missed'}
            </Badge>
            {isFlagged ? (
              <Badge variant="destructive" className="rounded-md">
                Flagged
              </Badge>
            ) : (
              <Badge variant="secondary" className="rounded-md">
                Clear
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {log.reflection_text ? (
          <p className="whitespace-pre-wrap text-sm leading-relaxed">{log.reflection_text}</p>
        ) : (
          <p className="text-sm text-muted-foreground">No reflection text.</p>
        )}

        <div className="flex flex-wrap gap-2">
          {(log.reflection_category ?? []).map((category) => (
            <Badge key={category} variant="secondary" className="rounded-md">
              {category}
            </Badge>
          ))}
          {log.valid_activity ? (
            <Badge variant="outline" className="rounded-md">
              {activityLabels[log.valid_activity]}
            </Badge>
          ) : null}
        </div>

        <Separator />

        <div className="grid gap-2 text-sm sm:grid-cols-2">
          <MetricRow label="Blocks completed" value={String(log.blocks_completed)} />
          <MetricRow label="Adjusted baseline" value={String(log.adjusted_baseline)} />
        </div>
      </CardContent>
    </Card>
  )
}

function ChartCard({ title, data }: { title: string; data: Array<{ label: string; count: number }> }) {
  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {data.length > 0 ? (
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
                <Tooltip
                  cursor={{ fill: 'var(--muted)' }}
                  contentStyle={{
                    background: 'var(--popover)',
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                    color: 'var(--popover-foreground)',
                  }}
                />
                <Bar dataKey="count" name="Category count" radius={[6, 6, 2, 2]} fill="var(--chart-1)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No data for this range.</p>
        )}
      </CardContent>
    </Card>
  )
}

function MetricRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md bg-muted/40 px-3 py-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  )
}

function FrequencyBar({ name, count, max }: { name: string; count: number; max: number }) {
  const width = max > 0 ? Math.max(8, Math.round((count / max) * 100)) : 0

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-medium">{name}</span>
        <span className="text-muted-foreground">{count}</span>
      </div>
      <div className="h-2 rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary" style={{ width: `${width}%` }} />
      </div>
    </div>
  )
}

function buildReflectionAnalytics(logs: StudyLogReflection[]) {
  const categoryFrequency = countValues(logs.flatMap((log) => log.reflection_category ?? []))
  const flagFrequency = countValues(logs.flatMap((log) => log.flag_reason ?? []))
  const weeklyCounts = countByPeriod(logs, 'week')
  const monthlyCounts = countByPeriod(logs, 'month')

  return {
    categoryFrequency,
    flagFrequency,
    weeklyCounts,
    monthlyCounts,
    maxCategoryCount: Math.max(0, ...categoryFrequency.map((item) => item.count)),
    mostCommonCategory: categoryFrequency[0]?.name ?? null,
    mostCommonFlagReason: flagFrequency[0]?.name ?? null,
  }
}

function buildInsights(filteredLogs: StudyLogReflection[], allLogs: StudyLogReflection[]) {
  if (filteredLogs.length === 0) {
    return ['No matching reflections yet. Add a few logs with reflections and this page will start surfacing patterns.']
  }

  const insights: string[] = []
  const analytics = buildReflectionAnalytics(filteredLogs)

  if (analytics.mostCommonCategory) {
    insights.push(`${analytics.mostCommonCategory} is your most common reflection category.`)
  }

  const procrastinationThisMonth = allLogs.filter(
    (log) => isCurrentMonth(log.date) && (log.reflection_category ?? []).includes('Procrastination'),
  ).length
  insights.push(`Procrastination appeared in ${procrastinationThisMonth} reflections this month.`)

  const activityInsight = buildActivityHitRateInsight(allLogs)
  if (activityInsight) {
    insights.push(activityInsight)
  }

  const wakeUpInsight = buildLateWakeUpInsight(allLogs)
  if (wakeUpInsight) {
    insights.push(wakeUpInsight)
  }

  const flaggedCategory = mostCommonCategoryForLogs(filteredLogs.filter(isLogFlagged))
  if (flaggedCategory) {
    insights.push(`Flagged days most often included the category: ${flaggedCategory}.`)
  }

  return insights
}

function buildActivityHitRateInsight(logs: StudyLogReflection[]) {
  const candidates = (['gym', 'basketball', 'coding_ai'] as ValidActivity[])
    .map((activity) => {
      const activityLogs = logs.filter((log) => log.valid_activity === activity)
      const otherLogs = logs.filter((log) => log.valid_activity !== activity)
      return {
        activity,
        activityRate: getHitRate(activityLogs),
        otherRate: getHitRate(otherLogs),
        sampleSize: activityLogs.length,
      }
    })
    .filter((item) => item.sampleSize > 0 && item.activityRate !== null && item.otherRate !== null)
    .sort((a, b) => (b.activityRate ?? 0) - (b.otherRate ?? 0) - ((a.activityRate ?? 0) - (a.otherRate ?? 0)))

  const best = candidates[0]
  if (!best || best.activityRate === null || best.otherRate === null || best.activityRate <= best.otherRate) {
    return null
  }

  return `${activityLabels[best.activity]} days had a higher target-hit rate than non-${activityLabels[best.activity].toLocaleLowerCase()} days.`
}

function buildLateWakeUpInsight(logs: StudyLogReflection[]) {
  const lateWakeUpLogs = logs.filter((log) => log.wake_up_flag)
  const regularWakeUpLogs = logs.filter((log) => !log.wake_up_flag)
  const lateAverage = average(lateWakeUpLogs.map((log) => log.blocks_completed))
  const regularAverage = average(regularWakeUpLogs.map((log) => log.blocks_completed))

  if (lateAverage === null || regularAverage === null || lateAverage >= regularAverage) {
    return null
  }

  return `Late wake-up days averaged ${roundToOneDecimal(regularAverage - lateAverage)} fewer study blocks.`
}

function normalizeReflectionRows(rows: unknown[]): StudyLogReflection[] {
  return rows
    .map((row) => row as StudyLogReflection)
    .filter((row) => Boolean(row.reflection_text?.trim()) || (row.reflection_category?.length ?? 0) > 0)
}

function countValues(values: string[]) {
  const counts = new Map<string, number>()
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1))

  return Array.from(counts, ([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}

function countByPeriod(logs: StudyLogReflection[], period: 'week' | 'month') {
  const counts = new Map<string, number>()

  logs.forEach((log) => {
    const date = parseISO(log.date)
    const periodStart = period === 'week' ? startOfWeek(date, { weekStartsOn: 1 }) : startOfMonth(date)
    const label = period === 'week' ? format(periodStart, 'd MMM') : format(periodStart, 'MMM yyyy')
    const categoryCount = log.reflection_category?.length ?? 0

    if (categoryCount > 0) {
      counts.set(label, (counts.get(label) ?? 0) + categoryCount)
    }
  })

  return Array.from(counts, ([label, count]) => ({ label, count })).reverse()
}

function mostCommonCategoryForLogs(logs: StudyLogReflection[]) {
  return countValues(logs.flatMap((log) => log.reflection_category ?? []))[0]?.name ?? null
}

function getHitRate(logs: StudyLogReflection[]) {
  if (logs.length === 0) {
    return null
  }

  return logs.filter((log) => log.baseline_hit).length / logs.length
}

function average(values: number[]) {
  if (values.length === 0) {
    return null
  }

  return values.reduce((total, value) => total + value, 0) / values.length
}

function roundToOneDecimal(value: number) {
  return Math.round(value * 10) / 10
}

function isCurrentMonth(date: string) {
  return format(parseISO(date), 'yyyy-MM') === format(new Date(), 'yyyy-MM')
}

function isLogFlagged(log: StudyLogReflection) {
  return log.baseline_flag || log.wake_up_flag
}

function formatDateLabel(date: string) {
  return format(parseISO(date), 'd MMM yyyy')
}
