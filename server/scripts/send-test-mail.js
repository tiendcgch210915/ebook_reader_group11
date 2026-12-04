import { z } from 'zod'
import { sendMail } from '../src/core/mailer.js'

const recipient = z.email().safeParse(process.argv[2])
if (!recipient.success) {
  console.error('Usage: npm run mail:test --prefix server -- you@example.com')
  process.exitCode = 1
} else {
  try {
    await sendMail({
      to: recipient.data,
      subject: 'Ebook AI — test email',
      text: 'Email delivery is working.',
      html: '<p>Email delivery is working.</p>',
    })
    console.log('sent')
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
