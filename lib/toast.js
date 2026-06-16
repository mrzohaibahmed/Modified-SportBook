import { toast } from "@/hooks/use-toast"

export function showSuccess(message) {
  toast({ title: message, variant: "success" })
}

export function showError(message) {
  toast({ title: message, variant: "destructive" })
}

export function showInfo(message) {
  toast({ title: message, variant: "default" })
}

/** Server / network / recoverable issues — amber/yellow toast */
export function showWarning(message) {
  toast({ title: message, variant: "warning" })
}

