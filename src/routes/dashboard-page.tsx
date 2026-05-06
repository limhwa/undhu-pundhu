import { useEffect, useMemo, useState } from 'react'
import { addMonths, format, parseISO, startOfMonth } from 'date-fns'
import { BarChart3, CalendarDays, ChevronLeft, ChevronRight, Flame, Target, Trophy } from 'lucide-react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { useAuth } from '@/components/auth/auth-context'
import { PageHeader } from '@/components/study/page-header'
import { StatCard } from '@/components/study/stat-card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { supabase } from '@/lib/supabase'
import {
  buildCalendarHeatmap,
  getActivityAdjustedStats,
  getConsistencyStats,
  getStreakStats,
  getWeeklyHitStats,
  isHitAfterAdjustment,
  isLogFlagged,
  type CalendarHeatmapDay,
  type ConsistencyStats,
  type DashboardStudyLog,
  type HeatmapStatus,
} from '@/lib/stats'
import { getSingaporeDateInputValue } from '@/lib/timezone'
import { getSupabaseErrorMessage } from '@/lib/app-errors'
import { cn } from '@/lib/utils'

const weekDayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const activityLabels = {
  basketball: 'Basketball',
  gym: 'Gym',
  coding_ai: 'Coding / AI learning',
  hindi_school: 'Hindi school',
}

const consistencyColors = {
  logged: 'var(--chart-1)',
  missed: 'var(--muted)',
}

export function DashboardPage() {
  const { user } = useAuth()
  const [logs, setLogs] = useState<DashboardStudyLog[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [monthDate, setMonthDate] = useState(() => startOfMonth(parseISO(getSingaporeDateInputValue())))
  const [selectedDate, setSelectedDate] = useState<string | null>(getSingaporeDateInputValue())

  useEffect(() => {
    let isMounted = true

    async function loadLogs() {
      if (!supabase || !user) {
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      setErrorMessage(null)

      const { data, error } = await supabase
        .from('study_logs')
        .select(
          'id, date, day_auto, baseline_hit, baseline_flag, wake_up_flag, valid_activity, valid_activity_used, hindi_school_attended, blocks_completed, baseline_study_blocks, adjusted_baseline, flag_reason',
        )
        .eq('user_id', user.id)
        .order('date', { ascending: true })

      if (!isMounted) {
        return
      }

      if (error) {
        setErrorMessage(getSupabaseErrorMessage(error))
        setLogs([])
      } else {
        setLogs(normalizeDashboardRows(data ?? []))
      }

      setIsLoading(false)
    }

    void loadLogs()

    return () => {
      isMounted = false
    }
  }, [user])

  const heatmapDays = useMemo(() => buildCalendarHeatmap(logs, monthDate), [logs, monthDate])
  const selectedDay = useMemo(
    () => heatmapDays.find((day) => day.date === selectedDate) ?? heatmapDays.find((day) => day.log) ?? heatmapDays[0],
    [heatmapDays, selectedDate],
  )
  const streakStats = useMemo(() => getStreakStats(logs), [logs])
  const weeklyStats = useMemo(() => getWeeklyHitStats(logs), [logs])
  const activityStats = useMemo(() => getActivityAdjustedStats(logs), [logs])
  const consistencyStats = useMemo(
    () => getConsistencyStats(logs, monthDate, getSingaporeDateInputValue()),
    [logs, monthDate],
  )
  const loggedDays = logs.length
  const hitDays = logs.filter((log) => log.baseline_hit).length
  const flaggedDays = logs.filter(isLogFlagged).length
  const adjustedHitDays = logs.filter(isHitAfterAdjustment).length

  function changeMonth(monthOffset: number) {
    const nextMonth = startOfMonth(addMonths(monthDate, monthOffset))
    setMonthDate(nextMonth)
    setSelectedDate(format(nextMonth, 'yyyy-MM-dd'))
  }

  return (
    <section className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Track target hits, adjustment patterns, streaks, and flagged days from your saved study logs."
        action={
          <Badge variant="outline" className="w-fit rounded-md">
            <CalendarDays className="size-3" aria-hidden="true" />
            {loggedDays} logged days
          </Badge>
        }
      />

      {errorMessage ? (
        <Card className="rounded-lg border-destructive/30 bg-destructive/10">
          <CardContent className="py-4 text-sm text-destructive">{errorMessage}</CardContent>
        </Card>
      ) : null}

      {!errorMessage && isLoading ? (
        <Card className="rounded-lg">
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Loading your dashboard...
          </CardContent>
        </Card>
      ) : null}

      {!errorMessage && !isLoading && logs.length === 0 ? (
        <Card className="rounded-lg border-primary/20 bg-primary/5">
          <CardContent className="py-8 text-center">
            <p className="font-medium">No study logs yet.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Save your first weekday or weekend log and this dashboard will start tracking streaks, weeks, and adjustments.
            </p>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Target hit days" value={String(hitDays)} detail={`${loggedDays} total logged days`} icon={Target} />
        <StatCard title="Current streak" value={`${streakStats.currentStreak}`} detail="Ending at latest logged day" icon={Flame} />
        <StatCard title="Longest streak" value={`${streakStats.longestStreak}`} detail="Consecutive target-hit days" icon={Trophy} />
        <StatCard title="Adjusted saves" value={`${adjustedHitDays}`} detail={`${flaggedDays} flagged days`} icon={BarChart3} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,380px)]">
        <Card className="rounded-lg">
          <CardHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle>Monthly calendar heatmap</CardTitle>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="icon" aria-label="Previous month" onClick={() => changeMonth(-1)}>
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </Button>
                <div className="min-w-32 text-center text-sm font-medium">{format(monthDate, 'MMMM yyyy')}</div>
                <Button type="button" variant="outline" size="icon" aria-label="Next month" onClick={() => changeMonth(1)}>
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
              {weekDayLabels.map((day) => (
                <div key={day}>{day}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {heatmapDays.map((day) => (
                <button
                  key={day.date}
                  type="button"
                  title={getDayTitle(day)}
                  className={cn(
                    'aspect-square rounded-md border text-xs font-medium transition hover:ring-2 hover:ring-ring/40',
                    getHeatmapClass(day.status),
                    !day.inMonth && 'opacity-35',
                    selectedDay?.date === day.date && 'ring-2 ring-ring',
                  )}
                  onClick={() => setSelectedDate(day.date)}
                >
                  {day.dayNumber}
                </button>
              ))}
            </div>
            <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-4">
              <LegendDot className="bg-green-500" label="Hit without adjustment" />
              <LegendDot className="bg-yellow-400" label="Hit after adjustment" />
              <LegendDot className="bg-destructive" label="Flagged" />
              <LegendDot className="bg-muted" label="No log" />
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4">
          <SelectedDayCard day={selectedDay} isLoading={isLoading} />
          <ConsistencyPieCard stats={consistencyStats} isLoading={isLoading} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <StreakPanel streakStats={streakStats} />
        <BestWorstWeekPanel bestWeek={weeklyStats.bestWeek} worstWeek={weeklyStats.worstWeek} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <TargetHitDaysPanel logs={streakStats.targetHitDays} />
        <ActivityAdjustedPanel stats={activityStats} />
      </div>
    </section>
  )
}

function ConsistencyPieCard({ stats, isLoading }: { stats: ConsistencyStats; isLoading: boolean }) {
  const data = [
    { name: 'Showed up', value: stats.loggedDays, fill: consistencyColors.logged },
    { name: "Didn't show", value: stats.missedDays, fill: consistencyColors.missed },
  ].filter((item) => item.value > 0)
  const rate = Math.round(stats.consistencyRate * 100)

  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle>Consistency</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading consistency...</p>
        ) : stats.totalDays > 0 ? (
          <>
            <div className="relative h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip
                    cursor={false}
                    contentStyle={{
                      background: 'var(--popover)',
                      border: '1px solid var(--border)',
                      borderRadius: '8px',
                      color: 'var(--popover-foreground)',
                    }}
                  />
                  <Pie
                    data={data}
                    dataKey="value"
                    innerRadius={54}
                    nameKey="name"
                    outerRadius={82}
                    paddingAngle={data.length > 1 ? 3 : 0}
                    stroke="var(--background)"
                    strokeWidth={3}
                  >
                    {data.map((item) => (
                      <Cell key={item.name} fill={item.fill} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-center">
                <div>
                  <p className="text-2xl font-semibold">{rate}%</p>
                  <p className="text-xs text-muted-foreground">show-up rate</p>
                </div>
              </div>
            </div>

            <div className="grid gap-2 text-sm">
              <MetricRow label="Showed up" value={`${stats.loggedDays} days`} />
              <MetricRow label="Didn't show" value={`${stats.missedDays} days`} />
              <MetricRow label="Counted days" value={`${stats.totalDays} in ${stats.monthLabel}`} />
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">No counted days for this month yet.</p>
        )}
      </CardContent>
    </Card>
  )
}

function SelectedDayCard({ day, isLoading }: { day?: CalendarHeatmapDay; isLoading: boolean }) {
  const log = day?.log ?? null

  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle>Day details</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading logs...</p>
        ) : day && log ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="rounded-md">
                {format(parseISO(day.date), 'd MMM yyyy')}
              </Badge>
              <Badge variant={isLogFlagged(log) ? 'destructive' : 'secondary'} className="rounded-md">
                {getStatusLabel(day.status)}
              </Badge>
            </div>
            <div className="grid gap-2 text-sm">
              <MetricRow label="Blocks completed" value={String(log.blocks_completed)} />
              <MetricRow label="Adjusted baseline" value={String(log.adjusted_baseline)} />
              <MetricRow label="Activity" value={log.valid_activity ? activityLabels[log.valid_activity] : 'None'} />
            </div>
            <Separator />
            <div className="space-y-2">
              <p className="text-sm font-medium">Flags</p>
              {log.flag_reason?.length ? (
                <div className="flex flex-wrap gap-2">
                  {log.flag_reason.map((reason) => (
                    <Badge key={reason} variant="destructive" className="rounded-md">
                      {reason}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No flags.</p>
              )}
            </div>
          </>
        ) : day ? (
          <div className="space-y-2">
            <Badge variant="outline" className="rounded-md">
              {format(parseISO(day.date), 'd MMM yyyy')}
            </Badge>
            <p className="text-sm text-muted-foreground">No log for this day.</p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No calendar day selected.</p>
        )}
      </CardContent>
    </Card>
  )
}

function StreakPanel({ streakStats }: { streakStats: ReturnType<typeof getStreakStats> }) {
  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle>Streak panel</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <MetricRow label="Current target-hit streak" value={String(streakStats.currentStreak)} />
          <MetricRow label="Longest target-hit streak" value={String(streakStats.longestStreak)} />
        </div>
        <Separator />
        <div className="space-y-2">
          <p className="text-sm font-medium">All target-hit days</p>
          {streakStats.targetHitDays.length > 0 ? (
            <div className="flex max-h-36 flex-wrap gap-2 overflow-y-auto">
              {[...streakStats.targetHitDays].reverse().map((log) => (
                <Badge key={log.id} variant="outline" className="rounded-md">
                  {format(parseISO(log.date), 'd MMM')}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No target-hit days yet.</p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function BestWorstWeekPanel({
  bestWeek,
  worstWeek,
}: {
  bestWeek: ReturnType<typeof getWeeklyHitStats>['bestWeek']
  worstWeek: ReturnType<typeof getWeeklyHitStats>['worstWeek']
}) {
  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle>Best / worst week</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        <WeekSummary label="Best week" week={bestWeek} />
        <WeekSummary label="Worst week" week={worstWeek} />
      </CardContent>
    </Card>
  )
}

function WeekSummary({ label, week }: { label: string; week: ReturnType<typeof getWeeklyHitStats>['bestWeek'] }) {
  return (
    <div className="rounded-lg border bg-muted/30 p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">{label}</p>
          <p className="mt-1 text-sm text-muted-foreground">{week?.weekLabel ?? 'Need at least 2 logged days in a week'}</p>
        </div>
        {week ? (
          <Badge variant="outline" className="rounded-md">
            {Math.round(week.hitRate * 100)}%
          </Badge>
        ) : null}
      </div>
      {week ? (
        <p className="mt-2 text-sm text-muted-foreground">
          {week.hitDays} hit days / {week.loggedDays} logged days
        </p>
      ) : null}
    </div>
  )
}

function TargetHitDaysPanel({ logs }: { logs: DashboardStudyLog[] }) {
  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle>Target-hit days list</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {logs.length > 0 ? (
          [...logs].reverse().map((log) => (
            <div key={log.id} className="flex items-center justify-between gap-3 rounded-lg border bg-muted/30 p-3 text-sm">
              <div>
                <p className="font-medium">{format(parseISO(log.date), 'd MMM yyyy')}</p>
                <p className="text-muted-foreground">{log.day_auto}</p>
              </div>
              <Badge variant={isHitAfterAdjustment(log) ? 'secondary' : 'outline'} className="rounded-md">
                {isHitAfterAdjustment(log) ? 'Adjusted hit' : 'Clean hit'}
              </Badge>
            </div>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">No target-hit days yet.</p>
        )}
      </CardContent>
    </Card>
  )
}

function ActivityAdjustedPanel({ stats }: { stats: Record<keyof typeof activityLabels, number> }) {
  const max = Math.max(1, ...Object.values(stats))

  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle>Activity-adjusted success</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {(Object.keys(activityLabels) as Array<keyof typeof activityLabels>).map((activity) => (
          <div key={activity} className="space-y-2">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="font-medium">{activityLabels[activity]}</span>
              <span className="text-muted-foreground">{stats[activity]} saved days</span>
            </div>
            <div className="h-2 rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round((stats[activity] / max) * 100)}%` }} />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function MetricRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md bg-muted/40 px-3 py-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  )
}

function LegendDot({ className, label }: { className: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className={cn('size-3 rounded-sm border', className)} />
      <span>{label}</span>
    </div>
  )
}

function getHeatmapClass(status: HeatmapStatus) {
  switch (status) {
    case 'hit':
      return 'border-green-600/30 bg-green-500 text-white'
    case 'adjusted-hit':
      return 'border-yellow-600/30 bg-yellow-400 text-yellow-950'
    case 'flagged':
      return 'border-destructive/30 bg-destructive text-white'
    case 'no-log':
      return 'border-border bg-muted text-muted-foreground'
  }
}

function getStatusLabel(status: HeatmapStatus) {
  switch (status) {
    case 'hit':
      return 'Target hit'
    case 'adjusted-hit':
      return 'Hit after adjustment'
    case 'flagged':
      return 'Flagged'
    case 'no-log':
      return 'No log'
  }
}

function getDayTitle(day: CalendarHeatmapDay) {
  if (!day.log) {
    return `${day.date}: no log`
  }

  return `${day.date}: ${day.log.blocks_completed}/${day.log.adjusted_baseline} blocks, ${getStatusLabel(day.status)}`
}

function normalizeDashboardRows(rows: unknown[]): DashboardStudyLog[] {
  return rows.map((row) => row as DashboardStudyLog)
}
