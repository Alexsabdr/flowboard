import { describe, expect, it } from 'vitest';
import { Doc } from './doc';
import { History } from './history';

function setup() {
  const doc = new Doc('a');
  const history = new History(doc);
  return { doc, history };
}

describe('History', () => {
  it('undoes and redoes creation, edits and deletion', () => {
    const { doc, history } = setup();
    history.update([{ id: 's', fields: { kind: 'rect', x: 0 } }]);
    history.update([{ id: 's', fields: { x: 50 } }]);
    history.update([{ id: 's', fields: { deleted: true } }]);
    expect(doc.get('s')).toBeUndefined();

    history.undo();
    expect(doc.get('s')!.x).toBe(50);
    history.undo();
    expect(doc.get('s')!.x).toBe(0);
    history.undo();
    expect(doc.get('s')).toBeUndefined();
    expect(history.canUndo).toBe(false);

    history.redo();
    history.redo();
    expect(doc.get('s')!.x).toBe(50);
  });

  it('makes one step of a whole drag', () => {
    const { doc, history } = setup();
    history.update([{ id: 's', fields: { kind: 'rect', x: 0 } }]);
    history.transact(() => {
      for (let x = 1; x <= 30; x++) history.update([{ id: 's', fields: { x } }]);
    });
    history.undo();
    expect(doc.get('s')!.x).toBe(0);
  });

  it('records nothing for a drag that ends where it began', () => {
    const { history } = setup();
    history.update([{ id: 's', fields: { kind: 'rect', x: 0 } }]);
    history.transact(() => {
      history.update([{ id: 's', fields: { x: 10 } }]);
      history.update([{ id: 's', fields: { x: 0 } }]);
    });
    history.undo();
    expect(history.canUndo).toBe(false);
  });

  it('takes back only your own edit when someone changed the field since', () => {
    const { doc, history } = setup();
    const other = new Doc('b');
    other.receive(history.update([{ id: 's', fields: { kind: 'rect', text: 'старый' } }]));
    history.update([{ id: 's', fields: { text: 'мой', fill: '#fff' } }]);
    // another tab rewrites the text afterwards
    doc.receive(other.update([{ id: 's', fields: { text: 'чужой' } }]));
    history.undo();
    expect(doc.get('s')).toMatchObject({ text: 'чужой', fill: '#fbf9f3' });
  });

  it('forgets the redo branch after a new edit', () => {
    const { history } = setup();
    history.update([{ id: 's', fields: { kind: 'rect' } }]);
    history.update([{ id: 's', fields: { x: 5 } }]);
    history.undo();
    history.update([{ id: 's', fields: { y: 5 } }]);
    expect(history.canRedo).toBe(false);
  });

  it('remembers a limited number of steps', () => {
    const doc = new Doc('a');
    const history = new History(doc, 3);
    history.update([{ id: 's', fields: { kind: 'rect', x: 0 } }]);
    for (let x = 1; x <= 5; x++) history.update([{ id: 's', fields: { x } }]);
    let steps = 0;
    while (history.canUndo) {
      history.undo();
      steps++;
    }
    expect(steps).toBe(3);
    expect(doc.get('s')!.x).toBe(2);
  });
});
