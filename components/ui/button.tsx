'use client'

import { type ButtonHTMLAttributes, forwardRef } from 'react'
import { cn } from '@/lib/utils'

const variantStyles = {
  default: 'bg-white/10 text-white hover:bg-white/20 border-white/10',
  outline: 'bg-transparent text-white/70 hover:bg-white/5 border-white/10',
  destructive: 'bg-red-500/15 text-red-400 hover:bg-red-500/25 border-red-400/20',
  ghost: 'bg-transparent text-white/50 hover:bg-white/5 border-transparent',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof variantStyles
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5',
          'text-xs font-medium transition-colors outline-none',
          'disabled:opacity-50 disabled:pointer-events-none',
          variantStyles[variant],
          className
        )}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'

export { Button }
