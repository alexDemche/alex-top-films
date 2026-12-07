import type { MouseEvent } from 'react'
import { useI18n } from '@/shared/i18n'
import { useSearchParams } from '@/shared/lib/useSearchParams'
import type { ListView } from './useListView'
import './ListTabs.css'

interface ListTabsProps {
  view: ListView
  counts: Record<ListView, number>
}

export function ListTabs({ view, counts }: ListTabsProps) {
  const { t } = useI18n()
  const [, update] = useSearchParams()

  const tabs = [
    { id: 'watched', label: t('tabWatched'), href: '?' },
    { id: 'later', label: t('tabLater'), href: '?list=later' },
  ] as const

  function select(event: MouseEvent<HTMLAnchorElement>, id: ListView) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
    event.preventDefault()
    update((next) => {
      if (id === 'later') next.set('list', 'later')
      else next.delete('list')
    })
  }

  return (
    <nav className="list-tabs container" aria-label={t('listsAria')}>
      {tabs.map((tab) => (
        <a
          key={tab.id}
          href={tab.href}
          className="list-tabs__tab"
          aria-current={view === tab.id ? 'page' : undefined}
          onClick={(e) => select(e, tab.id)}
        >
          {tab.label}
          <span className="list-tabs__count">{counts[tab.id]}</span>
        </a>
      ))}
    </nav>
  )
}
