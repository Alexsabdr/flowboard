import { useState } from 'react';
import { initials, type Identity } from '@/lib/identity';
import type { Scheme } from '@/lib/scheme';
import { Icon } from './Icon';
import { Popover } from './Popover';
import { useEditor, useEditorState } from './useEditor';
import styles from './TopBar.module.css';

function Title({ title, onRename }: { title: string; onRename: (t: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const next = draft?.trim();
    if (next && next !== title) onRename(next);
    setDraft(null);
  };
  return (
    <input
      className={styles.title}
      aria-label="Название доски"
      value={draft ?? title}
      size={Math.max((draft ?? title).length, 6)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          setDraft(null);
          requestAnimationFrame(() => e.currentTarget?.blur());
        }
      }}
    />
  );
}

/** Who is on the board right now: you first, then everyone in other tabs. */
function Presence({ identity }: { identity: Identity }) {
  const editor = useEditor();
  useEditorState();
  const peers = editor.peers;
  return (
    <div
      className={styles.presence}
      aria-label={`На доске: ${[identity.name + ' (вы)', ...peers.map((p) => p.name)].join(', ')}`}
    >
      {peers.map((p) => (
        <button
          key={p.id}
          type="button"
          className={styles.avatar}
          style={{ background: p.color }}
          title={`${p.name} — показать, где`}
          onClick={() => p.cursor && editor.centerOn(p.cursor)}
        >
          {initials(p.name)}
        </button>
      ))}
      <span
        className={styles.avatar}
        data-self
        style={{ background: identity.color }}
        title={`${identity.name} — это вы`}
      >
        {initials(identity.name)}
      </span>
    </div>
  );
}

export function TopBar({
  title,
  onRename,
  identity,
  scheme,
  setScheme,
}: {
  title: string;
  onRename: (t: string) => void;
  identity: Identity;
  scheme: Scheme;
  setScheme: (s: Scheme) => void;
}) {
  const editor = useEditor();
  const { settings, count } = useEditorState();
  return (
    <>
      <header className={styles.left}>
        <a href="#/" className={styles.home} aria-label="Все доски" title="Все доски">
          <Icon name="back" />
        </a>
        <span className={styles.logo} aria-hidden>
          ◇
        </span>
        <Title title={title} onRename={onRename} />
        <span className={styles.count}>{count}</span>
      </header>
      <div className={styles.right}>
        <Presence identity={identity} />
        <Popover label="Ещё" className={styles.menuBtn} button={<Icon name="more" />}>
          {(close) => (
            <div className={styles.menu} role="menu">
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={settings.grid}
                onClick={() => editor.setSettings({ grid: !settings.grid })}
              >
                <Icon name="grid" /> Сетка
                <span className={styles.check} />
              </button>
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={settings.snap}
                onClick={() => editor.setSettings({ snap: !settings.snap })}
              >
                <Icon name="magnet" /> Привязка и направляющие
                <span className={styles.check} />
              </button>
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={settings.minimap}
                onClick={() => editor.setSettings({ minimap: !settings.minimap })}
              >
                <Icon name="layers" /> Мини-карта
                <span className={styles.check} />
              </button>
              <hr />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setScheme(scheme === 'dark' ? 'light' : 'dark');
                  close();
                }}
              >
                <Icon name={scheme === 'dark' ? 'sun' : 'moon'} />{' '}
                {scheme === 'dark' ? 'Дневная тема' : 'Вечерняя тема'}
              </button>
            </div>
          )}
        </Popover>
      </div>
    </>
  );
}
