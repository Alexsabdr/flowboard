import { useMemo, useState } from 'react';
import { center } from '@/geometry/box';
import { boxOf } from '@/geometry/shapes';
import { findShapes } from '@/model/search';
import { plural } from '@/lib/time';
import { Icon } from './Icon';
import { useEditor, useEditorState } from './useEditor';
import styles from './Find.module.css';

/** Ctrl+F on a board: finds text in shapes and walks through the matches with Enter. */
export function Find({ onClose }: { onClose: () => void }) {
  const editor = useEditor();
  const { count } = useEditorState();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const matches = useMemo(() => findShapes(editor.doc.shapes(), query), [query, count, editor]);

  const show = (i: number) => {
    const shape = matches[(i + matches.length) % matches.length];
    if (!shape) return;
    setIndex((i + matches.length) % matches.length);
    editor.select([shape.id]);
    editor.centerOn(center(boxOf(shape)));
  };

  return (
    <div className={styles.find} role="search">
      <Icon name="select" size={16} aria-hidden />
      <input
        autoFocus
        className={styles.input}
        placeholder="Найти на доске"
        aria-label="Найти на доске"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setIndex(0);
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter')
            show(index + (e.shiftKey ? -1 : matches.length && editor.selection.has(matches[index]?.id) ? 1 : 0));
          if (e.key === 'Escape') {
            onClose();
            editor.focus();
          }
        }}
      />
      <span className={styles.count} aria-live="polite">
        {query.trim() ? (matches.length ? `${index + 1} из ${matches.length}` : 'нет') : ''}
        <span className="visually-hidden">
          {query.trim() && `${matches.length} ${plural(matches.length, ['совпадение', 'совпадения', 'совпадений'])}`}
        </span>
      </span>
      <button
        type="button"
        className={styles.btn}
        aria-label="Предыдущее"
        disabled={!matches.length}
        onClick={() => show(index - 1)}
      >
        <Icon name="back" size={16} style={{ rotate: '90deg' }} />
      </button>
      <button
        type="button"
        className={styles.btn}
        aria-label="Следующее"
        disabled={!matches.length}
        onClick={() => show(index + 1)}
      >
        <Icon name="back" size={16} style={{ rotate: '-90deg' }} />
      </button>
      <button type="button" className={styles.btn} aria-label="Закрыть поиск" onClick={onClose}>
        <Icon name="close" size={16} />
      </button>
    </div>
  );
}
