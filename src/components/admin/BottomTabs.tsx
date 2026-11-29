import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { Icon } from '@var-ui/react'
import { tab as tabStyle, tabBar, tabList } from './admin.styles'

export interface BottomTab<T extends string> {
  value: T
  label: string
  icon: ReactNode
}

interface BottomTabsProps<T extends string> {
  tabs: BottomTab<T>[]
  value: T
  onChange: (value: T) => void
}

/**
 * Phone tab bar (ARIA tabs pattern). Var UI's TabList is a top-of-page nav strip with
 * side-by-side icon + label; a bottom bar needs stacked labels and real tab/tabpanel
 * semantics, so this small app component owns both.
 */
export function BottomTabs<T extends string>({ tabs, value, onChange }: BottomTabsProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  const onKeyDown = (e: KeyboardEvent, index: number) => {
    const last = tabs.length - 1
    const next =
      e.key === 'ArrowRight' ? (index === last ? 0 : index + 1)
      : e.key === 'ArrowLeft' ? (index === 0 ? last : index - 1)
      : e.key === 'Home' ? 0
      : e.key === 'End' ? last
      : null
    if (next === null) return
    e.preventDefault()
    onChange(tabs[next].value)
    refs.current[next]?.focus()
  }

  return (
    <nav className={tabBar} aria-label="Sections">
      <div role="tablist" aria-label="Sections" className={tabList}>
        {tabs.map((t, i) => {
          const selected = t.value === value
          return (
            <button
              key={t.value}
              ref={(el) => {
                refs.current[i] = el
              }}
              type="button"
              role="tab"
              id={`tab-${t.value}`}
              aria-selected={selected}
              aria-controls={t.value}
              tabIndex={selected ? 0 : -1}
              className={tabStyle}
              onClick={() => onChange(t.value)}
              onKeyDown={(e) => onKeyDown(e, i)}
            >
              <Icon size="lg">{t.icon}</Icon>
              {t.label}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
