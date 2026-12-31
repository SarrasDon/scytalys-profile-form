import { clearProfileDraft, ProfileEditor } from '../features/profile';
import { resetMockServerProfile } from '../mocks/db';
import { NetworkSimulatorBar } from './network-simulator-bar';
import { AppProvider } from './provider';

export function App() {
  const handleReset = () => {
    resetMockServerProfile();
    clearProfileDraft();
    window.location.reload();
  };

  return (
    <AppProvider>
      <div className="min-h-screen pb-40 sm:pb-28">
        <ProfileEditor />
        <NetworkSimulatorBar onReset={handleReset} />
      </div>
    </AppProvider>
  );
}
