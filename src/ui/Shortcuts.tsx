import { useEffect, useRef } from 'react';
import { Icon } from './Icon';
import styles from './Shortcuts.module.css';

const mod = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';

const SECTIONS: { title: string; rows: [string, string[]][] }[] = [
  {
    title: 'Инструменты',
    rows: [
      ['Выбор', ['V']],
      ['Рука', ['H']],
      ['Прямоугольник', ['R']],
      ['Эллипс', ['O']],
      ['Ромб', ['D']],
      ['Стикер', ['N']],
      ['Текст', ['T']],
      ['Связь', ['A']],
      ['Перо', ['P']],
    ],
  },
  {
    title: 'Правка',
    rows: [
      ['Отменить', [mod, 'Z']],
      ['Повторить', [mod, 'Shift', 'Z']],
      ['Дублировать', [mod, 'D']],
      ['Выделить всё', [mod, 'A']],
      ['Закрепить', [mod, 'L']],
      ['Удалить', ['Delete']],
      ['Изменить текст', ['Enter']],
      ['Сдвинуть на 1 / 10', ['←', 'Shift']],
      ['На шаг выше / ниже', [']', '[']],
    ],
  },
  {
    title: 'Вид',
    rows: [
      ['Двигать доску', ['Пробел', 'тянуть']],
      ['Масштаб', [mod, 'колесо']],
      ['Показать всё', ['Shift', '1']],
      ['100%', [mod, '0']],
      ['Найти на доске', [mod, 'F']],
      ['Эта справка', ['?']],
    ],
  },
  {
    title: 'Мышью',
    rows: [
      ['Копия при перетаскивании', ['Alt', 'тянуть']],
      ['Без привязки', [mod, 'тянуть']],
      ['Пропорции', ['Shift', 'ручка']],
      ['От центра', ['Alt', 'ручка']],
      ['Текст на пустом месте', ['двойной щелчок']],
    ],
  },
];

/** Every shortcut in one sheet, opened with «?». A real <dialog>: focus is trapped and Escape closes it. */
export function Shortcuts({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    // an old browser without modal dialogs still gets the sheet, just not modal
    if (!dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }
    return () => dialog.close?.();
  }, []);
  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby="shortcuts-title"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <header className={styles.head}>
        <h2 id="shortcuts-title">Клавиши</h2>
        <button type="button" className={styles.close} onClick={onClose} aria-label="Закрыть">
          <Icon name="close" />
        </button>
      </header>
      <div className={styles.grid}>
        {SECTIONS.map((section) => (
          <section key={section.title}>
            <h3>{section.title}</h3>
            <dl>
              {section.rows.map(([label, keys]) => (
                <div key={label} className={styles.row}>
                  <dt>{label}</dt>
                  <dd>
                    {keys.map((k) => (
                      <kbd key={k}>{k}</kbd>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </dialog>
  );
}
