import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import clsx from 'clsx'
import { Calendar, DollarSign, Loader2, MapPin, Plus, RefreshCw } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import ApplicationModal from '../components/ApplicationModal'
import { api } from '../lib/api'
import { errorMessage, formatSalary, relativeDays, scoreColor, skillLabel } from '../lib/format'
import { STATUSES, type Application, type Resume, type Status } from '../lib/types'

const COLUMN_ACCENT: Record<Status, string> = {
  saved: 'border-t-slate-400',
  applied: 'border-t-indigo-400',
  hr_interview: 'border-t-sky-400',
  technical: 'border-t-purple-400',
  offer: 'border-t-emerald-400',
  rejected: 'border-t-rose-400',
}

function isStatus(id: string): id is Status {
  return (STATUSES as string[]).includes(id)
}

function groupByStatus(apps: Application[]): Record<Status, Application[]> {
  const groups: Record<Status, Application[]> = {
    saved: [],
    applied: [],
    hr_interview: [],
    technical: [],
    offer: [],
    rejected: [],
  }
  for (const app of apps) {
    groups[app.status].push(app)
  }
  for (const status of STATUSES) {
    groups[status].sort((a, b) => a.position_index - b.position_index)
  }
  return groups
}

function CardContent({ app, overlay = false }: { app: Application; overlay?: boolean }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.resolvedLanguage ?? 'es'
  const salary = formatSalary(app.salary_min, app.salary_max, app.currency, lang)
  const scoreStyle = scoreColor(app.match_score)

  return (
    <div
      className={clsx(
        'rounded-xl border border-white/10 bg-slate-900/95 p-3.5 text-left transition',
        overlay
          ? 'rotate-1 border-indigo-400/60 shadow-2xl shadow-indigo-500/20'
          : 'hover:border-indigo-400/40 hover:bg-slate-900',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-white">{app.company}</p>
          <p className="truncate text-xs text-slate-300">{app.role}</p>
        </div>
        {app.match_score != null && (
          <span
            className={clsx(
              'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold',
              scoreStyle.bg,
              scoreStyle.text,
            )}
          >
            {app.match_score}%
          </span>
        )}
      </div>

      <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-400">
        {app.location && (
          <span className="inline-flex items-center gap-1 truncate">
            <MapPin className="h-3 w-3 shrink-0" />
            {app.location}
          </span>
        )}
        {salary && (
          <span className="inline-flex items-center gap-0.5 text-emerald-300/90">
            <DollarSign className="h-3 w-3 shrink-0" />
            {salary}
          </span>
        )}
        {app.applied_at && (
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3 w-3 shrink-0" />
            {relativeDays(app.applied_at, lang)}
          </span>
        )}
      </div>

      {app.job_skills.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1">
          {app.job_skills.slice(0, 3).map((skill) => (
            <span
              key={skill}
              className="rounded-md bg-white/5 px-1.5 py-0.5 text-[10px] font-medium text-slate-300"
            >
              {skillLabel(skill, t)}
            </span>
          ))}
          {app.job_skills.length > 3 && (
            <span className="rounded-md bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-500">
              +{app.job_skills.length - 3}
            </span>
          )}
        </div>
      )}
    </div>
  )
}

function SortableCard({ app, onOpen }: { app: Application; onOpen: (app: Application) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: app.id,
  })

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
      onClick={() => onOpen(app)}
      className={clsx('cursor-grab active:cursor-grabbing', isDragging && 'opacity-30')}
    >
      <CardContent app={app} />
    </div>
  )
}

function KanbanColumn({
  status,
  items,
  onOpen,
}: {
  status: Status
  items: Application[]
  onOpen: (app: Application) => void
}) {
  const { t } = useTranslation()
  const { setNodeRef, isOver } = useDroppable({ id: status })

  return (
    <div
      ref={setNodeRef}
      className={clsx(
        'flex w-72 shrink-0 flex-col rounded-2xl border border-white/10 border-t-2 bg-slate-950/60 p-3 transition',
        COLUMN_ACCENT[status],
        isOver && 'border-indigo-400/50 bg-indigo-500/5',
      )}
    >
      <div className="mb-3 flex items-center justify-between px-1">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
          {t(`status.${status}`)}
        </h3>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs font-semibold text-slate-300">
          {items.length}
        </span>
      </div>

      <SortableContext items={items.map((a) => a.id)} strategy={verticalListSortingStrategy}>
        <div className="flex min-h-[140px] flex-1 flex-col gap-2.5">
          {items.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-white/10 p-4 text-xs text-slate-500">
              {t('board.empty')}
            </div>
          ) : (
            items.map((app) => <SortableCard key={app.id} app={app} onOpen={onOpen} />)
          )}
        </div>
      </SortableContext>
    </div>
  )
}

export default function Board() {
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()

  const initialJobDesc = (location.state as { newJobDescription?: string } | null)?.newJobDescription

  const [applications, setApplications] = useState<Application[]>([])
  const [resumes, setResumes] = useState<Resume[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [modalOpen, setModalOpen] = useState(Boolean(initialJobDesc))
  const [editing, setEditing] = useState<Application | null>(null)
  const [prefillDesc, setPrefillDesc] = useState<string | undefined>(initialJobDesc)

  const [activeId, setActiveId] = useState<string | null>(null)
  const snapshotRef = useRef<Application[]>([])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  useEffect(() => {
    let active = true
    Promise.all([api.listApplications(), api.listResumes()])
      .then(([apps, resList]) => {
        if (!active) return
        setApplications(apps)
        setResumes(resList)
      })
      .catch((err) => {
        if (active) setError(errorMessage(err, t))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [reloadKey, t])

  const retry = () => {
    setLoading(true)
    setError(null)
    setReloadKey((k) => k + 1)
  }

  // Limpia el state de navegación para que recargar la página no vuelva a abrir el modal
  useEffect(() => {
    if (initialJobDesc) {
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [initialJobDesc, location.pathname, navigate])

  const columns = useMemo(() => groupByStatus(applications), [applications])
  const activeApp = useMemo(
    () => (activeId ? applications.find((a) => a.id === activeId) ?? null : null),
    [activeId, applications],
  )

  const handleDragStart = ({ active }: DragStartEvent) => {
    snapshotRef.current = applications
    setActiveId(String(active.id))
  }

  const handleDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return
    const activeKey = String(active.id)
    const overKey = String(over.id)
    if (activeKey === overKey) return

    setApplications((prev) => {
      const activeItem = prev.find((a) => a.id === activeKey)
      if (!activeItem) return prev

      const overItem = prev.find((a) => a.id === overKey)
      const targetStatus: Status | null = isStatus(overKey)
        ? overKey
        : overItem
          ? overItem.status
          : null
      if (!targetStatus || activeItem.status === targetStatus) return prev

      const grouped = groupByStatus(prev)
      grouped[activeItem.status] = grouped[activeItem.status].filter((a) => a.id !== activeKey)
      const targetList = grouped[targetStatus]
      const overIdx = overItem ? targetList.findIndex((a) => a.id === overKey) : targetList.length
      const updatedItem: Application = { ...activeItem, status: targetStatus }
      targetList.splice(overIdx >= 0 ? overIdx : targetList.length, 0, updatedItem)

      return STATUSES.flatMap((st) =>
        grouped[st].map((item, idx) => ({ ...item, status: st, position_index: idx })),
      )
    })
  }

  const handleDragEnd = async ({ active, over }: DragEndEvent) => {
    const activeKey = String(active.id)
    setActiveId(null)

    if (!over) {
      setApplications(snapshotRef.current)
      return
    }

    const overKey = String(over.id)
    const grouped = groupByStatus(applications)
    const current = applications.find((a) => a.id === activeKey)
    if (!current) return

    let finalList = applications
    let targetStatus = current.status
    let targetIndex = grouped[current.status].findIndex((a) => a.id === activeKey)

    if (activeKey !== overKey && !isStatus(overKey)) {
      const overItem = applications.find((a) => a.id === overKey)
      if (overItem && overItem.status === current.status) {
        const col = grouped[current.status]
        const oldIdx = col.findIndex((a) => a.id === activeKey)
        const newIdx = col.findIndex((a) => a.id === overKey)
        if (oldIdx !== -1 && newIdx !== -1 && oldIdx !== newIdx) {
          grouped[current.status] = arrayMove(col, oldIdx, newIdx)
          targetIndex = newIdx
          finalList = STATUSES.flatMap((st) =>
            grouped[st].map((item, idx) => ({ ...item, position_index: idx })),
          )
          setApplications(finalList)
        }
      }
    }

    const prevItem = snapshotRef.current.find((a) => a.id === activeKey)
    if (prevItem && prevItem.status === targetStatus && prevItem.position_index === targetIndex) {
      return
    }

    try {
      const synced = await api.moveApplication(activeKey, targetStatus, targetIndex)
      setApplications(synced)
      if (prevItem && prevItem.status !== targetStatus) {
        toast.success(t('board.moved', { status: t(`status.${targetStatus}`) }))
      }
    } catch (err) {
      setApplications(snapshotRef.current)
      toast.error(errorMessage(err, t))
    }
  }

  const openNew = () => {
    setEditing(null)
    setPrefillDesc(undefined)
    setModalOpen(true)
  }

  const openEdit = (app: Application) => {
    setEditing(app)
    setPrefillDesc(undefined)
    setModalOpen(true)
  }

  if (loading) {
    return (
      <div className="flex min-h-[45vh] items-center justify-center gap-2 text-sm text-slate-400">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
        {t('common.loading')}
      </div>
    )
  }

  if (error) {
    return (
      <div className="card flex flex-col items-center gap-4 p-8 text-center">
        <p className="text-sm text-rose-300">{error}</p>
        <button type="button" onClick={retry} className="btn-secondary">
          <RefreshCw className="h-4 w-4" />
          {t('common.retry')}
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">{t('board.title')}</h1>
          <p className="text-sm text-slate-400">{t('board.subtitle')}</p>
        </div>
        <button type="button" onClick={openNew} className="btn-primary self-start sm:self-auto">
          <Plus className="h-4 w-4" />
          {t('board.new')}
        </button>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-4 overflow-x-auto pb-4">
          {STATUSES.map((status) => (
            <KanbanColumn
              key={status}
              status={status}
              items={columns[status]}
              onOpen={openEdit}
            />
          ))}
        </div>

        <DragOverlay>{activeApp && <CardContent app={activeApp} overlay />}</DragOverlay>
      </DndContext>

      {modalOpen && (
        <ApplicationModal
          application={editing}
          initialDescription={prefillDesc}
          resumes={resumes}
          onClose={() => setModalOpen(false)}
          onSaved={(saved, isNew) => {
            setApplications((prev) =>
              isNew ? [...prev, saved] : prev.map((a) => (a.id === saved.id ? saved : a)),
            )
            if (isNew) {
              setModalOpen(false)
            } else {
              setEditing(saved)
            }
          }}
          onDeleted={(id) => {
            setApplications((prev) => prev.filter((a) => a.id !== id))
            setModalOpen(false)
          }}
        />
      )}
    </div>
  )
}
