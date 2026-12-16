import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../api/client'
import { useData } from './DataContext'

export function useApi<T>(loader: () => Promise<T>, key = '') {
  const { version } = useData()
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<{ data: T | null; loading: boolean; error: ApiError | null }>({
    data: null, loading: true, error: null,
  })
  const loaderRef = useRef(loader)
  useEffect(() => { loaderRef.current = loader }, [loader])

  useEffect(() => {
    let active = true
    loaderRef.current()
      .then((data) => { if (active) setState({ data, loading: false, error: null }) })
      .catch((error: unknown) => {
        if (!active) return
        const apiError = error instanceof ApiError ? error : new ApiError(0, 'UNKNOWN_ERROR', 'Неизвестная ошибка')
        setState((previous) => ({ ...previous, loading: false, error: apiError }))
      })
    return () => { active = false }
  }, [version, attempt, key])

  const retry = () => {
    setState((previous) => ({ ...previous, loading: true, error: null }))
    setAttempt((value) => value + 1)
  }
  return { ...state, retry }
}
