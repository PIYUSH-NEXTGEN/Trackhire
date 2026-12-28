import type { ReactNode } from 'react'

const SHINE_BUTTON_CSS = `
@property --shine-mask-x {
  syntax: '<percentage>';
  inherits: false;
  initial-value: 100%;
}
.shine-btn{
  --shine: rgba(0, 0, 0, .66);
  position: relative;
  overflow: hidden;
  transition: background-color 150ms, border-color 150ms, transform 150ms;
}
.shine-btn:hover{ transform: scale(1.01); }
.shine-btn:active{ transform: scale(0.97); }
:root[data-theme="dark"] .shine-btn{ --shine: rgba(255, 255, 255, .66); }
.shine-btn__text{
  position: relative;
  z-index: 10;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 100%;
  width: 100%;
  letter-spacing: .025em;
  font-weight: 300;
  --shine-mask-x: 100%;
  -webkit-mask-image: linear-gradient(-75deg, white calc(var(--shine-mask-x) + 20%), transparent calc(var(--shine-mask-x) + 30%), white calc(var(--shine-mask-x) + 100%));
  mask-image: linear-gradient(-75deg, white calc(var(--shine-mask-x) + 20%), transparent calc(var(--shine-mask-x) + 30%), white calc(var(--shine-mask-x) + 100%));
  animation: shine-text 2s linear infinite;
}
@keyframes shine-text{
  0%{ --shine-mask-x: 100%; }
  50%, 100%{ --shine-mask-x: -100%; }
}
.shine-btn__border{
  display: block;
  position: absolute;
  inset: 0;
  border-radius: 0.75rem;
  padding: 1px;
  background: linear-gradient(-75deg, transparent 30%, var(--shine) 50%, transparent 70%);
  background-size: 200% 100%;
  background-position: 100% 0;
  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  opacity: 0;
  pointer-events: none;
  animation: shine-border 2s linear infinite;
}
@keyframes shine-border{
  0%{ background-position: 100% 0; opacity: 0; }
  25%{ opacity: 1; }
  50%, 100%{ background-position: 0% 0; opacity: 0; }
}
@media (max-width: 639px){
  .shine-btn__text{ gap: 4px; }
}
`

export interface ShineButtonProps {
  children: ReactNode
  className?: string
  href?: string
  onClick?: () => void
  disabled?: boolean
  ariaLabel?: string
}

/**
 * Button with a repeating shine sweep over its text and border.
 */
export function ShineButton({
  children,
  className = '',
  href,
  onClick,
  disabled = false,
  ariaLabel,
}: ShineButtonProps) {
  const classes = `shine-btn inline-flex h-12 min-w-0 items-center justify-center whitespace-nowrap rounded-xl border border-[var(--l-border)] bg-[var(--l-surface)] px-2 text-[12px] font-semibold text-[var(--l-text)] hover:border-[var(--l-border-strong)] hover:bg-[var(--l-surface-hover)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--l-border-strong)] disabled:pointer-events-none disabled:opacity-50 sm:px-5 sm:text-[14px] [&_.shine-btn__text]:gap-[5px] sm:[&_.shine-btn__text]:gap-2 ${className}`.trim()

  const content = (
    <>
      <style dangerouslySetInnerHTML={{ __html: SHINE_BUTTON_CSS }} />
      <span className="shine-btn__text">{children}</span>
      <span className="shine-btn__border" aria-hidden="true" />
    </>
  )

  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label={ariaLabel} className={classes}>
        {content}
      </a>
    )
  }

  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={ariaLabel} className={classes}>
      {content}
    </button>
  )
}
