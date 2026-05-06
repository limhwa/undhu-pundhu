import { formatInTimeZone } from 'date-fns-tz'

export const APP_TIME_ZONE = 'Asia/Singapore'
export const APP_TIME_ZONE_LABEL = 'Asia/Singapore (SGT)'

export function formatSingaporeDateTime(date: Date | string, pattern = 'd MMM yyyy, h:mm a') {
  return `${formatInTimeZone(date, APP_TIME_ZONE, pattern)} SGT`
}

export function getSingaporeDateInputValue(date = new Date()) {
  return formatInTimeZone(date, APP_TIME_ZONE, 'yyyy-MM-dd')
}

export function getSingaporeTimeInputValue(date = new Date()) {
  return formatInTimeZone(date, APP_TIME_ZONE, 'HH:mm')
}
