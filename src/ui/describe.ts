import type { Shape } from '@/model/types';
import { plural } from '@/lib/time';

const KIND: Record<Shape['kind'], string> = {
  rect: 'прямоугольник',
  ellipse: 'эллипс',
  diamond: 'ромб',
  note: 'стикер',
  text: 'текст',
  path: 'рисунок пером',
  connector: 'связь',
};

/** What a screen reader says about the selection: the canvas itself is a picture to it. */
export function describeSelection(selection: Shape[], lookup: (id: string) => Shape | undefined): string {
  if (selection.length === 0) return 'Ничего не выбрано';
  if (selection.length > 1)
    return `Выбрано ${selection.length} ${plural(selection.length, ['фигура', 'фигуры', 'фигур'])}`;
  const s = selection[0];
  const text = s.text.trim() ? ` «${s.text.trim().slice(0, 80)}»` : '';
  const locked = s.locked ? ', закреплено' : '';
  if (s.kind === 'connector') {
    const name = (id: string | null) => {
      const t = id ? lookup(id)?.text.trim() : '';
      return t ? `«${t.slice(0, 40)}»` : 'пустого места';
    };
    return `Связь${text} от ${name(s.from.shape)} к ${name(s.to.shape)}${locked}`;
  }
  return `${KIND[s.kind][0].toUpperCase()}${KIND[s.kind].slice(1)}${text}${locked}`;
}
