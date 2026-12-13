import { union } from '@/geometry/box';
import { toScreen } from '@/geometry/camera';
import { FILLS, INK, isBlock } from '@/model/types';
import { shapeBounds } from '@/render/draw';
import { Icon, type IconName } from './Icon';
import { Popover } from './Popover';
import { useEditor, useEditorState, usePalette } from './useEditor';
import styles from './ContextBar.module.css';

const INK_NAMES: Record<string, string> = {
  [INK.graphite]: 'Графит',
  [INK.ink]: 'Чернила',
  [INK.red]: 'Сурик',
  [INK.green]: 'Хвоя',
  [INK.ochre]: 'Охра',
  [INK.violet]: 'Фиалка',
};
const FILL_NAMES: Record<string, string> = {
  [FILLS.none]: 'Без заливки',
  [FILLS.paper]: 'Бумага',
  [FILLS.blue]: 'Небо',
  [FILLS.rose]: 'Глина',
  [FILLS.mint]: 'Мята',
  [FILLS.sand]: 'Песок',
  [FILLS.lilac]: 'Сирень',
};
const WIDTHS = [
  { value: 1, label: 'Тонкая' },
  { value: 1.5, label: 'Обычная' },
  { value: 3, label: 'Жирная' },
];
const SIZES = [
  { value: 13, label: 'S' },
  { value: 16, label: 'M' },
  { value: 20, label: 'L' },
  { value: 28, label: 'XL' },
];

function Swatch({ color, ring }: { color: string; ring?: boolean }) {
  const palette = usePalette();
  const shown = color === 'transparent' ? undefined : palette.tone(color);
  return (
    <span
      className={styles.swatch}
      data-none={color === 'transparent' || undefined}
      data-ring={ring || undefined}
      style={{ background: shown }}
    />
  );
}

function Tool({
  icon,
  label,
  onClick,
  pressed,
  danger,
}: {
  icon: IconName;
  label: string;
  onClick: () => void;
  pressed?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      className={styles.btn}
      data-danger={danger || undefined}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
    >
      <Icon name={icon} />
    </button>
  );
}

/**
 * The contextual bar: floats just above what is selected and offers only what applies to it.
 * Steps aside while something is being dragged or typed.
 */
export function ContextBar() {
  const editor = useEditor();
  const { selection, dragging, editing, menu } = useEditorState();
  if (!selection.length || dragging || editing || menu) return null;

  const area = union(selection.map((s) => shapeBounds(s, editor.lookup)))!;
  const top = toScreen(editor.camera, { x: area.x + area.w / 2, y: area.y });
  const bottom = toScreen(editor.camera, { x: area.x, y: area.y + area.h }).y;
  // above the selection if there is room, otherwise below it
  const y = top.y > 70 ? top.y - 56 : Math.min(bottom + 16, editor.size.height - 120);
  const x = Math.min(Math.max(top.x, 200), editor.size.width - 200);

  const locked = selection.every((s) => s.locked);
  const blocks = selection.filter(isBlock);
  const lines = selection.filter((s) => s.kind === 'connector');
  const stroked = selection.filter((s) => s.kind !== 'note' && s.kind !== 'text');
  const fillable = selection.filter(
    (s) => s.kind === 'rect' || s.kind === 'ellipse' || s.kind === 'diamond' || s.kind === 'note',
  );
  const texty = selection.filter((s) => s.kind !== 'path');
  const first = selection[0];
  const ink = (stroked[0] ?? first).stroke;
  const fill = (fillable[0] ?? first).fill;

  return (
    <div className={styles.bar} style={{ left: x, top: y }} role="toolbar" aria-label="Свойства выделенного">
      {locked ? (
        <>
          <span className={styles.note}>Закреплено</span>
          <Tool icon="unlock" label="Открепить · Ctrl+L" onClick={() => editor.toggleLock()} />
        </>
      ) : (
        <>
          {stroked.length > 0 && (
            <Popover label="Цвет линии" className={styles.btn} button={<Swatch color={ink} ring />}>
              {(close) => (
                <div className={styles.palette}>
                  {Object.values(INK).map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={styles.pick}
                      aria-label={INK_NAMES[c]}
                      title={INK_NAMES[c]}
                      aria-pressed={c === ink}
                      onClick={() => (editor.applyStyle({ stroke: c }), close())}
                    >
                      <Swatch color={c} ring />
                    </button>
                  ))}
                </div>
              )}
            </Popover>
          )}
          {fillable.length > 0 && (
            <Popover label="Заливка" className={styles.btn} button={<Swatch color={fill} />}>
              {(close) => (
                <div className={styles.palette}>
                  {Object.values(FILLS).map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={styles.pick}
                      aria-label={FILL_NAMES[c]}
                      title={FILL_NAMES[c]}
                      aria-pressed={c === fill}
                      onClick={() => (editor.applyStyle({ fill: c }), close())}
                    >
                      <Swatch color={c} />
                    </button>
                  ))}
                </div>
              )}
            </Popover>
          )}
          {stroked.length > 0 && (
            <Popover
              label="Толщина и пунктир"
              className={styles.btn}
              button={<Icon name={first.dash ? 'dash' : 'solid'} />}
            >
              {() => (
                <div className={styles.column}>
                  <div className={styles.row}>
                    {WIDTHS.map((w) => (
                      <button
                        key={w.value}
                        type="button"
                        className={styles.option}
                        aria-pressed={stroked[0].strokeWidth === w.value}
                        onClick={() => editor.applyStyle({ strokeWidth: w.value })}
                      >
                        <span className={styles.weight} style={{ height: w.value + 0.5 }} />
                        {w.label}
                      </button>
                    ))}
                  </div>
                  <div className={styles.row}>
                    <button
                      type="button"
                      className={styles.option}
                      aria-pressed={!stroked[0].dash}
                      onClick={() => editor.applyStyle({ dash: false })}
                    >
                      <Icon name="solid" size={16} /> Сплошная
                    </button>
                    <button
                      type="button"
                      className={styles.option}
                      aria-pressed={stroked[0].dash}
                      onClick={() => editor.applyStyle({ dash: true })}
                    >
                      <Icon name="dash" size={16} /> Пунктир
                    </button>
                  </div>
                </div>
              )}
            </Popover>
          )}
          {texty.length > 0 && (
            <Popover label="Размер текста" className={styles.btn} button={<span className={styles.size}>Aa</span>}>
              {() => (
                <div className={styles.row}>
                  {SIZES.map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      className={styles.option}
                      aria-pressed={texty[0].fontSize === s.value}
                      onClick={() => editor.applyStyle({ fontSize: s.value })}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              )}
            </Popover>
          )}
          {lines.length > 0 && (
            <>
              <span className={styles.sep} />
              <Tool
                icon="straight"
                label="Прямая"
                pressed={lines[0].route === 'straight'}
                onClick={() => editor.applyStyle({ route: 'straight' })}
              />
              <Tool
                icon="elbow"
                label="Под прямым углом"
                pressed={lines[0].route === 'elbow'}
                onClick={() => editor.applyStyle({ route: 'elbow' })}
              />
              <Tool
                icon="arrowStart"
                label="Стрелка в начале"
                pressed={lines[0].arrowStart}
                onClick={() => editor.patchSelection({ arrowStart: !lines[0].arrowStart })}
              />
              <Tool
                icon="arrowEnd"
                label="Стрелка в конце"
                pressed={lines[0].arrowEnd}
                onClick={() => editor.patchSelection({ arrowEnd: !lines[0].arrowEnd })}
              />
            </>
          )}
          {blocks.length > 1 && (
            <>
              <span className={styles.sep} />
              <Popover label="Выровнять" className={styles.btn} button={<Icon name="alignLeft" />}>
                {() => (
                  <div className={styles.grid}>
                    <Tool icon="alignLeft" label="По левому краю" onClick={() => editor.align('left')} />
                    <Tool icon="alignCenter" label="По центру" onClick={() => editor.align('center')} />
                    <Tool icon="alignRight" label="По правому краю" onClick={() => editor.align('right')} />
                    <Tool
                      icon="distributeX"
                      label="Равные промежутки по горизонтали"
                      onClick={() => editor.align('distribute-x')}
                    />
                    <Tool icon="alignTop" label="По верху" onClick={() => editor.align('top')} />
                    <Tool icon="alignMiddle" label="По середине" onClick={() => editor.align('middle')} />
                    <Tool icon="alignBottom" label="По низу" onClick={() => editor.align('bottom')} />
                    <Tool
                      icon="distributeY"
                      label="Равные промежутки по вертикали"
                      onClick={() => editor.align('distribute-y')}
                    />
                  </div>
                )}
              </Popover>
            </>
          )}
          <span className={styles.sep} />
          <Tool icon="front" label="На передний план · Ctrl+]" onClick={() => editor.arrange('front')} />
          <Tool icon="back_" label="На задний план · Ctrl+[" onClick={() => editor.arrange('back')} />
          <Tool icon="copy" label="Дублировать · Ctrl+D" onClick={() => editor.duplicateSelection()} />
          <Tool icon="lock" label="Закрепить · Ctrl+L" onClick={() => editor.toggleLock()} />
          <Tool icon="trash" label="Удалить · Delete" danger onClick={() => editor.deleteSelection()} />
        </>
      )}
    </div>
  );
}
