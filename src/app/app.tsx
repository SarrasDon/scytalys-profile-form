import { ProfileEditor } from '../features/profile';
import { AppProvider } from './provider';

export function App() {
  return (
    <AppProvider>
      <ProfileEditor />
    </AppProvider>
  );
}
