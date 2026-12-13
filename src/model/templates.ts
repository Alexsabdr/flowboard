import { Doc, type Op } from './doc';
import { FILLS, INK, type ShapeKind, type ShapePatch } from './types';

export interface Template {
  id: string;
  title: string;
  description: string;
  build: () => Op[];
}

/** Builds a template's shapes as edits of a throwaway document, the same way a person would. */
function compose(steps: (add: (kind: ShapeKind, fields: ShapePatch) => string) => void): Op[] {
  const doc = new Doc('template');
  let n = 0;
  steps((kind, fields) => {
    const id = `t${++n}`;
    doc.update([{ id, fields: { kind, z: n, ...fields } }]);
    return id;
  });
  return doc.snapshot();
}

const link = (from: string, to: string, extra: ShapePatch = {}): ShapePatch => ({
  from: { shape: from, point: { x: 0, y: 0 } },
  to: { shape: to, point: { x: 0, y: 0 } },
  route: 'elbow',
  ...extra,
});

export const TEMPLATES: Template[] = [
  {
    id: 'blank',
    title: 'Чистый лист',
    description: 'Пустая доска с сеткой',
    build: () => [],
  },
  {
    id: 'flow',
    title: 'Схема процесса',
    description: 'Начало, шаги, условие и две ветки',
    build: () =>
      compose((add) => {
        const start = add('ellipse', {
          x: 0,
          y: 0,
          w: 160,
          h: 64,
          text: 'Заявка пришла',
          fill: FILLS.mint,
          stroke: INK.green,
        });
        const check = add('rect', { x: 0, y: 140, w: 160, h: 80, text: 'Проверить данные' });
        const ok = add('diamond', { x: 10, y: 300, w: 140, h: 110, text: 'Всё верно?' });
        const yes = add('rect', {
          x: 260,
          y: 315,
          w: 160,
          h: 80,
          text: 'Передать в работу',
          fill: FILLS.blue,
          stroke: INK.ink,
        });
        const no = add('rect', {
          x: 0,
          y: 500,
          w: 160,
          h: 80,
          text: 'Вернуть с комментарием',
          fill: FILLS.rose,
          stroke: INK.red,
        });
        add('connector', link(start, check));
        add('connector', link(check, ok));
        add('connector', link(ok, yes, { text: 'да' }));
        add('connector', link(ok, no, { text: 'нет' }));
        add('note', { x: 480, y: 40, text: 'Срок проверки — один рабочий день' });
      }),
  },
  {
    id: 'retro',
    title: 'Ретроспектива',
    description: 'Три колонки для стикеров команды',
    build: () =>
      compose((add) => {
        const columns = [
          { title: 'Что было хорошо', fill: FILLS.mint, notes: ['Быстро починили сборку', 'Новый формат стендапов'] },
          { title: 'Что мешало', fill: FILLS.rose, notes: ['Долгие ревью'] },
          { title: 'Что попробуем', fill: FILLS.blue, notes: ['Ревью в паре до обеда'] },
        ];
        columns.forEach((c, i) => {
          const x = i * 260;
          add('rect', {
            x: x - 20,
            y: -20,
            w: 240,
            h: 560,
            fill: FILLS.none,
            stroke: INK.graphite,
            dash: true,
            locked: true,
          });
          add('text', { x, y: 0, w: 200, h: 32, text: c.title, fontSize: 20 });
          c.notes.forEach((text, j) => add('note', { x: x + 16, y: 60 + j * 190, w: 168, h: 168, fill: c.fill, text }));
        });
      }),
  },
];
