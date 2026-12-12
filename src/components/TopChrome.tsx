import React, { useEffect, useRef, useState } from 'react';

export interface TopChromeProps {
  canGoBack: boolean;
  muted: boolean;
  onLeftAction: () => void;
  onToggleMute: () => void;
  onRestart: () => void;
  onPreviewInbound: () => void;
}

export const TopChrome: React.FC<TopChromeProps> = ({
  canGoBack,
  muted,
  onLeftAction,
  onToggleMute,
  onRestart,
  onPreviewInbound,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  return (
    <header className="top-chrome" ref={menuRef}>
      <button
        type="button"
        className="chrome-icon-btn"
        aria-label={canGoBack ? 'Назад к предыдущему вопросу' : 'Сбросить'}
        onClick={onLeftAction}
      >
        {canGoBack ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        ) : (
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        )}
      </button>

      <div className="chrome-title">Проверка на 18+</div>

      <button
        type="button"
        className="chrome-icon-btn"
        aria-label="Меню"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((prev) => !prev)}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="12" cy="5.5" r="1.75" />
          <circle cx="12" cy="12" r="1.75" />
          <circle cx="12" cy="18.5" r="1.75" />
        </svg>
      </button>

      {menuOpen && (
        <div className="chrome-menu-popover" role="menu">
          <button
            type="button"
            className="chrome-menu-item"
            role="menuitem"
            onClick={() => {
              onToggleMute();
              setMenuOpen(false);
            }}
          >
            <span>Звуковые эффекты</span>
            <span className="chrome-menu-badge">{muted ? 'ВЫКЛ' : 'ВКЛ'}</span>
          </button>
          <button
            type="button"
            className="chrome-menu-item"
            role="menuitem"
            onClick={() => {
              onRestart();
              setMenuOpen(false);
            }}
          >
            <span>Начать с 1-го вопроса</span>
          </button>
          <button
            type="button"
            className="chrome-menu-item"
            role="menuitem"
            onClick={() => {
              onPreviewInbound();
              setMenuOpen(false);
            }}
          >
            <span>Челлендж от друга</span>
            <span className="chrome-menu-badge">DEMO</span>
          </button>
        </div>
      )}
    </header>
  );
};
