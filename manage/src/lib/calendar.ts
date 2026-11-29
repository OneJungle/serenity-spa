/** Visible board. Booking rules still use shop hours in time.ts (12:00–22:00). */
export const SLOT_MIN = 30
export const ROW_PX = 36
export const VIEW_START = 9 * 60
export const VIEW_END = 22 * 60
export const GRID_PX = ((VIEW_END - VIEW_START) / SLOT_MIN) * ROW_PX

export function minutesToY(minutes: number): number {
  return ((minutes - VIEW_START) / SLOT_MIN) * ROW_PX
}

export type Span = { id: string; start: number; end: number }

export type Laned<T> = T & { lane: number; lanes: number }

export function assignLanes<T extends Span>(items: T[]): Laned<T>[] {
  const sorted = [...items].sort((a, b) => a.start - b.start || a.end - b.end)
  const laneEnds: number[] = []
  const placed: Laned<T>[] = []

  for (const item of sorted) {
    let lane = laneEnds.findIndex((end) => end <= item.start)
    if (lane === -1) {
      lane = laneEnds.length
      laneEnds.push(item.end)
    } else {
      laneEnds[lane] = item.end
    }
    placed.push({ ...item, lane, lanes: 1 })
  }

  for (const item of placed) {
    let maxLane = item.lane
    for (const other of placed) {
      if (item.start < other.end && other.start < item.end) {
        maxLane = Math.max(maxLane, other.lane)
      }
    }
    item.lanes = maxLane + 1
  }

  return placed
}
