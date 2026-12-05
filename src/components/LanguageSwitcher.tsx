import React, { useEffect, useId, useRef, useState } from 'react';
import { Languages } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { Language } from '../types';

export const LanguageSwitcher: React.FC = () => {
  const { lang, setLang, t } = useLanguage();
  const triggerId = useId();
  const menuId = useId();
  const anchorName = `--lang-anchor-${triggerId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const enterOnOpenRef = useRef(false);
  const pointerActivatedRef = useRef(false);
  const [isOpen, setIsOpen] = useState(false);

  // Conditionally load Popover API polyfill only on browsers lacking native support
  useEffect(() => {
    if (typeof HTMLElement !== 'undefined' && !Object.hasOwn(HTMLElement.prototype, 'popover')) {
      void import('@oddbird/popover-polyfill');
    }
  }, []);

  // Link explicit CSS anchor-name/position-anchor when ToggleEvent.source is unavailable,
  // and position via JS fallback when CSS Anchor Positioning is unsupported
  useEffect(() => {
    const popoverEl = popoverRef.current;
    const triggerEl = triggerRef.current;
    const groupEl = groupRef.current;
    if (!popoverEl || !triggerEl || !groupEl) return;

    const supportsAnchorCss =
      typeof CSS !== 'undefined' && CSS.supports('position-area', 'block-end');
    const supportsToggleSource =
      typeof ToggleEvent !== 'undefined' && 'source' in ToggleEvent.prototype;

    if (supportsAnchorCss && !supportsToggleSource) {
      triggerEl.style.setProperty('anchor-name', anchorName);
      popoverEl.style.setProperty('position-anchor', anchorName);
    }

    const positionFallback = () => {
      if (supportsAnchorCss) {
        // Verify anchor positioning actually placed the menu near the trigger; if not, apply fixed coords
        const popRect = popoverEl.getBoundingClientRect();
        const trigRect = triggerEl.getBoundingClientRect();
        if (Math.abs(popRect.right - trigRect.right) <= 48 || Math.abs(popRect.left - trigRect.left) <= 48) {
          return;
        }
      }
      const rect = triggerEl.getBoundingClientRect();
      const menuWidth = popoverEl.offsetWidth || 152;
      const menuHeight = popoverEl.offsetHeight || 96;
      const margin = 8;

      let left = rect.right - menuWidth;
      left = Math.max(margin, Math.min(left, window.innerWidth - menuWidth - margin));

      let top = rect.bottom + 6;
      if (top + menuHeight + margin > window.innerHeight && rect.top - menuHeight - 6 >= margin) {
        top = rect.top - menuHeight - 6;
      }

      popoverEl.style.position = 'fixed';
      popoverEl.style.inset = 'auto';
      popoverEl.style.left = `${left}px`;
      popoverEl.style.top = `${top}px`;
    };

    const onToggle = (e: Event) => {
      const toggleEvent = e as Event & { newState?: string };
      const openNow =
        toggleEvent.newState !== undefined
          ? toggleEvent.newState === 'open'
          : popoverEl.matches(':popover-open');

      setIsOpen(openNow);

      if (openNow) {
        positionFallback();
        if (enterOnOpenRef.current) {
          enterOnOpenRef.current = false;
          const firstItem = groupEl.querySelector<HTMLButtonElement>('button:not([disabled])');
          firstItem?.focus({ preventScroll: true });
        }
      } else {
        enterOnOpenRef.current = false;
      }
    };

    const onFocusIn = (e: FocusEvent) => {
      if (!popoverEl.matches(':popover-open')) return;
      const target = e.target as Node | null;
      if (target && !popoverEl.contains(target) && target !== triggerEl) {
        popoverEl.hidePopover?.();
      }
    };

    popoverEl.addEventListener('toggle', onToggle);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      popoverEl.removeEventListener('toggle', onToggle);
      document.removeEventListener('focusin', onFocusIn);
    };
  }, [anchorName]);

  // Progressive fallback for browsers without native focusgroup support
  useEffect(() => {
    const groupEl = groupRef.current;
    if (!groupEl || 'focusGroup' in HTMLElement.prototype) return;

    groupEl.setAttribute('role', 'menu');
    const onKeyDown = (event: KeyboardEvent) => {
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      const items = [...groupEl.querySelectorAll<HTMLButtonElement>('button')].filter(
        (item) => !item.disabled && item.getAttribute('aria-disabled') !== 'true'
      );
      if (items.length === 0) return;
      const current = items.indexOf(document.activeElement as HTMLButtonElement);
      if (current < 0) return;

      const next =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? items.length - 1
            : (current + (event.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length;

      event.preventDefault();
      event.stopImmediatePropagation();
      items[next].focus({ preventScroll: true });
    };

    groupEl.addEventListener('keydown', onKeyDown, true);
    return () => groupEl.removeEventListener('keydown', onKeyDown, true);
  }, []);

  const handleTriggerClick = () => {
    // Only manually toggle when Invoker Commands (`commandfor`) are unsupported
    if (typeof HTMLButtonElement !== 'undefined' && 'commandForElement' in HTMLButtonElement.prototype) {
      return;
    }
    const popoverEl = popoverRef.current;
    const triggerEl = triggerRef.current;
    if (!popoverEl) return;
    try {
      (popoverEl as HTMLElement & { togglePopover: (opts?: { source?: HTMLElement }) => void }).togglePopover(
        triggerEl ? { source: triggerEl } : undefined
      );
    } catch {
      popoverEl.togglePopover?.();
    }
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const popoverEl = popoverRef.current;
    const groupEl = groupRef.current;
    if (!popoverEl || !groupEl) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (popoverEl.matches(':popover-open')) {
        const firstItem = groupEl.querySelector<HTMLButtonElement>('button:not([disabled])');
        firstItem?.focus({ preventScroll: true });
      } else {
        enterOnOpenRef.current = true;
        triggerRef.current?.click();
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (!popoverEl.matches(':popover-open')) {
        enterOnOpenRef.current = true;
      }
    } else if (e.key === 'Escape' && popoverEl.matches(':popover-open')) {
      e.preventDefault();
      popoverEl.hidePopover?.();
    }
  };

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const popoverEl = popoverRef.current;
    if (!popoverEl) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      popoverEl.hidePopover?.();
      triggerRef.current?.focus();
    } else if (e.key === 'Tab') {
      popoverEl.hidePopover?.();
    }
  };

  const handleSelectLanguage = (nextLang: Language) => {
    setLang(nextLang);
    popoverRef.current?.hidePopover?.();
    if (!pointerActivatedRef.current) {
      triggerRef.current?.focus();
    }
    pointerActivatedRef.current = false;
  };

  const options: ReadonlyArray<{ code: Language; label: string }> = [
    { code: 'zh', label: t.lang.zh },
    { code: 'en', label: t.lang.en },
  ];

  return (
    <div className="pointer-events-auto relative">
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={t.lang.switchLabel}
        title={t.lang.switchLabel}
        onClick={handleTriggerClick}
        onKeyDown={handleTriggerKeyDown}
        {...({ commandfor: menuId, command: 'toggle-popover' } as Record<string, string>)}
        className={`flex items-center justify-center px-2.5 py-2.5 sm:py-2 rounded-xl border border-[#8b7355]/30 backdrop-blur-md shadow-[0_4px_16px_rgba(44,36,29,0.12)] transition-colors cursor-pointer ${
          isOpen
            ? 'bg-[#efe7d6] text-[#2c241d]'
            : 'bg-[#faf6ee]/92 hover:bg-[#efe7d6] text-[#4a3e33] hover:text-[#2c241d]'
        }`}
      >
        <Languages className="w-4 h-4 text-[#9e3b2e]" />
      </button>

      {/* Placed immediately after trigger to avoid implicit aria-details */}
      <div
        ref={popoverRef}
        id={menuId}
        {...({ popover: 'auto' } as Record<string, string>)}
        onKeyDown={handleMenuKeyDown}
        className="lang-menu-popover"
      >
        <div
          ref={groupRef}
          {...({ focusgroup: 'menu nomemory' } as Record<string, string>)}
          aria-labelledby={triggerId}
          className="lang-menu-list"
        >
          <div role="group" aria-label={t.lang.menuLabel}>
            {options.map((opt) => {
              const checked = lang === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  role="menuitemradio"
                  aria-checked={checked}
                  onPointerDown={() => {
                    pointerActivatedRef.current = true;
                  }}
                  onPointerMove={(e) => {
                    if (document.elementFromPoint(e.clientX, e.clientY) === e.currentTarget) {
                      e.currentTarget.focus({ preventScroll: true });
                    }
                  }}
                  onClick={() => handleSelectLanguage(opt.code)}
                  className="lang-menu-item"
                >
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
