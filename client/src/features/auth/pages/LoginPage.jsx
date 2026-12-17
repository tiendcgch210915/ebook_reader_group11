import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, Navigate } from 'react-router'
import { Button, ErrorBox, Input } from '../../../shared/ui/index.js'
import { loginAccount, useAccountMutation } from '../api.js'
import { SocialLogin } from '../components/SocialLogin.jsx'
import { loginSchema } from '../schemas.js'

export function LoginPage() {
  const { t } = useTranslation('auth')
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })
  const { mutation, state, redirectTo } = useAccountMutation(loginAccount)
  if (redirectTo) return <Navigate to={redirectTo} replace />

  return (
    <section className="mx-auto max-w-md space-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-7">
      <h1 className="text-2xl font-bold">{t('login')}</h1>
      <form
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit((data) => mutation.mutate(data))}
      >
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
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        {mutation.isError && <ErrorBox error={mutation.error} />}
        <Button type="submit" loading={mutation.isPending} className="w-full">
          {t('login')}
        </Button>
      </form>
      <SocialLogin />
      <p className="text-sm text-slate-600">
        {t('needAccount')}{' '}
        <Link to="/register" state={state} className="font-medium text-indigo-700 hover:underline">
          {t('register')}
        </Link>
      </p>
    </section>
  )
}