import { sendMail } from '../../core/mailer.js'

const messages = {
  en: {
    subject: 'Ebook AI — your verification code',
    expires: 'This code is valid for 10 minutes.',
    ignore: 'Ignore this email if you did not request it.',
  },
  vi: {
    subject: 'Ebook AI — mã xác thực của bạn',
    expires: 'Mã này có hiệu lực trong 10 phút.',
    ignore: 'Hãy bỏ qua email này nếu bạn không yêu cầu mã.',
  },
}

const htmlEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => htmlEntities[character])
}

export function sendVerificationCode({ email, lang }, code) {
  const { subject, expires, ignore } = messages[lang] ?? messages.vi
  return sendMail({
    to: email,
    subject,
    text: `${code}\n\n${expires}\n${ignore}`,
    html: `<div style="font-family:system-ui,sans-serif;color:#0f172a"><p style="font-size:24px;font-weight:bold;letter-spacing:4px">${escapeHtml(code)}</p><p>${expires}</p><p>${ignore}</p></div>`,
  })
}
