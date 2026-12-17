import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { homePathFor, safeReturnTo } from '../../../shared/auth/paths.js'
import { useAuth } from '../../../shared/auth/useAuth.js'
import { Button, ErrorBox, Input } from '../../../shared/ui/index.js'
import { registerAccount } from '../api.js'
import { SocialLogin } from '../components/SocialLogin.jsx'
import { registerSchema } from '../schemas.js'

export function RegisterPage() {
  const { t } = useTranslation('auth')
  const { user } = useAuth()
  const { state } = useLocation()
  const navigate = useNavigate()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  })
  const mutation = useMutation({
    mutationFn: registerAccount,
    onSuccess: ({ pendingId, email, resendInSeconds }) => {
      navigate('/verify-email', {
        replace: true,
        state: { pendingId, email, resendInSeconds, from: state?.from },
      })
    },
    onError: (error) => {
      if (error.code === 'EMAIL_TAKEN') {
        setError(
          'email',
          { type: 'server', message: 'auth:errors.EMAIL_TAKEN' },
          { shouldFocus: true },
        )
      }
    },
  })
  if (user) return <Navigate to={safeReturnTo(state?.from) ?? homePathFor(user.role)} replace />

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
      <SocialLogin />
      <p className="text-sm text-slate-600">
        {t('haveAccount')}{' '}
        <Link to="/login" state={state} className="font-medium text-indigo-700 hover:underline">
          {t('login')}
        </Link>
      </p>
    </section>
  )
}