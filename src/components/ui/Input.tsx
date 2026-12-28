import type { ComponentPropsWithRef } from 'react'
import { cn } from '@/lib/cn'

const controlBase =
  'w-full rounded-md border border-border bg-surface px-3 text-sm text-text placeholder:text-text-subtle transition-colors hover:border-border-strong focus-visible:border-accent disabled:cursor-not-allowed disabled:opacity-60'

export function Input({ className, ref, ...props }: ComponentPropsWithRef<'input'>) {
  return <input ref={ref} className={cn(controlBase, 'h-9', className)} {...props} />
}
