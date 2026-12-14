import { useEffect, useMemo, useState } from 'react';
import { newId } from '@/model/ids';
import { deleteBoard, listBoards, loadContent, saveBoard, saveContent, type BoardMeta } from '@/model/storage';
import { TEMPLATES, type Template } from '@/model/templates';
import { BoardFileError, parseBoard } from '@/model/boardFile';
import { Doc } from '@/model/doc';
import { normalize } from '@/model/search';
import { pickTextFile } from '@/lib/files';
import { boardHref, go } from '@/lib/route';
import type { Scheme } from '@/lib/scheme';
import { ago, plural } from '@/lib/time';
import { DARK, LIGHT } from '@/render/palette';
import { Icon } from '@/ui/Icon';
import { Logo } from '@/ui/Logo';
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

/** A board from a saved file: its shapes become edits of a new document, like any other board. */
async function openFile(): Promise<string | null> {
  const text = await pickTextFile('.json,application/json');
  return text === null ? null : importBoard(text);
}

/** Returns an error to show, or null once the new board is open. */
async function importBoard(text: string): Promise<string | null> {
  try {
    const { title, shapes } = parseBoard(text);
    const doc = new Doc('file');
    doc.update(shapes.map(({ id, ...fields }) => ({ id, fields })));
    const id = newId(8);
    const now = Date.now();
    await saveContent(id, doc.snapshot());
    await saveBoard({ id, title, createdAt: now, updatedAt: now, shapes: shapes.length });
    go(boardHref(id));
    return null;
  } catch (e) {
    return e instanceof BoardFileError ? e.message : 'Не получилось прочитать файл.';
  }
}

export function Boards({ scheme, setScheme }: { scheme: Scheme; setScheme: (s: Scheme) => void }) {
  const [boards, setBoards] = useState<BoardMeta[] | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [dropping, setDropping] = useState(false);
  const shown = boards?.filter((b) => normalize(b.title).includes(normalize(query.trim()))) ?? null;
  const palette = useMemo(() => (scheme === 'dark' ? DARK : LIGHT), [scheme]);

  useEffect(() => {
    document.title = 'Flowboard — доски';
    listBoards().then(setBoards);
  }, []);

  /** A copy to try something out on: same shapes, new id, "(копия)" in the title. */
  const copy = async (b: BoardMeta) => {
    const id = newId(8);
    const now = Date.now();
    await saveContent(id, await loadContent(b.id));
    await saveBoard({ ...b, id, title: `${b.title} (копия)`, createdAt: now, updatedAt: now });
    setBoards(await listBoards());
  };

  const remove = async (id: string) => {
    await deleteBoard(id);
    setConfirm(null);
    setBoards(await listBoards());
  };

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div className={styles.brand}>
          <Logo size={30} />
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

      <main
        className={styles.main}
        data-dropping={dropping || undefined}
        // a board file dropped anywhere on the page opens as a new board
        onDragOver={(e) => {
          if (![...e.dataTransfer.types].includes('Files')) return;
          e.preventDefault();
          setDropping(true);
        }}
        onDragLeave={(e) => e.currentTarget === e.target && setDropping(false)}
        onDrop={async (e) => {
          e.preventDefault();
          setDropping(false);
          const file = e.dataTransfer.files[0];
          if (file) setFileError(await importBoard(await file.text()));
        }}
      >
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
          <div className={styles.labelRow}>
            <h2 id="new" className={styles.label}>
              Новая доска
            </h2>
            <button type="button" className={styles.open} onClick={async () => setFileError(await openFile())}>
              <Icon name="upload" size={16} /> Открыть файл доски
            </button>
          </div>
          {fileError && (
            <p className={styles.error} role="alert">
              {fileError}
            </p>
          )}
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
          {boards && boards.length > 5 && (
            <input
              type="search"
              className={styles.search}
              placeholder="Найти доску по названию"
              aria-label="Найти доску по названию"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          )}
          {boards === null ? null : boards.length === 0 ? (
            <p className={styles.empty}>Пока ни одной. Начните с чистого листа или шаблона выше.</p>
          ) : (
            <ul className={styles.boards}>
              {shown!.map((b) => (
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
                    <span className={styles.actions}>
                      <button
                        type="button"
                        className={styles.trash}
                        aria-label={`Копия «${b.title}»`}
                        title="Сделать копию"
                        onClick={() => copy(b)}
                      >
                        <Icon name="copy" size={18} />
                      </button>
                      <button
                        type="button"
                        className={styles.trash}
                        aria-label={`Удалить «${b.title}»`}
                        onClick={() => setConfirm(b.id)}
                      >
                        <Icon name="trash" size={18} />
                      </button>
                    </span>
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
