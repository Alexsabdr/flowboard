import { Icon } from './Icon';
import { useEditor, useEditorState } from './useEditor';
import styles from './Zoom.module.css';

/** Bottom corners: undo and redo on the left, zoom on the right. */
export function Zoom() {
  const editor = useEditor();
  const { zoom, canUndo, canRedo } = useEditorState();
  return (
    <>
      <div className={`${styles.bar} ${styles.left}`}>
        <button
          type="button"
          className={styles.btn}
          disabled={!canUndo}
          onClick={() => editor.undo()}
          aria-label="Отменить"
          title="Отменить · Ctrl+Z"
        >
          <Icon name="undo" />
        </button>
        <button
          type="button"
          className={styles.btn}
          disabled={!canRedo}
          onClick={() => editor.redo()}
          aria-label="Повторить"
          title="Повторить · Ctrl+Shift+Z"
        >
          <Icon name="redo" />
        </button>
      </div>
      <div className={`${styles.bar} ${styles.right}`}>
        <button type="button" className={styles.btn} onClick={() => editor.zoomBy(0.8)} aria-label="Отдалить">
          <Icon name="minus" />
        </button>
        <button type="button" className={styles.value} onClick={() => editor.zoomTo(1)} title="Сбросить до 100%">
          {Math.round(zoom * 100)}%
        </button>
        <button type="button" className={styles.btn} onClick={() => editor.zoomBy(1.25)} aria-label="Приблизить">
          <Icon name="plus" />
        </button>
        <span className={styles.sep} />
        <button
          type="button"
          className={styles.btn}
          onClick={() => editor.zoomToFit()}
          aria-label="Показать всё"
          title="Показать всё · Shift+1"
        >
          <Icon name="fit" />
        </button>
      </div>
    </>
  );
}
