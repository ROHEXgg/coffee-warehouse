import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { toDateOnly } from '../domain/dates'

interface DataContextValue {
  version: number
  today: string
  refreshData: () => void
}

const DataContext = createContext<DataContextValue | null>(null)

export function DataProvider({ children }: { children: ReactNode }) {
  const [version, setVersion] = useState(0)
  const [today, setToday] = useState(toDateOnly())
  const refreshData = useCallback(() => setVersion((value) => value + 1), [])

  useEffect(() => {
    const checkDate = () => {
      const current = toDateOnly()
      setToday((previous) => {
        if (previous !== current) refreshData()
        return current
      })
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkDate()
        refreshData()
      }
    }
    window.addEventListener('focus', onVisibility)
    document.addEventListener('visibilitychange', onVisibility)
    const timer = window.setInterval(checkDate, 60_000)
    return () => {
      window.removeEventListener('focus', onVisibility)
      document.removeEventListener('visibilitychange', onVisibility)
      window.clearInterval(timer)
    }
  }, [refreshData])

  const value = useMemo(() => ({ version, today, refreshData }), [version, today, refreshData])
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData(): DataContextValue {
  const value = useContext(DataContext)
  if (!value) throw new Error('useData должен использоваться внутри DataProvider')
  return value
}
