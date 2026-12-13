import { useEffect, useRef } from 'react';
import { Icon, type IconName } from './Icon';
import { useEditor, useEditorState } from './useEditor';
import styles from './ContextMenu.module.css';

const mod = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl+';

type Item = { label: string; icon: IconName; keys?: string; run: () => void; danger?: boolean } | 'sep';

/** The right-click menu: what can be done with the selection, or with the board when nothing is picked. */
export function ContextMenu() {
  const editor = useEditor();
  const { menu, selection } = useEditorState();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    ref.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) editor.closeMenu();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        editor.closeMenu();
        editor.focus();
      }
      // arrows walk the items, like a native menu
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const items = [...(ref.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
        const i = items.indexOf(document.activeElement as HTMLButtonElement);
        const next = items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length];
        next?.focus();
      }
    };
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      document.removeEventListener('keydown', key, true);
    };
  }, [menu, editor]);

  if (!menu) return null;
  const locked = selection.length > 0 && selection.every((s) => s.locked);
  const items: Item[] = selection.length
    ? [
        { label: 'Изменить текст', icon: 'pencil', keys: 'Enter', run: () => editor.startEditing(selection[0].id) },
        { label: 'Дублировать', icon: 'copy', keys: `${mod}D`, run: () => editor.duplicateSelection() },
        'sep',
        { label: 'На передний план', icon: 'front', keys: `${mod}]`, run: () => editor.arrange('front') },
        { label: 'На задний план', icon: 'back_', keys: `${mod}[`, run: () => editor.arrange('back') },
        'sep',
        {
          label: locked ? 'Открепить' : 'Закрепить',
          icon: locked ? 'unlock' : 'lock',
          keys: `${mod}L`,
          run: () => editor.toggleLock(),
        },
        { label: 'Показать', icon: 'fit', keys: 'Shift+1', run: () => editor.zoomToFit() },
        'sep',
        { label: 'Удалить', icon: 'trash', keys: 'Del', run: () => editor.deleteSelection(), danger: true },
      ]
    : [
        { label: 'Стикер здесь', icon: 'note', keys: 'N', run: () => placeAt('note') },
        { label: 'Текст здесь', icon: 'text', keys: 'T', run: () => placeAt('text') },
        'sep',
        { label: 'Выделить всё', icon: 'select', keys: `${mod}A`, run: () => editor.selectAll() },
        { label: 'Показать всё', icon: 'fit', keys: 'Shift+1', run: () => editor.zoomToFit() },
      ];
  const visible =
    selection.length === 1 && selection[0].kind !== 'path' && !locked
      ? items
      : items.filter((i) => i === 'sep' || i.icon !== 'pencil');

  function placeAt(kind: 'note' | 'text') {
    const at = editor.toWorld(menu!);
    const id = editor.create(kind, kind === 'note' ? { x: at.x - 84, y: at.y - 84 } : { x: at.x, y: at.y - 16 });
    editor.select([id]);
    editor.startEditing(id);
  }

  // keep the menu on screen near the edges
  const left = Math.min(menu.x, editor.size.width - 250);
  const top = Math.min(menu.y, editor.size.height - visible.length * 34 - 16);

  return (
    <div ref={ref} className={styles.menu} role="menu" aria-label="Действия" style={{ left, top }}>
      {visible.map((item, i) =>
        item === 'sep' ? (
          <hr key={i} />
        ) : (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            data-danger={item.danger || undefined}
            onClick={() => {
              editor.closeMenu();
              item.run();
            }}
          >
            <Icon name={item.icon} size={18} />
            {item.label}
            {item.keys && <kbd>{item.keys}</kbd>}
          </button>
        ),
      )}
    </div>
  );
}
