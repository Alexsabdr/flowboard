import { useEffect, useMemo, useState } from 'react';
import { newId } from '@/model/ids';
import { deleteBoard, listBoards, loadContent, saveBoard, saveContent, type BoardMeta } from '@/model/storage';
import { TEMPLATES, type Template } from '@/model/templates';
import { boardHref, go } from '@/lib/route';
import type { Scheme } from '@/lib/scheme';
import { ago, plural } from '@/lib/time';
import { DARK, LIGHT } from '@/render/palette';
import { Icon } from '@/ui/Icon';
import { Thumbnail } from '@/ui/Thumbnail';
import styles from './Boards.module.css';

async function createFrom(template: Template) {
  const id = newId(8);
  const now = Date.now();
  const ops = template.build();
  await saveContent(id, ops);
  const title = template.id === 'blank' ? 'Без названия' : template.title;
  await saveBoard({ id, title, createdAt: now, updatedAt: now, shapes: new Set(ops.map((o) => o.id)).size });
  go(boardHref(id));
}

export function Boards({ scheme, setScheme }: { scheme: Scheme; setScheme: (s: Scheme) => void }) {
  const [boards, setBoards] = useState<BoardMeta[] | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const palette = useMemo(() => (scheme === 'dark' ? DARK : LIGHT), [scheme]);

  useEffect(() => {
    document.title = 'Flowboard — доски';
    listBoards().then(setBoards);
  }, []);

  const remove = async (id: string) => {
    await deleteBoard(id);
    setConfirm(null);
    setBoards(await listBoards());
  };

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div className={styles.brand}>
          <span className={styles.mark} aria-hidden>
            ◇
          </span>
          Flowboard
        </div>
        <button
          type="button"
          className={styles.scheme}
          onClick={() => setScheme(scheme === 'dark' ? 'light' : 'dark')}
          aria-label={scheme === 'dark' ? 'Дневная тема' : 'Вечерняя тема'}
          title={scheme === 'dark' ? 'Дневная тема' : 'Вечерняя тема'}
        >
          <Icon name={scheme === 'dark' ? 'sun' : 'moon'} />
        </button>
      </header>

      <main className={styles.main}>
        <section className={styles.intro}>
          <h1>
            Схемы, стикеры и стрелки —<br />
            <em>вдвоём, в соседних вкладках</em>
          </h1>
          <p>
            Доски живут в этом браузере. Откройте одну доску в двух окнах: правки, курсоры и выделение видны сразу, без
            сервера.
          </p>
        </section>

        <section aria-labelledby="new">
          <h2 id="new" className={styles.label}>
            Новая доска
          </h2>
          <ul className={styles.templates}>
            {TEMPLATES.map((t) => (
              <li key={t.id}>
                <button type="button" className={styles.template} onClick={() => createFrom(t)}>
                  <span className={styles.preview}>
                    <Thumbnail load={async () => t.build()} palette={palette} version={t.id} />
                  </span>
                  <span className={styles.templateTitle}>
                    <Icon name="plus" size={16} /> {t.title}
                  </span>
                  <span className={styles.templateText}>{t.description}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="mine">
          <h2 id="mine" className={styles.label}>
            Ваши доски {boards && boards.length > 0 && <span className={styles.total}>{boards.length}</span>}
          </h2>
          {boards === null ? null : boards.length === 0 ? (
            <p className={styles.empty}>Пока ни одной. Начните с чистого листа или шаблона выше.</p>
          ) : (
            <ul className={styles.boards}>
              {boards.map((b) => (
                <li key={b.id} className={styles.card}>
                  <a href={boardHref(b.id)} className={styles.cardLink}>
                    <span className={styles.preview}>
                      <Thumbnail load={() => loadContent(b.id)} palette={palette} version={b.updatedAt} />
                    </span>
                    <span className={styles.cardTitle}>{b.title}</span>
                    <span className={styles.meta}>
                      {ago(b.updatedAt)} · {b.shapes} {plural(b.shapes, ['фигура', 'фигуры', 'фигур'])}
                    </span>
                  </a>
                  {confirm === b.id ? (
                    <div className={styles.confirm} role="alert">
                      <span>Удалить доску насовсем?</span>
                      <button type="button" className={styles.danger} onClick={() => remove(b.id)}>
                        Удалить
                      </button>
                      <button type="button" onClick={() => setConfirm(null)}>
                        Отмена
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className={styles.trash}
                      aria-label={`Удалить «${b.title}»`}
                      onClick={() => setConfirm(b.id)}
                    >
                      <Icon name="trash" size={18} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
