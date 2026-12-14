"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

interface RadioGroupProps {
  value?: string
  onValueChange?: (value: string) => void
  className?: string
  children: React.ReactNode
}

function RadioGroup({ value, onValueChange, className, children }: RadioGroupProps) {
  function injectProps(children: React.ReactNode): React.ReactNode {
    return React.Children.map(children, (child) => {
      if (!React.isValidElement(child)) return child
      // Se for um RadioGroupItem (tem prop value e role radio), injeta checked/onSelect
      if (child.props.value !== undefined && (child.type as { displayName?: string }).displayName === 'RadioGroupItem') {
        return React.cloneElement(child as React.ReactElement<RadioGroupItemProps>, {
          checked: child.props.value === value,
          onSelect: () => onValueChange?.(child.props.value),
        })
      }
      // Se tem filhos, percorre recursivamente
      if (child.props.children) {
        return React.cloneElement(child, {}, injectProps(child.props.children))
      }
      return child
    })
  }

  return (
    <div role="radiogroup" className={cn("grid gap-2", className)}>
      {injectProps(children)}
    </div>
  )
}

interface RadioGroupItemProps {
  value: string
  id?: string
  checked?: boolean
  onSelect?: () => void
  className?: string
  disabled?: boolean
}

const RadioGroupItem = React.forwardRef<HTMLButtonElement, RadioGroupItemProps>(
  ({ id, checked, onSelect, className, disabled }, ref) => {
    return (
      <button
        ref={ref}
        type="button"
        role="radio"
        id={id}
        aria-checked={checked}
        data-state={checked ? "checked" : "unchecked"}
        disabled={disabled}
        className={cn(
          "aspect-square h-4 w-4 rounded-full border border-primary text-primary ring-offset-background focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        onClick={onSelect}
      >
        {checked && (
          <span className="flex items-center justify-center">
            <span className="h-2.5 w-2.5 rounded-full bg-current" />
          </span>
        )}
      </button>
    )
  }
)
RadioGroupItem.displayName = "RadioGroupItem"

export { RadioGroup, RadioGroupItem }
