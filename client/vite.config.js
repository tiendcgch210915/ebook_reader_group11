import { Agent } from 'node:http'
import { createConnection } from 'node:net'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const API_PATH = '/api'
const API_STARTUP_WAIT_MS = 10_000
const API_RETRY_DELAY_MS = 250

// Retry connecting during API startup or restart, before any request is sent.
class ApiProxyAgent extends Agent {
  createConnection(options, callback) {
    const deadline = Date.now() + API_STARTUP_WAIT_MS

    function connect() {
      const socket = createConnection(options)
      function onError(error) {
        const remaining = deadline - Date.now()
        if (error.code === 'ECONNREFUSED' && remaining > 0) {
          setTimeout(connect, Math.min(API_RETRY_DELAY_MS, remaining)).unref()
          return
        }
        callback(error)
      }

      socket.once('error', onError)
      socket.once('connect', () => {
        socket.off('error', onError)
        callback(null, socket)
      })
    }

    connect()
  }
}

// Chạy dev: mọi lời gọi /api/* được chuyển sang server (cổng 3000) → không cần CORS,
// và code dùng đường dẫn tương đối giống hệt khi chạy thật.
export default defineConfig(() => {
  let apiProxy
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'retry-api-reads',
        configureServer({ middlewares }) {
          middlewares.use((req, res, next) => {
            const isRead = req.method === 'GET' || req.method === 'HEAD'
            const hasBody =
              req.headers['transfer-encoding'] || Number(req.headers['content-length']) > 0
            if (!apiProxy || !req.url?.startsWith(API_PATH) || !isRead || hasBody) return next()

            let handledError = false
            apiProxy.web(req, res, (error, _request, _response, target) => {
              if (handledError || res.destroyed || res.writableEnded) return
              handledError = true
              // Restarting the API can reset a connection before it sends a response.
              if (error.code === 'ECONNRESET' && !res.headersSent) return apiProxy.web(req, res)
              apiProxy.emit('error', error, req, res, target)
            })
          })
        },
      },
    ],
    server: {
      port: 5173,
      proxy: {
        [API_PATH]: {
          target: 'http://localhost:3000',
          changeOrigin: true,
          agent: new ApiProxyAgent(),
          configure(proxy) {
            apiProxy = proxy
          },
        },
      },
    },
  }
})
