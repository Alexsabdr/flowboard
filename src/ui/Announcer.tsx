import { useEditor, useEditorState } from './useEditor';
import { describeSelection } from './describe';

/** A polite live region: tells a screen reader what got selected, since it cannot see the canvas. */
export function Announcer() {
  const editor = useEditor();
  const { selection } = useEditorState();
  return (
    <div className="visually-hidden" aria-live="polite" aria-atomic>
      {describeSelection(selection, editor.lookup)}
    </div>
  );
}
