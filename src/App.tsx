import { useCallback, useEffect, useState } from 'react';
import type { PortfolioWork } from './types/work';
import { fetchWorksFromServer } from './utils/adminApi';
import { loadStoredWorks, saveStoredWorks } from './utils/workStorage';
import { NavigationOverlay } from './components/NavigationOverlay';
import { SectionProgressRail } from './components/SectionProgressRail';
import { HeroSection } from './components/HeroSection';
import { PortfolioSection } from './components/PortfolioSection';
import { ExperienceSection } from './components/ExperienceSection';
import { PrinciplesSection } from './components/PrinciplesSection';
import { ContactSection } from './components/ContactSection';
import { Footer } from './components/Footer';
import { WorkDetailModal } from './components/WorkDetailModal';
import { AdminPage } from './components/AdminPage';

function normalizePath(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed || '/';
}

export function App() {
  const [currentPath, setCurrentPath] = useState<string>(() =>
    normalizePath(window.location.pathname)
  );
  const [works, setWorks] = useState<PortfolioWork[]>(() => loadStoredWorks());
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedWork, setSelectedWork] = useState<PortfolioWork | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isAdminRoute = currentPath === '/admin-pawan';

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const serverWorks = await fetchWorksFromServer();
        if (active && Array.isArray(serverWorks) && serverWorks.length > 0) {
          setWorks(serverWorks);
          saveStoredWorks(serverWorks);
        }
      } catch {
        // Fallback to localStorage / DUMMY_WORKS when running statically without local API
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const showToast = useCallback((msg: string) => setToastMessage(msg), []);

  const handleWorksFromAdmin = useCallback((nextWorks: PortfolioWork[]) => {
    setWorks(nextWorks);
    saveStoredWorks(nextWorks);
  }, []);

  const navigateToPath = useCallback((path: string) => {
    const normalized = normalizePath(path);
    if (normalizePath(window.location.pathname) !== normalized) {
      window.history.pushState({}, '', normalized);
    }
    setCurrentPath(normalized);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const selectedIndexNumber = selectedWork
    ? String(works.findIndex((w) => w.id === selectedWork.id) + 1).padStart(2, '0')
    : '01';

  return (
    /* Equal-gap Dusty-Sky Outer Frame across all viewports (top, bottom, left, right match) */
    <div className="min-h-screen bg-dusty-sky p-2 sm:p-3.5 md:p-4 text-black">
      <div className="relative w-full overflow-hidden rounded-[22px] bg-warm-paper sm:rounded-[30px]">
        {isAdminRoute ? (
          <AdminPage
            works={works}
            onWorksChange={handleWorksFromAdmin}
            onNavigateHome={() => navigateToPath('/')}
            onToast={showToast}
          />
        ) : (
          <>
            <NavigationOverlay
              isOpen={menuOpen}
              onToggle={() => setMenuOpen((prev) => !prev)}
              onClose={() => setMenuOpen(false)}
            />

            <SectionProgressRail />

            <main>
              <HeroSection />

              <PortfolioSection
                works={works}
                onSelectWork={setSelectedWork}
              />

              <ExperienceSection />

              <PrinciplesSection />

              <ContactSection />
            </main>

            <Footer />
          </>
        )}
      </div>

      {!isAdminRoute && (
        <WorkDetailModal
          work={selectedWork}
          indexNumber={selectedIndexNumber}
          onClose={() => setSelectedWork(null)}
        />
      )}

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="sketch-card animate-modal-enter fixed right-6 bottom-6 z-50 px-6 py-3.5 font-ui text-[14px] text-black"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default App;
