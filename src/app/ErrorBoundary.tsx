import { Component, type ReactNode } from 'react';

/**
 * If drawing or a panel throws, the page says so and offers a way out instead of going blank.
 * The boards themselves are safe in IndexedDB: a reload brings them back.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div
        role="alert"
        style={{ display: 'grid', placeContent: 'center', gap: 12, height: '100%', padding: 24, textAlign: 'center' }}
      >
        <h1 style={{ margin: 0, fontSize: 22 }}>Что-то сломалось</h1>
        <p style={{ margin: 0, color: 'var(--ink-soft)', maxWidth: '44ch' }}>
          Доски сохранены в браузере и никуда не делись. Обновите страницу или вернитесь к списку.
        </p>
        <code style={{ font: '12px var(--mono)', color: 'var(--ink-faint)' }}>{this.state.error.message}</code>
        <p style={{ margin: 0, display: 'flex', gap: 16, justifyContent: 'center' }}>
          <button type="button" onClick={() => location.reload()}>
            Обновить
          </button>
          <a href="#/" onClick={() => this.setState({ error: null })} style={{ color: 'var(--accent-ink)' }}>
            К списку досок
          </a>
        </p>
      </div>
    );
  }
}
