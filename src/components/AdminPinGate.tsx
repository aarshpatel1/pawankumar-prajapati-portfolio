import React, { useRef, useState } from 'react';
import { loginAdminWithPassword } from '../utils/adminApi';
import { EditorialParens, HeroUnderlineCurve } from './Squiggles';

interface AdminPinGateProps {
  onAuthenticated: () => void;
  onNavigateHome: () => void;
}

export const AdminPinGate: React.FC<AdminPinGateProps> = ({
  onAuthenticated,
  onNavigateHome,
}) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const canSubmit = password.trim().length > 0 && !submitting;

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!password.trim()) {
      setError('Please enter the admin password.');
      inputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await loginAdminWithPassword(password);
      onAuthenticated();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Incorrect password. Please try again.'
      );
      setPassword('');
      window.setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
    } finally {
      setSubmitting(false);
    }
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
                Enter studio <em>password</em>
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
                <label htmlFor="admin-password-input" className="font-ui text-[13px] text-charcoal">
                  Admin Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="coral-inline-link bg-transparent p-0 font-ui text-[12px]"
                >
                  {showPassword ? 'hide password' : 'show password'}
                </button>
              </div>

              <input
                id="admin-password-input"
                ref={inputRef}
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                autoFocus
                placeholder="Enter admin password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                className="sketch-input"
              />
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
                  setPassword('');
                  setError(null);
                  inputRef.current?.focus();
                }}
                className="pill-chip"
              >
                Clear
              </button>

              <button
                type="submit"
                disabled={!canSubmit}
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
