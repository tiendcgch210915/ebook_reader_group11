import i18n from './index.js'

const statusCodes = {
  400: 'VALIDATION_ERROR',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  422: 'VALIDATION_ERROR',
  429: 'RATE_LIMITED',
}

export function getErrorMessage(error) {
  const options = { ns: i18n.options.ns }
  const key = `errors.${error?.code}`
  if (error?.code && i18n.exists(key, options)) return i18n.t(key, options)

  const status = error?.status
  if (status === 0) return i18n.t('errors.NETWORK_ERROR')
  if (status >= 500 && status < 600) return i18n.t('errors.INTERNAL_ERROR')
  return i18n.t(`errors.${statusCodes[status] ?? 'UNKNOWN'}`)
}
