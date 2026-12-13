import { useLayoutEffect, useRef } from 'react';
import { toScreen } from '@/geometry/camera';
import { routeConnector, routeMiddle } from '@/geometry/connector';
import { FONT } from '@/render/draw';
import { LINE_HEIGHT } from '@/render/text';
import { useEditor, useEditorState } from './useEditor';
import styles from './TextEditor.module.css';

/**
 * A textarea laid exactly over the shape, at the shape's font size times the zoom: typing looks like typing
 * on the board. The canvas hides the shape's own text meanwhile.
 */
/** A textarea cannot centre its text vertically: pad its top by half the room left over. */
function centre(area: HTMLTextAreaElement) {
  if (!area.dataset.centred) return;
  area.style.paddingTop = '0px';
  area.style.paddingBottom = '0px';
  const room = area.clientHeight - area.scrollHeight;
  area.style.paddingTop = `${Math.max(room / 2, 0)}px`;
}

export function TextEditor() {
  const editor = useEditor();
  const { editing, zoom } = useEditorState();
  const ref = useRef<HTMLTextAreaElement>(null);
  const shape = editing ? editor.doc.get(editing) : undefined;

  useLayoutEffect(() => {
    const area = ref.current;
    if (!area) return;
    area.focus();
    area.select();
    centre(area);
  }, [editing]);

  if (!shape) return null;
  const isLine = shape.kind === 'connector';
  const pad = shape.kind === 'text' ? 2 : 12;
  const topLeft = toScreen(editor.camera, { x: shape.x, y: shape.y });
  const fontSize = shape.fontSize * zoom;
  const centred = shape.kind === 'rect' || shape.kind === 'ellipse' || shape.kind === 'diamond' || isLine;

  const style: React.CSSProperties = isLine
    ? (() => {
        // a line's label is typed where it will be drawn: at the middle of the route
        const p = toScreen(editor.camera, routeMiddle(routeConnector(shape, editor.lookup)));
        const h = fontSize * 1.8;
        return {
          left: p.x - 90,
          top: p.y - h / 2,
          width: 180,
          height: h,
          padding: 0,
          background: 'var(--sheet)',
          borderRadius: 4,
        };
      })()
    : {
        left: topLeft.x,
        top: topLeft.y,
        width: shape.w * zoom,
        height: shape.h * zoom,
        padding: pad * zoom,
      };

  const finish = () => {
    editor.commitEditing();
    editor.focus();
  };

  return (
    <textarea
      ref={ref}
      className={styles.editor}
      data-centred={centred || undefined}
      aria-label="Текст фигуры"
      defaultValue={shape.text}
      spellCheck
      style={{
        ...style,
        fontSize,
        lineHeight: LINE_HEIGHT,
        fontFamily: FONT,
        fontWeight: shape.kind === 'note' ? 500 : 450,
      }}
      onInput={(e) => {
        const area = e.currentTarget;
        // a text box grows downwards as you type, as on paper
        const grow = shape.kind === 'text' || shape.kind === 'note' ? (area.scrollHeight + 1) / zoom : undefined;
        editor.setText(shape.id, area.value, grow);
        centre(area);
      }}
      onBlur={finish}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey))) {
          e.preventDefault();
          finish();
        }
      }}
    />
  );
}
