import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router'
import App from './App'
import { useMocks } from './api/config'
import './index.css'

async function bootstrap() {
  if (useMocks) {
    const { worker } = await import('./mocks/browser')
    await worker.start({
      serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
    })
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <HashRouter><App /></HashRouter>
    </StrictMode>,
  )
}

bootstrap().catch((error) => {
  console.error(error)
  document.getElementById('root')!.innerHTML = '<main class="fatal-error"><h1>Не удалось запустить приложение</h1><p>Проверьте поддержку Service Worker и перезагрузите страницу.</p></main>'
})
