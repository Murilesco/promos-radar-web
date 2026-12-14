"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Check } from "lucide-react"

export interface CheckboxProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onChange" | "checked"> {
  checked?: boolean
  onCheckedChange?: (checked: boolean) => void
}

/** Caixa de marcar acessível: um único botão com role="checkbox" (o rótulo vem de aria-label/aria-labelledby/label). */
const Checkbox = React.forwardRef<HTMLButtonElement, CheckboxProps>(
  ({ className, onCheckedChange, checked = false, disabled, onClick, ...props }, ref) => (
    <button
      ref={ref}
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      className={cn(
        "peer h-4 w-4 shrink-0 rounded-sm border border-primary ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
        checked && "bg-primary text-primary-foreground",
        className
      )}
      onClick={(e) => {
        e.stopPropagation()
        onClick?.(e)
        onCheckedChange?.(!checked)
      }}
      {...props}
    >
      {checked && <Check className="mx-auto h-3 w-3" />}
    </button>
  )
)
Checkbox.displayName = "Checkbox"

export { Checkbox }
