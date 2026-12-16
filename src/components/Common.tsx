import type { ReactNode } from 'react'
import { CircleAlert, Inbox, LoaderCircle, RefreshCw } from 'lucide-react'
import { ApiError } from '../api/client'

export function PageHeader({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  return (
    <header className="page-header">
      <div><h1>{title}</h1><p>{description}</p></div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  )
}

export function LoadingState() {
  return <div className="state-block" role="status"><LoaderCircle className="spin" size={28} /><p>Загружаем данные…</p></div>
}

export function ErrorState({ error, onRetry }: { error: ApiError; onRetry: () => void }) {
  return (
    <div className="state-block state-error" role="alert">
      <CircleAlert size={30} />
      <h2>Не удалось загрузить данные</h2>
      <p>{error.message}</p>
      <button className="button button-secondary" onClick={onRetry}><RefreshCw size={17} />Повторить</button>
    </div>
  )
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return <div className="state-block"><Inbox size={30} /><h2>{title}</h2><p>{text}</p>{action}</div>
}

export function StatusBadge({ tone, children }: { tone: 'green' | 'amber' | 'red' | 'gray'; children: ReactNode }) {
  return <span className={`status status-${tone}`}>{children}</span>
}

export function FieldError({ children }: { children?: ReactNode }) {
  return children ? <span className="field-error" role="alert">{children}</span> : null
}
