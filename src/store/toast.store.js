import { create } from 'zustand'

let toastId = 0

const useToastStore = create((set) => ({
    toasts: [],
    add: (message, type = 'success') => {
        const id = ++toastId
        set((state) => ({ toasts: [...state.toasts, { id, message, type }] }))
        setTimeout(() => {
            set((state) => ({ toasts: state.toasts.filter(t => t.id !== id) }))
        }, 3500)
    },
    remove: (id) => set((state) => ({ toasts: state.toasts.filter(t => t.id !== id) }))
}))

export default useToastStore

export function useToast() {
    const add = useToastStore((s) => s.add)
    return {
        success: (msg) => add(msg, 'success'),
        error: (msg) => add(msg, 'error'),
        warning: (msg) => add(msg, 'warning'),
    }
}
