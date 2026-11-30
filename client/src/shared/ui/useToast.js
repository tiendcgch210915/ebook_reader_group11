import { useContext } from 'react'
import { ToastContext } from './toast-context.js'

// const toast = useToast();  toast.show('Đã lưu', 'success' | 'error' | 'info')
export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast phải được dùng bên trong <ToastProvider>')
  return ctx
}
