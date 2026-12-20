import { useEffect, useState } from 'react';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { api, getAuthToken } from './services/api';

export function App() {
  const [authChecked, setAuthChecked] = useState(() => !getAuthToken());
  const [username, setUsername] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (getAuthToken()) {
      api
        .me()
        .then((res) => {
          if (active) setUsername(res.username);
        })
        .catch(() => {
          if (active) setUsername(null);
        })
        .finally(() => {
          if (active) setAuthChecked(true);
        });
    }

    const handleUnauthorized = () => setUsername(null);
    window.addEventListener('nightwatch:unauthorized', handleUnauthorized);
    return () => {
      active = false;
      window.removeEventListener('nightwatch:unauthorized', handleUnauthorized);
    };
  }, []);

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#040805] font-mono-hud text-xs text-[#5eff9b]">
        INITIALIZING NIGHTWATCH AI CONSOLE...
      </div>
    );
  }

  if (!username) {
    return <LoginPage onLoginSuccess={(user) => setUsername(user)} />;
  }

  return (
    <DashboardPage
      username={username}
      onLogout={async () => {
        await api.logout();
        setUsername(null);
      }}
    />
  );
}

export default App;
