import type { ToolName } from '@/editor/types';
import { Icon, type IconName } from './Icon';
import { useEditor, useEditorState } from './useEditor';
import styles from './Toolbar.module.css';

const GROUPS: { tool: ToolName; icon: IconName; label: string; key: string }[][] = [
  [
    { tool: 'select', icon: 'select', label: 'Выбор', key: 'V' },
    { tool: 'hand', icon: 'hand', label: 'Рука', key: 'H' },
  ],
  [
    { tool: 'rect', icon: 'rect', label: 'Прямоугольник', key: 'R' },
    { tool: 'ellipse', icon: 'ellipse', label: 'Эллипс', key: 'O' },
    { tool: 'diamond', icon: 'diamond', label: 'Ромб — условие', key: 'D' },
  ],
  [
    { tool: 'note', icon: 'note', label: 'Стикер', key: 'N' },
    { tool: 'text', icon: 'text', label: 'Текст', key: 'T' },
  ],
  [
    { tool: 'connector', icon: 'connector', label: 'Связь', key: 'A' },
    { tool: 'pen', icon: 'pen', label: 'Перо', key: 'P' },
  ],
];

/** The pencil case on the left: one tool at a time, each with its key. */
export function Toolbar() {
  const editor = useEditor();
  const { tool, toolLocked } = useEditorState();
  return (
    <div className={styles.toolbar} role="toolbar" aria-label="Инструменты" aria-orientation="vertical">
      {GROUPS.map((group, i) => (
        <div key={i} className={styles.group}>
          {group.map((t) => (
            <button
              key={t.tool}
              type="button"
              className={styles.tool}
              aria-pressed={tool === t.tool}
              aria-label={t.label}
              aria-keyshortcuts={t.key}
              data-locked={(tool === t.tool && toolLocked) || undefined}
              onClick={() => editor.setTool(t.tool)}
              onDoubleClick={() => editor.setTool(t.tool, true)}
            >
              <Icon name={t.icon} />
              <span className={styles.tip} aria-hidden>
                {t.label}
                <kbd>{t.key}</kbd>
              </span>
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
