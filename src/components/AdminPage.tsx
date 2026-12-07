import React, { useCallback, useEffect, useState } from 'react';
import type { ContactSubmission } from '../types/contact';
import type { PortfolioWork } from '../types/work';
import {
  checkAdminSession,
  fetchContacts,
  fetchWorksFromServer,
  logoutAdmin,
} from '../utils/adminApi';
import { AdminContactsPanel } from './AdminContactsPanel';
import { AdminPinGate } from './AdminPinGate';
import { AdminWorksPanel } from './AdminWorksPanel';
import { EditorialParens } from './Squiggles';

interface AdminPageProps {
  works: PortfolioWork[];
  onWorksChange: (nextWorks: PortfolioWork[]) => void;
  onNavigateHome: () => void;
  onToast: (message: string) => void;
}

type AdminTab = 'works' | 'contacts';

export const AdminPage: React.FC<AdminPageProps> = ({
  works,
  onWorksChange,
  onNavigateHome,
  onToast,
}) => {
  const [checkingSession, setCheckingSession] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('works');
  const [contacts, setContacts] = useState<ContactSubmission[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(false);

  const loadAdminData = useCallback(async () => {
    setLoadingContacts(true);
    try {
      const [serverWorks, serverContacts] = await Promise.all([
        fetchWorksFromServer(),
        fetchContacts(),
      ]);
      if (serverWorks.length > 0) {
        onWorksChange(serverWorks);
      }
      setContacts(serverContacts);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load admin data.');
    } finally {
      setLoadingContacts(false);
    }
  }, [onWorksChange, onToast]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const isAuthed = await checkAdminSession();
        if (!active) return;
        setAuthenticated(isAuthed);
        if (isAuthed) {
          await loadAdminData();
        }
      } catch {
        if (active) setAuthenticated(false);
      } finally {
        if (active) setCheckingSession(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [loadAdminData]);

  const handleAuthenticated = () => {
    setAuthenticated(true);
    void loadAdminData();
    onToast('Admin studio unlocked.');
  };

  const handleLogout = async () => {
    try {
      await logoutAdmin();
    } finally {
      setAuthenticated(false);
      setContacts([]);
      onToast('Admin studio locked.');
    }
  };

  if (checkingSession) {
    return (
      <section className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-[1180px] items-center justify-center px-6 py-16">
        <div className="sketch-card px-8 py-6 font-ui text-[14px] text-charcoal">
          Checking studio session...
        </div>
      </section>
    );
  }

  if (!authenticated) {
    return (
      <AdminPinGate
        onAuthenticated={handleAuthenticated}
        onNavigateHome={onNavigateHome}
      />
    );
  }

  const newContactsCount = contacts.filter((c) => c.status === 'New').length;

  return (
    <div className="mx-auto min-h-[calc(100vh-2rem)] max-w-[1180px] px-6 py-10 sm:px-10 md:py-14">
      {/* Top Studio Navigation */}
      <header className="flex flex-col gap-6 border-b border-black/15 pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex items-start gap-5 sm:gap-10">
          <span className="font-editorial pt-2.5 text-[18px] text-charcoal">00</span>
          <div>
            <p className="font-ui text-[13px] text-charcoal">
              (Secret Admin Studio · /admin-pawan)
            </p>
            <h1 className="font-editorial mt-1 text-[40px] leading-[1.02] text-black sm:text-[58px]">
              Pawankumar’s <em>Studio</em>
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 lg:justify-end">
          <EditorialParens className="mr-2 hidden sm:block">
            <p className="m-0">Local JSON &amp; public/works</p>
            <p className="m-0">content control</p>
          </EditorialParens>

          <button
            type="button"
            onClick={onNavigateHome}
            className="pill-chip pill-chip-active"
          >
            ← View Live Portfolio
          </button>

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="pill-chip"
          >
            Lock Studio
          </button>
        </div>
      </header>

      {/* Section Tab Switcher */}
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('works')}
          className={`pill-chip px-6 py-3 text-[14px] ${
            activeTab === 'works' ? 'pill-chip-active' : ''
          }`}
        >
          <span>Selected Works</span>
          <span className="text-[12px] opacity-65">({works.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('contacts')}
          className={`pill-chip px-6 py-3 text-[14px] ${
            activeTab === 'contacts' ? 'pill-chip-active' : ''
          }`}
        >
          <span>Contact Inquiries</span>
          <span className="text-[12px] opacity-65">({contacts.length})</span>
          {newContactsCount > 0 && (
            <span className="rounded-[3000px] border border-black bg-coral-link px-2 py-0.5 text-[11px] font-semibold text-black">
              {newContactsCount} new
            </span>
          )}
        </button>
      </div>

      {/* Active Panel */}
      <div className="mt-8 pb-10">
        {activeTab === 'works' ? (
          <AdminWorksPanel
            works={works}
            onWorksChange={onWorksChange}
            onToast={onToast}
          />
        ) : (
          <AdminContactsPanel
            contacts={contacts}
            loading={loadingContacts}
            onRefresh={loadAdminData}
            onContactsChange={setContacts}
            onToast={onToast}
          />
        )}
      </div>
    </div>
  );
};
