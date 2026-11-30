import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Chạy dev: mọi lời gọi /api/* được chuyển sang server (cổng 3000) → không cần CORS,
// và code dùng đường dẫn tương đối giống hệt khi chạy thật.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:3000' } },
})
