import { useRegisterSW } from 'virtual:pwa-register/react';
import { Icon } from '../components/Icon';

export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  if (!needRefresh) return null;
  return (
    <div className="banner banner-info update-banner" role="status">
      <span className="banner-text">
        <Icon name="refresh" size={18} />
        <span>Nueva versión disponible</span>
      </span>
      <div className="row">
        <button className="btn btn-sm" onClick={() => setNeedRefresh(false)}>
          Luego
        </button>
        <button className="btn btn-primary btn-sm" onClick={() => void updateServiceWorker(true)}>
          Recargar
        </button>
      </div>
    </div>
  );
}
