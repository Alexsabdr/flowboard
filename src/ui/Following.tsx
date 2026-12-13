import { useEditor, useEditorState } from './useEditor';
import styles from './Following.module.css';

/** While following someone, the screen is framed in their colour and says whose eyes you are using. */
export function Following() {
  const editor = useEditor();
  const { following } = useEditorState();
  if (!following) return null;
  return (
    <div className={styles.frame} style={{ color: following.color }}>
      <div className={styles.badge} style={{ background: following.color }}>
        Вы смотрите глазами: {following.name}
        <button type="button" onClick={() => editor.follow(null)}>
          Хватит
        </button>
      </div>
    </div>
  );
}
