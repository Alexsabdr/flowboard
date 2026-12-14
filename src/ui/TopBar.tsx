import { useState } from 'react';
import { initials, type Identity } from '@/lib/identity';
import type { Scheme } from '@/lib/scheme';
import { Icon } from './Icon';
import { plural } from '@/lib/time';
import { Logo } from './Logo';
import { Popover } from './Popover';
import { serializeBoard } from '@/model/boardFile';
import { downloadBlob, fileName } from '@/lib/files';
import { toPng } from '@/render/png';
import { toSvg } from '@/render/svg';
import { useEditor, useEditorState, usePalette } from './useEditor';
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
function Presence({ identity, onIdentity }: { identity: Identity; onIdentity: (i: Identity) => void }) {
  const editor = useEditor();
  const { following } = useEditorState();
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
          title={following?.id === p.id ? `Перестать следить за ${p.name}` : `Следить за ${p.name}`}
          aria-label={following?.id === p.id ? `Перестать следить за ${p.name}` : `Следить за ${p.name}`}
          aria-pressed={following?.id === p.id}
          onClick={() => editor.follow(following?.id === p.id ? null : p.id)}
        >
          {initials(p.name)}
        </button>
      ))}
      <Popover
        label={`${identity.name} — это вы. Изменить имя`}
        className={`${styles.avatar} ${styles.self}`}
        buttonStyle={{ background: identity.color }}
        button={initials(identity.name)}
      >
        {(close) => (
          <form
            className={styles.nameForm}
            onSubmit={(e) => {
              e.preventDefault();
              const name = new FormData(e.currentTarget).get('name')?.toString().trim();
              if (name) onIdentity({ ...identity, name: name.slice(0, 24) });
              close();
            }}
          >
            <label htmlFor="self-name">Как вас видят другие</label>
            <input id="self-name" name="name" defaultValue={identity.name} maxLength={24} autoFocus />
          </form>
        )}
      </Popover>
    </div>
  );
}

export function TopBar({
  title,
  onRename,
  identity,
  onIdentity,
  scheme,
  setScheme,
  onHelp,
}: {
  title: string;
  onRename: (t: string) => void;
  identity: Identity;
  onIdentity: (i: Identity) => void;
  scheme: Scheme;
  setScheme: (s: Scheme) => void;
  onHelp: () => void;
}) {
  const editor = useEditor();
  const palette = usePalette();
  const { settings, count, saveState, selection } = useEditorState();
  // with something selected, export takes just that: the menu says so
  const selected = selection.length > 0;
  // the selection if there is one, otherwise the whole board
  const exported = () => (editor.selection.size ? editor.selected() : editor.doc.shapes());
  const exportPng = async () => {
    const blob = await toPng(exported(), editor.lookup, palette);
    if (blob) downloadBlob(fileName(title, 'png'), blob);
  };
  const exportSvg = () =>
    downloadBlob(
      fileName(title, 'svg'),
      new Blob([toSvg(exported(), editor.lookup, palette)], { type: 'image/svg+xml' }),
    );
  // straight into the clipboard, for pasting into a chat or a document
  const copyPng = async () => {
    const blob = await toPng(exported(), editor.lookup, palette);
    if (blob && 'ClipboardItem' in window) await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
  };
  const saveFile = () =>
    downloadBlob(
      fileName(title, 'flowboard.json'),
      new Blob([serializeBoard(title, editor.doc.shapes())], { type: 'application/json' }),
    );
  return (
    <>
      <header className={styles.left}>
        <a href="#/" className={styles.home} aria-label="Все доски" title="Все доски">
          <Icon name="back" />
        </a>
        <Logo size={24} />
        <Title title={title} onRename={onRename} />
        <span className={styles.count} title={`${count} ${plural(count, ['фигура', 'фигуры', 'фигур'])}`}>
          {count}
        </span>
        <span className={styles.save} data-state={saveState} role="status">
          {saveState === 'error' ? 'Не сохранилось' : saveState === 'pending' ? 'Сохраняю…' : 'Сохранено'}
        </span>
      </header>
      <div className={styles.right}>
        <Presence identity={identity} onIdentity={onIdentity} />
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
              {settings.grid && (
                <div className={styles.segment} role="radiogroup" aria-label="Вид сетки">
                  {(
                    [
                      ['dots', 'Точки'],
                      ['lines', 'Клетка'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={settings.gridStyle === value}
                      onClick={() => editor.setSettings({ gridStyle: value })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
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
              <button type="button" role="menuitem" onClick={() => (copyPng(), close())} disabled={count === 0}>
                <Icon name="copy" /> {selected ? 'Копировать выбранное' : 'Копировать картинкой'}
              </button>
              <button type="button" role="menuitem" onClick={() => (exportPng(), close())} disabled={count === 0}>
                <Icon name="download" /> {selected ? 'Выбранное в PNG' : 'Картинка PNG'}
              </button>
              <button type="button" role="menuitem" onClick={() => (exportSvg(), close())} disabled={count === 0}>
                <Icon name="download" /> {selected ? 'Выбранное в SVG' : 'Вектор SVG'}
              </button>
              <button type="button" role="menuitem" onClick={() => (saveFile(), close())}>
                <Icon name="download" /> Файл доски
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
              <button type="button" role="menuitem" onClick={() => (onHelp(), close())}>
                <Icon name="keyboard" /> Клавиши
                <kbd className={styles.kbd}>?</kbd>
              </button>
            </div>
          )}
        </Popover>
      </div>
    </>
  );
}
