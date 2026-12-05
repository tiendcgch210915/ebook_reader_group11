import { config, mailDriver, mailSender } from './config.js'

const timeoutMs = 10_000
let testMailer
let smtpTransport

export function setMailerForTests(fn) {
  testMailer = fn
}

export function logMailStatus() {
  console.log(`Mail: ${mailDriver === 'smtp' ? `smtp ${config.SMTP_HOST}` : mailDriver}`)
}

async function sendSmtp(mail) {
  try {
    const { default: nodemailer } = await import('nodemailer')
    const port = Number(config.SMTP_PORT)
    smtpTransport ??= nodemailer.createTransport({
      host: config.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: config.SMTP_USER, pass: config.SMTP_PASS },
      connectionTimeout: timeoutMs,
      greetingTimeout: timeoutMs,
      socketTimeout: timeoutMs,
      dnsTimeout: timeoutMs,
    })
    await smtpTransport.sendMail({
      ...mail,
      from: { name: mailSender.name, address: mailSender.email },
      signal: AbortSignal.timeout(timeoutMs),
    })
  } catch {
    throw new Error('Could not send email over SMTP.')
  }
}

async function sendBrevo({ to, subject, text, html }) {
  let response
  try {
    response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': config.BREVO_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sender: mailSender,
        to: [{ email: to }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
      signal: AbortSignal.timeout(timeoutMs),
      redirect: 'error',
    })
  } catch {
    throw new Error('Could not reach Brevo.')
  }
  if (!response.ok) console.error(`Brevo HTTP ${response.status}`)
  await response.body?.cancel().catch(() => {})
  if (!response.ok) throw new Error('Brevo could not send the email.')
}

export async function sendMail({ to, subject, text, html }) {
  const mail = { to, subject, text, html }
  if (testMailer) return testMailer(mail)
  if (mailDriver === 'smtp') return sendSmtp(mail)
  if (mailDriver === 'brevo') return sendBrevo(mail)
  if (mailDriver === 'console') {
    console.log('Console mail', mail)
    return
  }
  throw new Error('Email sending is disabled.')
}
