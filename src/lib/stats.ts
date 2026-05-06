import {
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import type { ValidActivity } from '@/lib/study-calc'

export type DashboardStudyLog = {
  id: string
  date: string
  day_auto: string
  baseline_hit: boolean
  baseline_flag: boolean
  wake_up_flag: boolean
  valid_activity: ValidActivity | null
  valid_activity_used: boolean
  hindi_school_attended: boolean
  blocks_completed: number
  baseline_study_blocks: number
  adjusted_baseline: number
  flag_reason: string[] | null
}

export type HeatmapStatus = 'no-log' | 'hit' | 'adjusted-hit' | 'flagged'

export type CalendarHeatmapDay = {
  date: string
  dayNumber: string
  inMonth: boolean
  status: HeatmapStatus
  log: DashboardStudyLog | null
}

export type StreakStats = {
  currentStreak: number
  longestStreak: number
  targetHitDays: DashboardStudyLog[]
}

export type WeekHitStats = {
  weekStart: string
  weekLabel: string
  loggedDays: number
  hitDays: number
  hitRate: number
}

export type ActivityAdjustedStats = Record<ValidActivity | 'hindi_school', number>

export type ConsistencyStats = {
  totalDays: number
  loggedDays: number
  missedDays: number
  consistencyRate: number
  monthLabel: string
}

const ACTIVITY_REDUCTION: Record<ValidActivity, number> = {
  basketball: 1,
  gym: 1,
  coding_ai: 1,
}

const HINDI_SCHOOL_REDUCTION = 3

export function buildCalendarHeatmap(logs: DashboardStudyLog[], monthDate: Date): CalendarHeatmapDay[] {
  const logByDate = mapLogsByDate(logs)
  const monthStart = startOfMonth(monthDate)
  const monthEnd = endOfMonth(monthDate)
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 })
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 })

  return eachDayOfInterval({ start: gridStart, end: gridEnd }).map((date) => {
    const dateKey = format(date, 'yyyy-MM-dd')
    const log = logByDate.get(dateKey) ?? null

    return {
      date: dateKey,
      dayNumber: format(date, 'd'),
      inMonth: date >= monthStart && date <= monthEnd,
      status: getHeatmapStatus(log),
      log,
    }
  })
}

export function getStreakStats(logs: DashboardStudyLog[]): StreakStats {
  const sortedLogs = sortLogsAscending(logs)
  const targetHitDays = sortedLogs.filter((log) => log.baseline_hit)

  return {
    currentStreak: getCurrentTargetHitStreak(sortedLogs),
    longestStreak: getLongestTargetHitStreak(targetHitDays),
    targetHitDays,
  }
}

export function getWeeklyHitStats(logs: DashboardStudyLog[]) {
  const weeks = new Map<string, WeekHitStats>()

  logs.forEach((log) => {
    const weekStartDate = startOfWeek(parseISO(log.date), { weekStartsOn: 1 })
    const weekStart = format(weekStartDate, 'yyyy-MM-dd')
    const existing = weeks.get(weekStart)
    const next = existing ?? {
      weekStart,
      weekLabel: `Week of ${format(weekStartDate, 'd MMM')}`,
      loggedDays: 0,
      hitDays: 0,
      hitRate: 0,
    }

    next.loggedDays += 1
    next.hitDays += log.baseline_hit ? 1 : 0
    next.hitRate = next.hitDays / next.loggedDays
    weeks.set(weekStart, next)
  })

  const eligibleWeeks = Array.from(weeks.values())
    .filter((week) => week.loggedDays >= 2)
    .sort((a, b) => a.weekStart.localeCompare(b.weekStart))

  return {
    weeks: eligibleWeeks,
    bestWeek: [...eligibleWeeks].sort((a, b) => b.hitRate - a.hitRate || b.loggedDays - a.loggedDays)[0] ?? null,
    worstWeek: [...eligibleWeeks].sort((a, b) => a.hitRate - b.hitRate || b.loggedDays - a.loggedDays)[0] ?? null,
  }
}

export function getActivityAdjustedStats(logs: DashboardStudyLog[]): ActivityAdjustedStats {
  return logs.reduce<ActivityAdjustedStats>(
    (stats, log) => {
      if (isSavedByActivity(log, 'basketball')) {
        stats.basketball += 1
      }

      if (isSavedByActivity(log, 'gym')) {
        stats.gym += 1
      }

      if (isSavedByActivity(log, 'coding_ai')) {
        stats.coding_ai += 1
      }

      if (isSavedByHindiSchool(log)) {
        stats.hindi_school += 1
      }

      return stats
    },
    {
      basketball: 0,
      gym: 0,
      coding_ai: 0,
      hindi_school: 0,
    },
  )
}

export function getConsistencyStats(
  logs: DashboardStudyLog[],
  monthDate: Date,
  todayDate: string,
): ConsistencyStats {
  const monthStart = startOfMonth(monthDate)
  const monthEnd = endOfMonth(monthDate)
  const today = parseISO(todayDate)

  if (monthStart > today) {
    return {
      totalDays: 0,
      loggedDays: 0,
      missedDays: 0,
      consistencyRate: 0,
      monthLabel: format(monthDate, 'MMMM yyyy'),
    }
  }

  const lastCountedDay = monthEnd < today ? monthEnd : today
  const logByDate = mapLogsByDate(logs)
  const countedDays = eachDayOfInterval({ start: monthStart, end: lastCountedDay })
  const loggedDays = countedDays.filter((date) => logByDate.has(format(date, 'yyyy-MM-dd'))).length
  const totalDays = countedDays.length

  return {
    totalDays,
    loggedDays,
    missedDays: totalDays - loggedDays,
    consistencyRate: totalDays > 0 ? loggedDays / totalDays : 0,
    monthLabel: format(monthDate, 'MMMM yyyy'),
  }
}

export function getHeatmapStatus(log: DashboardStudyLog | null): HeatmapStatus {
  if (!log) {
    return 'no-log'
  }

  if (isLogFlagged(log)) {
    return 'flagged'
  }

  if (isHitAfterAdjustment(log)) {
    return 'adjusted-hit'
  }

  return 'hit'
}

export function isLogFlagged(log: DashboardStudyLog) {
  return log.baseline_flag || log.wake_up_flag
}

export function isHitAfterAdjustment(log: DashboardStudyLog) {
  return log.baseline_hit && log.blocks_completed < log.baseline_study_blocks
}

function getCurrentTargetHitStreak(sortedLogs: DashboardStudyLog[]) {
  const latestLog = sortedLogs.at(-1)

  if (!latestLog?.baseline_hit) {
    return 0
  }

  let streak = 1
  let previousDate = parseISO(latestLog.date)

  for (let index = sortedLogs.length - 2; index >= 0; index -= 1) {
    const log = sortedLogs[index]
    const logDate = parseISO(log.date)

    if (!log.baseline_hit || differenceInCalendarDays(previousDate, logDate) !== 1) {
      break
    }

    streak += 1
    previousDate = logDate
  }

  return streak
}

function getLongestTargetHitStreak(targetHitDays: DashboardStudyLog[]) {
  if (targetHitDays.length === 0) {
    return 0
  }

  let longest = 1
  let current = 1

  for (let index = 1; index < targetHitDays.length; index += 1) {
    const previousDate = parseISO(targetHitDays[index - 1].date)
    const currentDate = parseISO(targetHitDays[index].date)

    if (differenceInCalendarDays(currentDate, previousDate) === 1) {
      current += 1
    } else {
      current = 1
    }

    longest = Math.max(longest, current)
  }

  return longest
}

function isSavedByActivity(log: DashboardStudyLog, activity: ValidActivity) {
  return (
    log.valid_activity === activity &&
    log.valid_activity_used &&
    log.baseline_hit &&
    log.blocks_completed < log.adjusted_baseline + ACTIVITY_REDUCTION[activity]
  )
}

function isSavedByHindiSchool(log: DashboardStudyLog) {
  return (
    log.hindi_school_attended &&
    log.baseline_hit &&
    log.blocks_completed < log.adjusted_baseline + HINDI_SCHOOL_REDUCTION
  )
}

function sortLogsAscending(logs: DashboardStudyLog[]) {
  return [...mapLogsByDate(logs).values()].sort((a, b) => a.date.localeCompare(b.date))
}

function mapLogsByDate(logs: DashboardStudyLog[]) {
  const logByDate = new Map<string, DashboardStudyLog>()

  logs.forEach((log) => {
    logByDate.set(log.date, log)
  })

  return logByDate
}
