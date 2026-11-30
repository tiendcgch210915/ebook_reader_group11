import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { z } from 'zod'
import { vi } from 'zod/locales'
import App from './App.jsx'
import './index.css'
import { AuthProvider } from './shared/auth/AuthProvider.jsx'
import { ToastProvider } from './shared/ui/ToastProvider.jsx'

z.config(vi()) // thông báo kiểm tra dữ liệu mặc định bằng tiếng Việt

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
