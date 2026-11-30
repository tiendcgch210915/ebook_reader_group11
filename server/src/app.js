import express from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { vi } from 'zod/locales'
import { config } from './core/config.js'
import { errorHandler, notFound } from './core/errorHandler.js'
import routes from './routes/index.js'

z.config(vi()) // thông báo kiểm tra dữ liệu mặc định bằng tiếng Việt

const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '1mb' }))

app.use('/api', routes, notFound)

// Chạy thật (Render): Express phục vụ luôn bản build của client.
if (config.NODE_ENV === 'production') {
  app.set('trust proxy', 1) // đứng sau proxy của Render (cần cho express-rate-limit)
  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist')
  app.use(express.static(dist))
  app.get('/{*splat}', (req, res) => res.sendFile(path.join(dist, 'index.html')))
}

app.use(errorHandler)

export default app
