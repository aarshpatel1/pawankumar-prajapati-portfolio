import React, { useRef, useState } from 'react';
import { loginAdminWithPin } from '../utils/adminApi';
import { EditorialParens, HeroUnderlineCurve } from './Squiggles';

interface AdminPinGateProps {
  onAuthenticated: () => void;
  onNavigateHome: () => void;
}

const PIN_LENGTH = 6;

export const AdminPinGate: React.FC<AdminPinGateProps> = ({
  onAuthenticated,
  onNavigateHome,
}) => {
  const [digits, setDigits] = useState<string[]>(Array(PIN_LENGTH).fill(''));
  const [showDigits, setShowDigits] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const pinValue = digits.join('');
  const isComplete = pinValue.length === PIN_LENGTH && /^\d{6}$/.test(pinValue);

  const submitPin = async (code: string) => {
    if (!/^\d{6}$/.test(code) || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await loginAdminWithPin(code);
      onAuthenticated();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Incorrect 6-digit password. Please try again.'
      );
      setDigits(Array(PIN_LENGTH).fill(''));
      window.setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 20);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDigitChange = (index: number, raw: string) => {
    setError(null);
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    if (cleaned.length > 1) {
      const nextDigits = Array(PIN_LENGTH).fill('');
      for (let i = 0; i < PIN_LENGTH; i++) {
        nextDigits[i] = cleaned[i] || '';
      }
      setDigits(nextDigits);
      const focusIdx = Math.min(cleaned.length, PIN_LENGTH - 1);
      inputRefs.current[focusIdx]?.focus();
      if (cleaned.length >= PIN_LENGTH) {
        void submitPin(cleaned.slice(0, PIN_LENGTH));
      }
      return;
    }

    const nextDigits = [...digits];
    nextDigits[index] = cleaned;
    setDigits(nextDigits);

    if (index < PIN_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        const next = [...digits];
        next[index] = '';
        setDigits(next);
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = '';
        setDigits(next);
        inputRefs.current[index - 1]?.focus();
      }
      e.preventDefault();
      return;
    }

    if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
      e.preventDefault();
      return;
    }

    if (e.key === 'ArrowRight' && index < PIN_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
      e.preventDefault();
      return;
    }

    if (e.key === 'Enter' && isComplete) {
      void submitPin(pinValue);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, PIN_LENGTH);
    if (!pasted) return;
    e.preventDefault();
    const nextDigits = Array(PIN_LENGTH).fill('');
    for (let i = 0; i < PIN_LENGTH; i++) {
      nextDigits[i] = pasted[i] || '';
    }
    setDigits(nextDigits);
    setError(null);
    const focusIdx = Math.min(pasted.length, PIN_LENGTH - 1);
    inputRefs.current[focusIdx]?.focus();
    if (pasted.length === PIN_LENGTH) {
      void submitPin(pasted);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isComplete) {
      setError('Please enter all 6 digits.');
      return;
    }
    void submitPin(pinValue);
  };

  return (
    <section className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-[1180px] flex-col justify-between px-6 py-10 sm:px-10 md:py-14">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onNavigateHome}
          className="coral-inline-link bg-transparent p-0 font-ui text-[14px]"
        >
          ← back to portfolio
        </button>

        <span className="rounded-[3000px] border-[1.5px] border-dusty-sky bg-white px-4 py-1.5 font-ui text-[12px] text-charcoal">
          Private Route · /admin-pawan
        </span>
      </div>

      <div className="mx-auto my-auto w-full max-w-[560px] py-10">
        <div className="sketch-card animate-modal-enter p-7 sm:p-[48px]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="font-ui text-[13px] text-charcoal">(Protected Folio Room)</p>
              <h1 className="font-editorial mt-1 text-[38px] leading-[1.04] text-black sm:text-[48px]">
                Enter 6-digit <em>passcode</em>
              </h1>
            </div>

            <EditorialParens className="self-start">
              <p className="m-0">Pawankumar’s</p>
              <p className="m-0">private studio</p>
            </EditorialParens>
          </div>

          <HeroUnderlineCurve className="mt-4 w-[180px]" />

          <p className="mt-5 font-ui text-[14px] leading-[1.55] text-charcoal">
            Unlock to manage <strong>My selected works</strong>, upload artwork directly into{' '}
            <code>public/works/</code>, and review contact inquiries stored locally.
          </p>

          <form onSubmit={handleFormSubmit} className="mt-7 space-y-6">
            <div>
              <div className="mb-3 flex items-center justify-between">
                <span className="font-ui text-[13px] text-charcoal">6-Digit Passcode</span>
                <button
                  type="button"
                  onClick={() => setShowDigits((prev) => !prev)}
                  className="coral-inline-link bg-transparent p-0 font-ui text-[12px]"
                >
                  {showDigits ? 'hide digits' : 'show digits'}
                </button>
              </div>

              <div className="grid grid-cols-6 gap-2.5 sm:gap-3.5">
                {digits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      inputRefs.current[index] = el;
                    }}
                    type={showDigits ? 'text' : 'password'}
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="one-time-code"
                    maxLength={6}
                    autoFocus={index === 0}
                    aria-label={`Passcode digit ${index + 1}`}
                    value={digit}
                    onChange={(e) => handleDigitChange(index, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(index, e)}
                    onPaste={handlePaste}
                    className={`h-[56px] w-full rounded-[20px] border-[1.5px] bg-white text-center font-editorial text-[26px] text-black outline-none transition-all sm:h-[64px] sm:text-[30px] ${
                      digit
                        ? 'border-black shadow-[3px_-3px_0px_0px_#81aed9]'
                        : 'border-dusty-sky focus:border-cobalt-wash focus:shadow-[3px_-3px_0px_0px_#81aed9]'
                    }`}
                  />
                ))}
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-[20px] border-[1.5px] border-coral-link/70 bg-white px-4 py-3 font-ui text-[13px] text-black"
              >
                {error}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setDigits(Array(PIN_LENGTH).fill(''));
                  setError(null);
                  inputRefs.current[0]?.focus();
                }}
                className="pill-chip"
              >
                Clear
              </button>

              <button
                type="submit"
                disabled={submitting || !isComplete}
                className="pill-cta flex-1 px-8 py-4 text-[13px] disabled:cursor-not-allowed disabled:opacity-55"
              >
                {submitting ? 'VERIFYING...' : 'UNLOCK ADMIN STUDIO'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <p className="text-center font-ui text-[12px] text-charcoal/80">
        (Pawankumar Prajapati · Editorial Sketchbook Portfolio CMS)
      </p>
    </section>
  );
};
