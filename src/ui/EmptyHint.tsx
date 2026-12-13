import { useEditorState } from './useEditor';
import styles from './EmptyHint.module.css';

/** A blank board says how to start, then gets out of the way for good. */
export function EmptyHint() {
  const { count, editing, tool } = useEditorState();
  if (count > 0 || editing) return null;
  return (
    <div className={styles.hint} data-faded={tool !== 'select' || undefined}>
      <p className={styles.title}>Чистый лист</p>
      <p>
        Возьмите фигуру слева — <kbd>R</kbd> прямоугольник, <kbd>N</kbd> стикер, <kbd>A</kbd> связь —
        <br />
        или дважды щёлкните, чтобы написать текст.
      </p>
    </div>
  );
}
