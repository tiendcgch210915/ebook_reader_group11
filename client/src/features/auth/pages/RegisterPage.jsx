import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, Navigate } from 'react-router'
import { Button, ErrorBox, Input } from '../../../shared/ui/index.js'
import { registerAccount, useAccountMutation } from '../api.js'
import { registerSchema } from '../schemas.js'

export function RegisterPage() {
  const { t } = useTranslation('auth')
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  })
  const { mutation, state, redirectTo } = useAccountMutation(registerAccount, (error) => {
    if (error.code === 'EMAIL_TAKEN') {
      setError(
        'email',
        { type: 'server', message: 'auth:errors.EMAIL_TAKEN' },
        { shouldFocus: true },
      )
    }
  })
  if (redirectTo) return <Navigate to={redirectTo} replace />

  return (
    <section className="mx-auto max-w-md space-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-7">
      <h1 className="text-2xl font-bold">{t('register')}</h1>
      <form
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit((data) => mutation.mutate(data))}
      >
        <Input
          label={t('name')}
          autoComplete="name"
          error={errors.name?.message}
          {...register('name')}
        />
        <Input
          label={t('email')}
          type="email"
          autoComplete="username"
          error={errors.email?.message}
          {...register('email')}
        />
        <Input
          label={t('password')}
          type="password"
          autoComplete="new-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <Input
          label={t('confirmPassword')}
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        {mutation.isError && mutation.error.code !== 'EMAIL_TAKEN' && (
          <ErrorBox error={mutation.error} />
        )}
        <Button type="submit" loading={mutation.isPending} className="w-full">
          {t('register')}
        </Button>
      </form>
      <p className="text-sm text-slate-600">
        {t('haveAccount')}{' '}
        <Link to="/login" state={state} className="font-medium text-indigo-700 hover:underline">
          {t('login')}
        </Link>
      </p>
    </section>
  )
}
