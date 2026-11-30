import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './socket';
import { preloadAssets, useAssetUrl } from './assets';
import { useStore } from './store';
import { Home } from './screens/Home';
import { Lobby } from './screens/Lobby';
import { Match } from './screens/Match';
import { Leagues } from './screens/Leagues';
import { Toast } from './components/common';
import { installClickSound, useBgm } from './sound';

preloadAssets();
installClickSound();

function App() {
  const view = useStore((s) => s.view);
  const connected = useStore((s) => s.connected);
  const screen = useStore((s) => s.screen);
  const bg = useAssetUrl(view && view.phase !== 'lobby' ? 'brand.bgMatch' : 'brand.bgLobby');
  useBgm(!view || view.phase === 'lobby' ? 'lobby' : view.phase === 'result' || view.phase === 'finished' ? 'result' : 'game');
  return (
    <div
      className="h-full overflow-auto"
      style={
        bg
          ? { backgroundImage: `linear-gradient(rgba(11,15,26,0.55), rgba(11,15,26,0.75)), url(${bg})`, backgroundSize: 'cover', backgroundPosition: 'center', backgroundAttachment: 'fixed' }
          : { background: 'radial-gradient(ellipse at top, #2a1f11 0%, #0b0f1a 60%)' }
      }
    >
      {!view ? screen === 'leagues' ? <Leagues /> : <Home /> : view.phase === 'lobby' ? <Lobby /> : <Match />}
      {view && !connected && (
        <div className="fixed left-1/2 top-3 z-50 -translate-x-1/2 rounded-lg bg-amber-600/90 px-4 py-2 text-sm font-bold">연결이 끊겼습니다. 재접속 중…</div>
      )}
      <Toast />
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
