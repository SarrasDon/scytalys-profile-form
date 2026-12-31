import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/app';
import { Button } from './components/ui/button';
import './index.css';

async function enableMocking(): Promise<void> {
  const { worker } = await import('./mocks/browser');
  await worker.start({ onUnhandledRequest: 'bypass' });
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found.');
}

const root = createRoot(rootElement);

void enableMocking()
  .then(() => {
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  })
  .catch((error: unknown) => {
    console.error('Failed to start Mock Service Worker:', error);
    root.render(
      <StrictMode>
        <main className="mx-auto max-w-md px-4 py-16 sm:px-6">
          <div role="alert" className="space-y-4">
            <h1 className="text-lg font-semibold tracking-tight text-ink">
              Unable to start the app
            </h1>
            <p className="text-sm text-ink-muted">
              The mock API service worker could not start in this browser context. Check that
              service workers and site storage are enabled, then reload the page.
            </p>
            <Button onClick={() => window.location.reload()}>Reload page</Button>
          </div>
        </main>
      </StrictMode>,
    );
  });
