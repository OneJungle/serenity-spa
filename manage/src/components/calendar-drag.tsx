'use client'

import { createContext, useContext, useRef, useState, type CSSProperties, type MutableRefObject, type ReactNode } from 'react'
import {
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  MouseSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
} from '@dnd-kit/core'
import { snapToSlot } from '@/lib/move'
import { staffTint } from '@/lib/staff-tint'
import type { Booking, BookingStatus } from '@/lib/types'

const DragClickContext = createContext<MutableRefObject<boolean> | null>(null)

const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args)
  return hits.length > 0 ? hits : rectIntersection(args)
}

function overlayClass(status: BookingStatus) {
  if (status === 'pending') return 'border border-amber-400 bg-amber-50 text-amber-950'
  if (status === 'confirmed') return 'border border-emerald-600/40 bg-emerald-50 text-emerald-950'
  if (status === 'cancelled') return 'border border-neutral-300 bg-neutral-100 text-neutral-500'
  return 'border border-sage/20 bg-white text-cream-muted'
}

export function CalendarDnd({
  bookings,
  enabled,
  onDrop,
  onDragging,
  children,
}: {
  bookings: Booking[]
  enabled: boolean
  onDrop: (input: { bookingId: string; dropId: string; minutes: number }) => void
  onDragging: (active: boolean) => void
  children: ReactNode
}) {
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 8 } }))
  const [activeId, setActiveId] = useState<string | null>(null)
  const consumedClick = useRef(false)
  const active = bookings.find((booking) => booking.id === activeId) ?? null

  function finish(event: DragEndEvent | null) {
    consumedClick.current = true
    setActiveId(null)
    onDragging(false)
    window.setTimeout(() => {
      consumedClick.current = false
    }, 500)
    if (!event?.over) return
    const translated = event.active.rect.current.translated
    const initial = event.active.rect.current.initial
    const top = translated?.top ?? (initial ? initial.top + event.delta.y : null)
    if (top == null) return
    onDrop({
      bookingId: String(event.active.id),
      dropId: String(event.over.id),
      minutes: snapToSlot(event.over.rect.top, top),
    })
  }

  return (
    <DragClickContext.Provider value={consumedClick}>
      <DndContext
        sensors={sensors}
        collisionDetection={collision}
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
        onDragStart={(event) => {
          if (!enabled) return
          setActiveId(String(event.active.id))
          onDragging(true)
        }}
        onDragCancel={() => finish(null)}
        onDragEnd={(event) => finish(enabled ? event : null)}
      >
        {children}
        {activeId ? (
          <DragOverlay
            dropAnimation={null}
            className="pointer-events-none"
            style={{ zIndex: 60, pointerEvents: 'none', maxWidth: 180, maxHeight: 96 }}
          >
            {active ? (
              <div className={`pointer-events-none relative w-36 overflow-hidden rounded-xl py-1 pl-2.5 pr-2 text-left text-[11px] leading-tight shadow-sm ${overlayClass(active.status)}`}>
              <span className="absolute inset-y-0 left-0 w-[3px]" style={{ backgroundColor: staffTint(active.staff_id) }} />
              <p className="truncate font-medium">{active.guest_name}</p>
              <p className="truncate font-normal text-cream-muted">{active.service_name}</p>
            </div>
            ) : null}
          </DragOverlay>
        ) : null}
      </DndContext>
    </DragClickContext.Provider>
  )
}

export function DropColumn({ id, style, children }: { id: string; style: CSSProperties; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id })
  return (
    <div ref={setNodeRef} className={`relative ${isOver ? 'bg-bronze-500/10' : ''}`} style={style} data-drop={id}>
      {children}
    </div>
  )
}

export function DragCard({
  id,
  disabled,
  className,
  style,
  title,
  onClick,
  onMenu,
  children,
}: {
  id: string
  disabled: boolean
  className: string
  style: CSSProperties
  title: string
  onClick: () => void
  onMenu?: (point: { x: number; y: number }) => void
  children: ReactNode
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id, disabled })
  const consumedClick = useContext(DragClickContext)
  const pointerKind = useRef<'mouse' | 'touch' | 'pen'>('mouse')
  const hold = useRef<number | null>(null)
  const holdAt = useRef<{ x: number; y: number } | null>(null)

  function clearHold() {
    if (hold.current != null) window.clearTimeout(hold.current)
    hold.current = null
  }

  return (
    <button
      ref={setNodeRef}
      type="button"
      title={title}
      className={`${className} ${disabled ? '' : 'cursor-grab touch-none active:cursor-grabbing'} ${isDragging ? 'opacity-40' : ''}`}
      style={{ ...style, WebkitTouchCallout: 'none' }}
      {...(disabled ? {} : attributes)}
      {...(disabled ? {} : listeners)}
      onPointerDown={(event) => {
        pointerKind.current = event.pointerType === 'touch' ? 'touch' : event.pointerType === 'pen' ? 'pen' : 'mouse'
        if (!disabled) listeners?.onPointerDown?.(event)
        if (!onMenu || pointerKind.current !== 'touch') return
        holdAt.current = { x: event.clientX, y: event.clientY }
        clearHold()
        const point = holdAt.current
        hold.current = window.setTimeout(() => {
          if (consumedClick) consumedClick.current = true
          onMenu(point)
        }, 1000)
      }}
      onPointerMove={(event) => {
        const start = holdAt.current
        if (!start) return
        if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 12) clearHold()
        if (!disabled) listeners?.onPointerMove?.(event)
      }}
      onPointerUp={(event) => {
        clearHold()
        if (!disabled) listeners?.onPointerUp?.(event)
      }}
      onPointerCancel={(event) => {
        clearHold()
        if (!disabled) listeners?.onPointerCancel?.(event)
      }}
      onContextMenu={(event) => {
        if (!onMenu) return
        event.preventDefault()
        event.stopPropagation()
        if (pointerKind.current === 'touch') return
        onMenu({ x: event.clientX, y: event.clientY })
      }}
      onClick={(event) => {
        if (consumedClick?.current) {
          consumedClick.current = false
          event.preventDefault()
          event.stopPropagation()
          return
        }
        onClick()
      }}
    >
      {children}
    </button>
  )
}
