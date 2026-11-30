"use client"

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"
import { useIsMobile } from "@/hooks/use-mobile"

const TITLE = "Confirm & pay"
const DESCRIPTION = "Your slots are held for a few minutes while you check out."

/**
 * Payment step container: bottom sheet on phones, centred modal on larger
 * screens. Dismissing it calls onOpenChange(false).
 */
export function PaymentSheet({ open, onOpenChange, children }) {
  const isMobile = useIsMobile()

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="max-h-[92dvh]">
          <DrawerHeader className="px-5 pb-2 text-left">
            <DrawerTitle className="text-2xl font-bold tracking-tight">{TITLE}</DrawerTitle>
            <DrawerDescription>{DESCRIPTION}</DrawerDescription>
          </DrawerHeader>
          <div className="pb-safe overflow-y-auto px-5 pb-6">{children}</div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-7 sm:max-w-xl">
        <DialogHeader className="text-left">
          <DialogTitle className="text-2xl font-bold tracking-tight">{TITLE}</DialogTitle>
          <DialogDescription>{DESCRIPTION}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}
