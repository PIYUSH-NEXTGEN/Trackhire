import type {
  ComponentPropsWithRef,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import { cn } from '@/lib/cn'

const controlBase =
  'w-full rounded-md border border-border bg-surface px-3 text-sm text-text placeholder:text-text-subtle transition-colors hover:border-border-strong focus-visible:border-accent disabled:cursor-not-allowed disabled:opacity-60'

export function Input({ className, ref, ...props }: ComponentPropsWithRef<'input'>) {
  return <input ref={ref} className={cn(controlBase, 'h-9', className)} {...props} />
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(controlBase, 'min-h-20 py-2', className)} {...props} />
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(controlBase, 'h-9', className)} {...props} />
}
