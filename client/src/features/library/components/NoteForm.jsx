import { zodResolver } from '@hookform/resolvers/zod'
import { useId, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { getErrorMessage } from '../../../shared/i18n/getErrorMessage.js'
import { Button } from '../../../shared/ui/index.js'
import { createNoteSchema, editNoteSchema } from '../schemas.js'

export function NoteForm({ chapterId, quote, content = '', pending, error, onSave, onCancel }) {
  const { t } = useTranslation('library')
  const id = useId()
  const submitting = useRef(false)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(chapterId == null ? editNoteSchema : createNoteSchema),
    defaultValues: chapterId == null ? { content } : { chapterId, quote, content },
  })

  async function save(values) {
    if (submitting.current || pending) return
    submitting.current = true
    try {
      await onSave(values)
    } catch {
      // The mutation error is shown below the draft. Keep the form open for another attempt.
    } finally {
      submitting.current = false
    }
  }

  return (
    <form
      noValidate
      onSubmit={(event) => handleSubmit(save)(event)}
      className="min-w-0 space-y-4 text-sm text-slate-900"
    >
      {quote && (
        <div>
          <p className="mb-1 font-medium">{t('notes.quote')}</p>
          <blockquote className="max-h-40 overflow-auto rounded-md border-l-4 border-indigo-200 bg-slate-50 px-3 py-2 wrap-anywhere whitespace-pre-line text-slate-700">
            {quote}
          </blockquote>
          {errors.quote && (
            <p role="alert" className="text-red-700">
              {t(errors.quote.message)}
            </p>
          )}
        </div>
      )}
      <div>
        <label htmlFor={id} className="mb-1 block font-medium">
          {t('notes.content')}
        </label>
        <textarea
          {...register('content')}
          id={id}
          rows={4}
          autoFocus
          disabled={pending}
          aria-invalid={Boolean(errors.content)}
          aria-describedby={errors.content ? `${id}-error` : undefined}
          className="block w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-indigo-600 aria-invalid:border-red-500"
        />
        {errors.content && (
          <p id={`${id}-error`} role="alert" className="mt-1 text-red-700">
            {t(errors.content.message)}
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="text-red-700">
          {getErrorMessage(error)}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={pending}>
          {t(pending ? 'actions.saving' : 'actions.save')}
        </Button>
        <Button variant="secondary" disabled={pending} onClick={onCancel}>
          {t('actions.cancel')}
        </Button>
      </div>
    </form>
  )
}
