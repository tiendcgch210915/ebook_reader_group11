import { Fragment, useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { z } from 'zod'
import { getErrorMessage } from '../../../shared/i18n/getErrorMessage.js'
import { Button, EmptyState, ErrorBox, Input, Spinner, useToast } from '../../../shared/ui/index.js'
import { Pagination } from '../../catalog/components/Pagination.jsx'
import { useDebouncedValue } from '../../catalog/hooks/useDebouncedValue.js'
import { useAdminAudio, useAdminDeleteAudio, useAdminGenerate } from '../api.js'
import {
  AudioPreview,
  Dialog,
  DialogButtons,
  StatusBadge,
  UsageMeter,
} from '../components/admin/AdminParts.jsx'
import { AudioBookFilter } from '../components/admin/AudioBookFilter.jsx'
import { formatRelative, useMediaQuery, useNow } from '../hooks/useAdminHelpers.js'
import { formatTime } from '../lib/prefs.js'

const PAGE_SIZE = 20
const STATUSES = ['none', 'pending', 'ready', 'failed', 'outdated']
const idSchema = z.string().regex(/^\d+$/).transform(Number).pipe(z.int32().positive())
const pageSchema = idSchema.catch(1)
const searchSchema = z.string().trim().normalize('NFC').max(100)
const controlClass =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:outline-2 focus:outline-indigo-600'
const linkClass = 'font-medium text-indigo-700 underline-offset-4 hover:underline'

// Why a row cannot be generated at all, or null.
function blockedReason(row, meta) {
  if (!meta.configured) return 'notConfigured'
  if (row.language.toLowerCase() !== 'vi') return 'language'
  if (row.chars > meta.maxCharsPerChapter) return 'tooLong'
  return null
}

function RowActions({ row, meta, busy, previewing, onPreview, onGenerate, onDelete }) {
  const { t, i18n } = useTranslation('audio')
  const blocked = blockedReason(row, meta)
  const number = new Intl.NumberFormat(i18n.language)
  return (
    <div className="flex flex-wrap items-center gap-1">
      {row.status === 'ready' && (
        <Button variant="ghost" className="px-2" aria-expanded={previewing} onClick={onPreview}>
          {t(previewing ? 'admin.actions.hidePreview' : 'admin.actions.preview')}
        </Button>
      )}
      <Button
        variant="secondary"
        className="px-3"
        loading={busy}
        disabled={Boolean(blocked) || row.status === 'pending'}
        title={
          blocked
            ? t(`admin.blocked.${blocked}`, { max: number.format(meta.maxCharsPerChapter) })
            : undefined
        }
        onClick={onGenerate}
      >
        {t(row.status === 'ready' ? 'admin.actions.regenerate' : 'admin.actions.generate')}
      </Button>
      {row.status !== 'none' && (
        <Button
          variant="ghost"
          className="px-2 text-red-700"
          disabled={row.status === 'pending'}
          onClick={onDelete}
        >
          {t('admin.actions.delete')}
        </Button>
      )}
      {blocked && (
        <span className="w-full text-xs text-slate-600">
          {t(`admin.blocked.${blocked}`, { max: number.format(meta.maxCharsPerChapter) })}
        </span>
      )}
    </div>
  )
}

export function AdminAudioPage() {
  const { t, i18n } = useTranslation('audio')
  const language = i18n.language
  const number = new Intl.NumberFormat(language)
  const toast = useToast()
  const wide = useMediaQuery('(min-width: 768px)')
  const nowMs = useNow()
  const [params, setParams] = useSearchParams()
  const search = searchSchema.catch('').parse(params.get('search') ?? '')
  const bookId = idSchema
    .optional()
    .catch(undefined)
    .parse(params.get('book') ?? undefined)
  const status = z
    .enum(STATUSES)
    .optional()
    .catch(undefined)
    .parse(params.get('status') ?? undefined)
  const page = pageSchema.parse(params.get('page') ?? '1')
  const list = useAdminAudio({ search, bookId, status, page, limit: PAGE_SIZE })
  const generate = useAdminGenerate()
  const remove = useAdminDeleteAudio()

  const [draft, setDraft] = useState({ source: search, text: search, composing: false })
  if (draft.source !== search) {
    const text = searchSchema.safeParse(draft.text).data === search ? draft.text : search
    setDraft({ source: search, text, composing: false })
  }
  const debounced = useDebouncedValue(draft)
  const listKey = `${bookId}|${status}|${page}|${search}`
  const [selection, setSelection] = useState({ key: listKey, ids: new Set() })
  if (selection.key !== listKey) setSelection({ key: listKey, ids: new Set() })
  const [voice, setVoice] = useState('default')
  const [busy, setBusy] = useState(() => new Set())
  const [rowErrors, setRowErrors] = useState({})
  const [preview, setPreview] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [bulk, setBulk] = useState(null) // { rows, skipped, progress }

  const meta = list.data?.meta
  const loadingResults = list.isPending || list.isPlaceholderData
  const items = loadingResults ? [] : (list.data?.items ?? [])
  const pageCount = loadingResults ? 0 : Math.ceil((list.data?.total ?? 0) / PAGE_SIZE)
  const hasFilters = Boolean(search || bookId || status)
  const hdVoice = meta?.voices.hd
  const chosenVoice = hdVoice ? voice : 'default'
  const selectable = (row) => !blockedReason(row, meta) && row.status !== 'pending'
  const selectedRows = items.filter((row) => selection.ids.has(row.chapterId))
  const toSend = selectedRows.filter((row) => row.status !== 'ready')
  const sendChars = toSend.reduce((sum, row) => sum + row.chars, 0)
  const label = (row) =>
    t('chapterLabel', { n: number.format(row.chapterNo), title: row.chapterTitle })

  const setFilter = useCallback(
    (name, value) => {
      const next = new URLSearchParams(params)
      if (value) next.set(name, value)
      else next.delete(name)
      next.delete('page')
      setParams(next)
    },
    [params, setParams],
  )

  useEffect(() => {
    if (draft !== debounced || draft.composing || draft.source !== search) return
    const parsed = searchSchema.safeParse(draft.text)
    if (parsed.success && parsed.data !== search) setFilter('search', parsed.data)
  }, [debounced, draft, search, setFilter])

  function clearFilters() {
    setDraft({ source: '', text: '', composing: false })
    setParams(new URLSearchParams())
  }

  function changePage(n) {
    const next = new URLSearchParams(params)
    if (n === 1) next.delete('page')
    else next.set('page', n)
    setParams(next)
  }

  function toggle(row, on) {
    const ids = new Set(selection.ids)
    if (on) ids.add(row.chapterId)
    else ids.delete(row.chapterId)
    setSelection({ key: listKey, ids })
  }

  function markBusy(chapterId, on) {
    setBusy((current) => {
      const next = new Set(current)
      if (on) next.add(chapterId)
      else next.delete(chapterId)
      return next
    })
  }

  // Returns the error, if any, so a batch can count failures.
  async function start(row, force) {
    markBusy(row.chapterId, true)
    setRowErrors(({ [row.chapterId]: _, ...rest }) => rest)
    try {
      const result = await generate.mutateAsync({
        chapterId: row.chapterId,
        voice: chosenVoice,
        force,
      })
      if (!force && result.status === 'READY') toast.show(t('admin.notice.ready'), 'info')
      return null
    } catch (error) {
      setRowErrors((current) => ({ ...current, [row.chapterId]: error }))
      return error
    } finally {
      markBusy(row.chapterId, false)
    }
  }

  async function runBulk() {
    const rows = bulk.rows
    let failed = 0
    for (const [index, row] of rows.entries()) {
      setBulk((current) => current && { ...current, progress: index })
      if (await start(row, false)) failed++
    }
    setBulk(null)
    setSelection({ key: listKey, ids: new Set() })
    if (rows.length > failed)
      toast.show(t('admin.notice.started', { count: rows.length - failed }), 'success')
    if (failed) toast.show(t('admin.notice.failed', { count: failed }), 'error')
  }

  async function confirmDelete() {
    try {
      await remove.mutateAsync({ chapterId: deleting.chapterId })
      setDeleting(null)
      if (preview === deleting.chapterId) setPreview(null)
      toast.show(t('admin.notice.deleted'), 'success')
    } catch {
      // shown in the dialog
    }
  }

  const header = (
    <div className="space-y-1">
      <h1 tabIndex={-1} className="text-3xl font-semibold tracking-tight">
        {t('admin.heading')}
      </h1>
      <p className="max-w-3xl text-sm text-slate-600">{t('admin.intro')}</p>
    </div>
  )

  const price = meta?.priceUsdPerMillion[chosenVoice]
  const money = new Intl.NumberFormat(language, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  })
  const allSelectable = items.filter(selectable)
  const allChecked =
    allSelectable.length > 0 && allSelectable.every((row) => selection.ids.has(row.chapterId))
  const created = (row) =>
    row.createdAt && (
      <time dateTime={row.createdAt} title={new Date(row.createdAt).toLocaleString(language)}>
        {formatRelative(row.createdAt, nowMs, language)}
      </time>
    )
  const checkbox = (row) => (
    <input
      type="checkbox"
      className="size-4 accent-indigo-600"
      aria-label={t('admin.actions.select', { label: `${row.bookTitle}, ${label(row)}` })}
      disabled={!selectable(row)}
      checked={selection.ids.has(row.chapterId)}
      onChange={(event) => toggle(row, event.target.checked)}
    />
  )
  const actions = (row) => (
    <RowActions
      row={row}
      meta={meta}
      busy={busy.has(row.chapterId)}
      previewing={preview === row.chapterId}
      onPreview={() => setPreview(preview === row.chapterId ? null : row.chapterId)}
      onGenerate={() => start(row, row.status === 'ready')}
      onDelete={() => {
        remove.reset()
        setDeleting(row)
      }}
    />
  )
  const chapterLink = (row) => (
    <Link className={linkClass} to={`/read/${row.bookId}/${row.chapterNo}`}>
      {label(row)}
    </Link>
  )

  return (
    <section className="min-w-0 space-y-5">
      {header}

      {meta && (
        <div className="grid gap-5 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
          <div className="min-w-0 space-y-3 text-sm">
            <p className={meta.configured ? 'text-slate-800' : 'font-medium text-red-700'}>
              {meta.configured
                ? t('admin.service.configured')
                : t('admin.service.notConfigured', {
                    items: new Intl.ListFormat(language).format(
                      meta.missing.map((item) => t(`admin.service.missing.${item}`)),
                    ),
                  })}
            </p>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1">
              <dt className="text-slate-600">{t('admin.service.defaultVoice')}</dt>
              <dd className="font-mono text-xs leading-5 break-all">{meta.voices.default}</dd>
              <dt className="text-slate-600">{t('admin.service.hdVoice')}</dt>
              <dd className="font-mono text-xs leading-5 break-all">
                {meta.voices.hd ?? (
                  <span className="font-sans text-slate-500">{t('admin.service.notSet')}</span>
                )}
              </dd>
            </dl>
          </div>
          <UsageMeter
            used={meta.usedToday}
            limit={meta.dailyLimit}
            extra={sendChars}
            language={language}
          />
        </div>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <div role="search" className="w-full sm:min-w-64 sm:flex-1">
          <Input
            id="admin-audio-search"
            type="search"
            className="h-10 bg-white"
            label={t('admin.filters.search')}
            placeholder={t('admin.filters.searchPlaceholder')}
            maxLength={100}
            value={draft.text}
            onCompositionStart={() => setDraft((previous) => ({ ...previous, composing: true }))}
            onCompositionEnd={(event) =>
              setDraft({ source: search, text: event.currentTarget.value, composing: false })
            }
            onChange={(event) => {
              const text = event.target.value
              setDraft((previous) => ({ ...previous, text }))
            }}
          />
        </div>
        <AudioBookFilter
          bookId={bookId}
          onChange={(value) => setFilter('book', value)}
          controlClass={controlClass}
        />
        <label className="min-w-40 space-y-1 text-sm font-medium text-slate-700">
          <span>{t('admin.filters.status')}</span>
          <select
            className={controlClass}
            value={status ?? ''}
            onChange={(event) => setFilter('status', event.target.value)}
          >
            <option value="">{t('admin.filters.allStatuses')}</option>
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {t(`admin.status.${value}`)}
              </option>
            ))}
          </select>
        </label>
        {hdVoice && (
          <label className="min-w-56 space-y-1 text-sm font-medium text-slate-700">
            <span>{t('admin.filters.voice')}</span>
            <select
              className={controlClass}
              value={chosenVoice}
              onChange={(event) => setVoice(event.target.value)}
            >
              <option value="default">
                {t('admin.voiceOption.default', { name: meta.voices.default })}
              </option>
              <option value="hd">{t('admin.voiceOption.hd', { name: hdVoice })}</option>
            </select>
          </label>
        )}
        {(hasFilters || draft.text) && (
          <Button variant="ghost" onClick={clearFilters}>
            {t('admin.filters.clear')}
          </Button>
        )}
      </div>

      {selectedRows.length > 0 && (
        <div className="sticky top-16 z-[5] flex flex-wrap items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm">
          <span className="font-medium text-indigo-950">
            {t('admin.selection', {
              count: selectedRows.length,
              chars: number.format(selectedRows.reduce((sum, row) => sum + row.chars, 0)),
            })}
          </span>
          <div className="ml-auto flex flex-wrap gap-2">
            <Button variant="ghost" onClick={() => setSelection({ key: listKey, ids: new Set() })}>
              {t('admin.actions.clearSelection')}
            </Button>
            <Button
              onClick={() =>
                setBulk({
                  rows: toSend,
                  skipped: selectedRows.length - toSend.length,
                  progress: null,
                })
              }
            >
              {t('admin.actions.generateSelected')}
            </Button>
          </div>
        </div>
      )}

      {loadingResults ? (
        <Spinner />
      ) : list.isError && !list.data ? (
        <ErrorBox error={list.error} onRetry={list.refetch} />
      ) : items.length === 0 ? (
        <EmptyState
          title={t(hasFilters ? 'admin.empty.title' : 'admin.empty.noChapters')}
          description={hasFilters ? undefined : t('admin.empty.noChaptersHint')}
          action={
            hasFilters && (
              <Button variant="secondary" onClick={clearFilters}>
                {t('admin.filters.clear')}
              </Button>
            )
          }
        />
      ) : wide ? (
        <div
          className="overflow-x-auto rounded-xl border border-slate-200 bg-white"
          role="region"
          aria-label={t('admin.heading')}
          tabIndex={0}
        >
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th scope="col" className="w-10 p-3">
                  <input
                    type="checkbox"
                    className="size-4 accent-indigo-600"
                    aria-label={t('admin.actions.selectAll')}
                    disabled={!allSelectable.length}
                    checked={allChecked}
                    onChange={(event) =>
                      setSelection({
                        key: listKey,
                        ids: new Set(
                          event.target.checked ? allSelectable.map((row) => row.chapterId) : [],
                        ),
                      })
                    }
                  />
                </th>
                {[
                  'book',
                  'chapter',
                  'chars',
                  'status',
                  'voice',
                  'duration',
                  'created',
                  'actions',
                ].map((column) => (
                  <th
                    key={column}
                    scope="col"
                    className={`p-3 font-medium ${column === 'chars' || column === 'duration' ? 'text-right' : ''}`}
                  >
                    {t(`admin.columns.${column}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <Fragment key={row.chapterId}>
                  <tr className="border-t border-slate-200 align-top">
                    <td className="p-3">{checkbox(row)}</td>
                    <td className="max-w-44 p-3 break-words text-slate-700">{row.bookTitle}</td>
                    <th scope="row" className="max-w-64 p-3 text-left font-normal break-words">
                      {chapterLink(row)}
                    </th>
                    <td className="p-3 text-right tabular-nums">{number.format(row.chars)}</td>
                    <td className="p-3">
                      <StatusBadge
                        status={row.status}
                        errorCode={row.errorCode}
                        error={rowErrors[row.chapterId]}
                        progress={row.progress}
                        queued={row.queued}
                      />
                    </td>
                    <td className="p-3 text-xs whitespace-nowrap text-slate-700">
                      <VoiceName voice={row.voice} />
                    </td>
                    <td className="p-3 text-right tabular-nums">
                      {row.durationSec ? formatTime(row.durationSec) : '—'}
                    </td>
                    <td className="p-3 whitespace-nowrap text-slate-700">{created(row) ?? '—'}</td>
                    <td className="p-3">{actions(row)}</td>
                  </tr>
                  {preview === row.chapterId && (
                    <tr className="bg-slate-50">
                      <td />
                      <td colSpan={8} className="px-3 pb-3">
                        <AudioPreview chapterId={row.chapterId} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className="space-y-3" aria-label={t('admin.heading')}>
          {items.map((row) => (
            <li
              key={row.chapterId}
              className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="flex items-start gap-3">
                <div className="pt-1">{checkbox(row)}</div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs break-words text-slate-600">{row.bookTitle}</p>
                  <p className="break-words">{chapterLink(row)}</p>
                </div>
                <StatusBadge
                  status={row.status}
                  errorCode={row.errorCode}
                  error={rowErrors[row.chapterId]}
                  progress={row.progress}
                  queued={row.queued}
                />
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                <dt className="text-slate-600">{t('admin.columns.chars')}</dt>
                <dd className="tabular-nums">{number.format(row.chars)}</dd>
                <dt className="text-slate-600">{t('admin.columns.voice')}</dt>
                <dd className="text-xs leading-5">
                  <VoiceName voice={row.voice} />
                </dd>
                <dt className="text-slate-600">{t('admin.columns.duration')}</dt>
                <dd className="tabular-nums">
                  {row.durationSec ? formatTime(row.durationSec) : '—'}
                </dd>
                <dt className="text-slate-600">{t('admin.columns.created')}</dt>
                <dd>{created(row) ?? '—'}</dd>
              </dl>
              {actions(row)}
              {preview === row.chapterId && <AudioPreview chapterId={row.chapterId} />}
            </li>
          ))}
        </ul>
      )}

      <Pagination page={page} pageCount={pageCount} onPageChange={changePage} />

      {bulk && meta && (
        <Dialog
          title={t('admin.dialog.generateTitle', { count: bulk.rows.length })}
          onClose={() => bulk.progress === null && setBulk(null)}
          actions={
            <DialogButtons
              cancelLabel={t('admin.dialog.cancel')}
              confirmLabel={t('admin.dialog.confirm', { count: bulk.rows.length })}
              busy={bulk.progress !== null}
              disabled={!bulk.rows.length || meta.usedToday + sumChars(bulk.rows) > meta.dailyLimit}
              onCancel={() => setBulk(null)}
              onConfirm={runBulk}
            />
          }
        >
          <BulkSummary
            bulk={bulk}
            meta={meta}
            chars={sumChars(bulk.rows)}
            price={price}
            voiceName={chosenVoice === 'hd' ? hdVoice : meta.voices.default}
            money={money}
            number={number}
          />
        </Dialog>
      )}

      {deleting && (
        <Dialog
          title={t('admin.dialog.deleteTitle', {
            label: `${deleting.bookTitle}, ${label(deleting)}`,
          })}
          onClose={() => !remove.isPending && setDeleting(null)}
          actions={
            <DialogButtons
              danger
              cancelLabel={t('admin.dialog.cancel')}
              confirmLabel={t('admin.dialog.deleteConfirm')}
              busy={remove.isPending}
              onCancel={() => setDeleting(null)}
              onConfirm={confirmDelete}
            />
          }
        >
          <p className="text-sm leading-relaxed text-slate-700">{t('admin.dialog.deleteBody')}</p>
          {remove.isError && (
            <p className="text-sm text-red-700">{getErrorMessage(remove.error)}</p>
          )}
        </Dialog>
      )}
    </section>
  )
}

const sumChars = (rows) => rows.reduce((sum, row) => sum + row.chars, 0)

// vi-VN-Wavenet-A → "Wavenet-A"; every voice here is Vietnamese, the full name is in the tooltip.
function VoiceName({ voice }) {
  if (!voice) return '—'
  return <span title={voice}>{voice.replace(/^[a-z]{2,3}-[A-Z]{2}-/, '')}</span>
}

function BulkSummary({ bulk, meta, chars, price, voiceName, money, number }) {
  const { t } = useTranslation('audio')
  const after = meta.usedToday + chars
  const over = after - meta.dailyLimit
  return (
    <div className="space-y-3 text-sm">
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2">
        <dt className="text-slate-600">{t('admin.dialog.chars')}</dt>
        <dd className="tabular-nums">{number.format(chars)}</dd>
        <dt className="text-slate-600">{t('admin.dialog.voice')}</dt>
        <dd className="font-mono text-xs leading-5 break-all">{voiceName}</dd>
        <dt className="text-slate-600">{t('admin.dialog.cost')}</dt>
        <dd>
          {t('admin.dialog.costValue', {
            cost: money.format((chars / 1_000_000) * price),
            price: money.format(price),
          })}
        </dd>
        <dt className="text-slate-600">{t('admin.dialog.after')}</dt>
        <dd className={`tabular-nums ${over > 0 ? 'font-medium text-red-700' : ''}`}>
          {t('admin.usage.value', {
            used: number.format(after),
            limit: number.format(meta.dailyLimit),
          })}
        </dd>
      </dl>
      <p className="text-slate-600">{t('admin.dialog.freeTier')}</p>
      {bulk.skipped > 0 && (
        <p className="text-slate-600">{t('admin.dialog.skipped', { count: bulk.skipped })}</p>
      )}
      {!bulk.rows.length && <p className="font-medium">{t('admin.dialog.nothing')}</p>}
      {over > 0 && (
        <p role="alert" className="font-medium text-red-700">
          {t('admin.dialog.overLimit', { over: number.format(over) })}
        </p>
      )}
      {bulk.progress !== null && (
        <p role="status" className="font-medium text-indigo-800">
          {t('admin.dialog.sending', { done: bulk.progress + 1, count: bulk.rows.length })}
        </p>
      )}
    </div>
  )
}
