import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useDemoProfile } from '../../hooks/useDemoProfile.js';
import { DemoProfileForm } from './DemoProfileForm.jsx';

export function DemoProfileModal() {
  const { isModalOpen, modalMode, profile, closeProfileModal } = useDemoProfile();
  const dialogRef = useRef(null);

  useEffect(() => {
    if (isModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isModalOpen]);

  // Escape to close + focus trap + restore focus
  useEffect(() => {
    if (!isModalOpen) return;

    const previouslyFocused = document.activeElement;

    const focusTimer = setTimeout(() => {
      if (dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length > 0) {
          focusables[0].focus();
        }
      }
    }, 40);

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeProfileModal();
      } else if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus();
      }
    };
  }, [isModalOpen, closeProfileModal]);

  if (!isModalOpen) return null;

  const isEdit = modalMode === 'edit' && Boolean(profile);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="investra-join-modal-title"
      className="fixed inset-0 z-50 overflow-y-auto p-0 sm:p-6 flex items-end sm:items-center justify-center bg-[#030407]/85 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          closeProfileModal();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="relative w-full sm:max-w-[440px] max-h-[92vh] sm:max-h-[min(90vh,720px)] sm:my-auto glass-3 rounded-t-2xl rounded-b-none sm:rounded-2xl border-t sm:border border-[#3C7BEA]/35 shadow-[0_24px_64px_rgba(0,0,0,0.9),0_0_32px_-6px_rgba(21,88,201,0.32)] flex flex-col overflow-hidden animate-fade-up"
      >
        {/* Subtle cobalt hairline top highlight */}
        <div className="h-[1px] bg-gradient-to-r from-transparent via-[#3C7BEA]/70 to-transparent shrink-0" />

        {/* Mobile bottom-sheet handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
          <span className="w-10 h-1 rounded-full bg-white/15" aria-hidden="true" />
        </div>

        {/* Scrollable Content with generous 32px desktop padding */}
        <div className="p-6 sm:p-8 overflow-y-auto flex-1 min-h-0 overscroll-contain space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h2
                id="investra-join-modal-title"
                className="font-serif text-3xl text-[#F2F5FB] leading-tight tracking-tight"
              >
                {isEdit ? 'Edit your profile' : 'Join INVESTRA'}
              </h2>
              <p className="text-sm text-[#A3ADC2] leading-snug">
                {isEdit
                  ? 'Update your investor preferences on this device.'
                  : 'Set up your investor profile in under a minute.'}
              </p>
            </div>

            <button
              type="button"
              onClick={closeProfileModal}
              className="p-1.5 -mr-1 -mt-1 rounded-lg text-[#A3ADC2] hover:text-[#F2F5FB] hover:bg-white/[0.06] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3C7BEA]"
              aria-label="Close profile dialog"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>

          <DemoProfileForm
            key={isEdit ? `edit-${profile.email}` : 'create'}
            mode={isEdit ? 'edit' : 'create'}
            initialProfile={isEdit ? profile : null}
            onSuccess={closeProfileModal}
          />
        </div>
      </div>
    </div>
  );
}

export default DemoProfileModal;
