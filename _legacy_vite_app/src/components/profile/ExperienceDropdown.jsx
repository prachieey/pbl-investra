import React, { useState, useRef, useEffect, useId } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { EXPERIENCE_LEVELS } from '../../lib/demoProfileStore.js';

/**
 * Custom keyboard-accessible Experience Level dropdown matching the dark glass theme.
 * Supports: Enter/Space to toggle/select, ArrowUp/ArrowDown/Home/End to navigate, Escape to close.
 */
export function ExperienceDropdown({
  value,
  onChange,
  error,
  disabled = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(() => {
    const idx = EXPERIENCE_LEVELS.findIndex((opt) => opt.value === value);
    return idx >= 0 ? idx : 0;
  });

  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const listboxId = useId();

  const selectedOption = EXPERIENCE_LEVELS.find((opt) => opt.value === value) || null;

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen]);

  const openMenu = () => {
    if (disabled) return;
    const currentIdx = EXPERIENCE_LEVELS.findIndex((opt) => opt.value === value);
    setHighlightedIndex(currentIdx >= 0 ? currentIdx : 0);
    setIsOpen(true);
  };

  const selectOption = (optValue) => {
    onChange(optValue);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (disabled) return;

    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openMenu();
      }
      return;
    }

    switch (e.key) {
      case 'Escape':
        e.preventDefault();
        setIsOpen(false);
        triggerRef.current?.focus();
        break;
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex((prev) => (prev + 1) % EXPERIENCE_LEVELS.length);
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex((prev) => (prev - 1 + EXPERIENCE_LEVELS.length) % EXPERIENCE_LEVELS.length);
        break;
      case 'Home':
        e.preventDefault();
        setHighlightedIndex(0);
        break;
      case 'End':
        e.preventDefault();
        setHighlightedIndex(EXPERIENCE_LEVELS.length - 1);
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        selectOption(EXPERIENCE_LEVELS[highlightedIndex].value);
        break;
      case 'Tab':
        setIsOpen(false);
        break;
      default:
        break;
    }
  };

  return (
    <div className="relative" ref={containerRef} onKeyDown={handleKeyDown}>
      {/* Custom Trigger Button (48px min height) */}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => (isOpen ? setIsOpen(false) : openMenu())}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-activedescendant={isOpen ? `${listboxId}-opt-${highlightedIndex}` : undefined}
        className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white/[0.035] border text-left flex items-center justify-between gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3C7BEA] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D121C] disabled:opacity-50 ${
          error
            ? 'border-[#FF5C70]/60'
            : isOpen
            ? 'border-[#3C7BEA] ring-2 ring-[#3C7BEA]/25'
            : 'border-white/[0.08] hover:border-[#3C7BEA]/45'
        }`}
      >
        <div className="min-w-0 flex-1">
          {selectedOption ? (
            <div>
              <span className="text-sm font-medium text-[#F2F5FB] block truncate leading-tight">
                {selectedOption.label}
              </span>
              <span className="text-[11px] text-[#A3ADC2] block truncate mt-0.5">
                {selectedOption.helper}
              </span>
            </div>
          ) : (
            <span className="text-sm text-[#6B7690]">Choose your level</span>
          )}
        </div>

        <ChevronDown
          className={`w-4 h-4 text-[#6B7690] shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-[#6C9CF5]' : ''
          }`}
          strokeWidth={1.5}
        />
      </button>

      {/* Dropdown Options Panel */}
      {isOpen && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label="Experience level"
          className="absolute left-0 right-0 mt-1.5 z-50 rounded-xl glass-3 border border-[#3C7BEA]/35 p-1.5 space-y-1 shadow-[0_20px_48px_rgba(0,0,0,0.88)] animate-fade-in max-h-64 overflow-y-auto"
        >
          {EXPERIENCE_LEVELS.map((option, idx) => {
            const isSelected = option.value === value;
            const isHighlighted = idx === highlightedIndex;

            return (
              <li
                key={option.value}
                id={`${listboxId}-opt-${idx}`}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setHighlightedIndex(idx)}
                onClick={() => selectOption(option.value)}
                className={`px-3 py-2.5 rounded-lg cursor-pointer flex items-start justify-between gap-2.5 transition-colors ${
                  isSelected
                    ? 'bg-[#1558c9]/25 border border-[#3C7BEA]/40 text-[#F2F5FB]'
                    : isHighlighted
                    ? 'bg-white/[0.06] border border-transparent text-[#F2F5FB]'
                    : 'border border-transparent text-[#A3ADC2] hover:bg-white/[0.04]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <span className="text-xs font-medium text-[#F2F5FB] block">
                    {option.label}
                  </span>
                  <span className="text-[11px] text-[#A3ADC2] block leading-snug mt-0.5">
                    {option.helper}
                  </span>
                </div>

                {isSelected && (
                  <Check className="w-4 h-4 text-[#d4ff24] shrink-0 mt-0.5" strokeWidth={2} />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default ExperienceDropdown;
