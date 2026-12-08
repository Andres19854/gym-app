import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Icon } from '../components/Icon';

interface Props {
  children: ReactNode;
  // Al cambiar (p. ej. la ruta), el aviso de error se descarta y se vuelve a intentar.
  resetKey?: string;
}

interface State {
  failed: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  componentDidUpdate(prev: Props) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  private goHome = () => {
    const hash = window.location.hash;
    if (hash === '' || hash === '#' || hash === '#/') {
      // Ya estamos en la raíz: restablecer solo volvería a pintar la misma página rota.
      window.location.reload();
      return;
    }
    window.location.hash = '#/';
    this.setState({ failed: false });
  };

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="empty">
        <div className="empty-icon" aria-hidden="true">
          <Icon name="alert" size={30} />
        </div>
        <h1 style={{ fontSize: 'var(--fs-xl)', marginBottom: 8 }}>Algo ha fallado</h1>
        <p>Ha ocurrido un error inesperado. Tus datos siguen guardados en este móvil.</p>
        <button className="btn btn-primary btn-block" onClick={this.goHome}>
          Volver al inicio
        </button>
        <a className="btn btn-block" href="#/more/backup">
          Copia de seguridad
        </a>
      </div>
    );
  }
}
