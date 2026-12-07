import React, { useEffect, useMemo, useRef, useState } from 'react';
import { WORK_CATEGORIES, type PortfolioWork, type WorkCategory } from '../types/work';
import {
  listUploadedWorkImages,
  resetWorksOnServer,
  saveWorksToServer,
  uploadWorkImageFile,
} from '../utils/adminApi';
import { formatWorksAsJsonDownload } from '../utils/workStorage';
import { AddWorkModal } from './AddWorkModal';

interface AdminWorksPanelProps {
  works: PortfolioWork[];
  onWorksChange: (nextWorks: PortfolioWork[]) => void;
  onToast: (message: string) => void;
}

export const AdminWorksPanel: React.FC<AdminWorksPanelProps> = ({
  works,
  onWorksChange,
  onToast,
}) => {
  const quickUploadRef = useRef<HTMLInputElement | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | WorkCategory>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingWork, setEditingWork] = useState<PortfolioWork | null>(null);
  const [prefillImageUrl, setPrefillImageUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [uploadedImages, setUploadedImages] = useState<
    Array<{ filename: string; imageUrl: string }>
  >([]);

  const refreshUploadedImages = async () => {
    try {
      const list = await listUploadedWorkImages();
      setUploadedImages(list);
    } catch {
      // Ignore image listing errors if offline
    }
  };

  useEffect(() => {
    void refreshUploadedImages();
  }, []);

  const filteredWorks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return works.filter((work) => {
      if (categoryFilter !== 'All' && work.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        work.title.toLowerCase().includes(q) ||
        work.client.toLowerCase().includes(q) ||
        work.summary.toLowerCase().includes(q) ||
        work.category.toLowerCase().includes(q)
      );
    });
  }, [works, search, categoryFilter]);

  const persistWorks = async (nextWorks: PortfolioWork[], successMsg: string) => {
    setSaving(true);
    try {
      const saved = await saveWorksToServer(nextWorks);
      onWorksChange(saved);
      onToast(successMsg);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save works locally.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveWork = (saved: PortfolioWork, isEdit: boolean) => {
    const nextWorks = isEdit
      ? works.map((item) => (item.id === saved.id ? saved : item))
      : [...works, saved];
    void persistWorks(
      nextWorks,
      isEdit ? `Saved edits to "${saved.title}".` : `Added "${saved.title}" to Selected Works.`
    );
  };

  const handleDeleteWork = (work: PortfolioWork) => {
    const nextWorks = works.filter((item) => item.id !== work.id);
    setConfirmDeleteId(null);
    void persistWorks(nextWorks, `Deleted "${work.title}" from Selected Works.`);
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= works.length) return;
    const nextWorks = [...works];
    const [item] = nextWorks.splice(index, 1);
    nextWorks.splice(targetIndex, 0, item);
    void persistWorks(nextWorks, `Updated display order for "${item.title}".`);
  };

  const handleResetDefaults = async () => {
    setSaving(true);
    try {
      const defaults = await resetWorksOnServer();
      onWorksChange(defaults);
      onToast('Restored initial placeholder works.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not reset works.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadToPublicWorks = async (file: File) => {
    const uploaded = await uploadWorkImageFile(file);
    await refreshUploadedImages();
    return {
      imageUrl: uploaded.imageUrl,
      message: `Stored "${uploaded.filename}" in public/works/ (${uploaded.imageUrl}).`,
    };
  };

  const handleQuickImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uploaded = await handleUploadToPublicWorks(file);
      onToast(uploaded.message);
      setEditingWork(null);
      setPrefillImageUrl(uploaded.imageUrl);
      setModalOpen(true);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-8">
      {/* Action & Filter Bar */}
      <div className="sketch-card p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div>
            <p className="font-ui text-[13px] text-charcoal">
              (Selected Works Manager — Saved in <code>data/works.json</code>)
            </p>
            <h2 className="font-editorial mt-1 text-[32px] leading-[1.08] text-black sm:text-[38px]">
              Edit <em>My selected works</em>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={quickUploadRef}
              type="file"
              accept="image/*"
              onChange={handleQuickImageUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => quickUploadRef.current?.click()}
              className="pill-chip"
            >
              ↑ Upload to public/works
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingWork(null);
                setPrefillImageUrl('');
                setModalOpen(true);
              }}
              className="pill-cta px-6 py-3 text-[12px]"
            >
              + ADD NEW WORK
            </button>
            <button
              type="button"
              onClick={() => formatWorksAsJsonDownload(works)}
              className="pill-chip"
            >
              Export JSON
            </button>
            <button
              type="button"
              onClick={handleResetDefaults}
              disabled={saving}
              className="coral-inline-link bg-transparent px-1 font-ui text-[13px]"
            >
              reset defaults
            </button>
          </div>
        </div>

        {/* Search & Category Filters */}
        <div className="mt-6 flex flex-col gap-4 border-t border-black/10 pt-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {(['All', ...WORK_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`pill-chip ${categoryFilter === cat ? 'pill-chip-active' : ''}`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="w-full lg:max-w-[280px]">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, client, summary..."
              className="sketch-input py-2.5 text-[14px]"
            />
          </div>
        </div>

        {/* Public/Works Asset Strip */}
        {uploadedImages.length > 0 && (
          <div className="mt-5 rounded-[22px] border-[1.5px] border-dusty-sky/70 bg-warm-paper p-4">
            <p className="font-ui text-[12px] text-charcoal">
              Files stored inside <code>public/works/</code> ({uploadedImages.length}):
            </p>
            <div className="mt-3 flex flex-wrap gap-3">
              {uploadedImages.map((img) => (
                <button
                  key={img.imageUrl}
                  type="button"
                  onClick={() => {
                    setEditingWork(null);
                    setPrefillImageUrl(img.imageUrl);
                    setModalOpen(true);
                  }}
                  title={`Create new work using ${img.imageUrl}`}
                  className="flex cursor-pointer items-center gap-2.5 rounded-[3000px] border-[1.5px] border-dusty-sky bg-white py-1 pr-3.5 pl-1.5 font-ui text-[12px] text-black transition-colors hover:border-cobalt-wash"
                >
                  <img
                    src={img.imageUrl}
                    alt={img.filename}
                    className="h-[28px] w-[28px] rounded-full border border-black/20 object-cover"
                  />
                  <span>{img.filename}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Works List */}
      {filteredWorks.length === 0 ? (
        <div className="sketch-card p-10 text-center">
          <p className="font-editorial text-[26px] text-black">
            No matching works <em>found</em>
          </p>
          <p className="mt-2 font-ui text-[14px] text-charcoal">
            Clear your search filter or add a new graphic design project above.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {filteredWorks.map((work) => {
            const actualIndex = works.findIndex((w) => w.id === work.id);
            const displayIndex = String(actualIndex + 1).padStart(2, '0');
            const isDeleting = confirmDeleteId === work.id;

            return (
              <article
                key={work.id}
                className="sketch-card flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7"
              >
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                  <div className="relative h-[88px] w-[88px] shrink-0">
                    <div className="h-full w-full overflow-hidden rounded-full border-[1.5px] border-black bg-warm-paper">
                      <img
                        src={work.imageUrl}
                        alt={work.title}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    {work.awardBadge && (
                      <span
                        title={work.awardLabel || 'Featured Work'}
                        className="absolute right-0 bottom-0 flex h-[26px] w-[26px] items-center justify-center rounded-full border border-black/20 bg-white text-[12px]"
                      >
                        🏆
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-editorial-italic text-[14px] text-charcoal">
                        {displayIndex}
                      </span>
                      <span className="rounded-[3000px] border border-dusty-sky bg-white px-3 py-0.5 font-ui text-[11px] text-charcoal">
                        {work.category} · {work.year}
                      </span>
                      {work.isPlaceholder && (
                        <span className="rounded-[3000px] border border-coral-link/60 bg-white px-2.5 py-0.5 font-ui text-[11px] text-coral-link">
                          Placeholder
                        </span>
                      )}
                    </div>

                    <h3 className="font-editorial text-[28px] leading-[1.1] text-black">
                      {work.title}
                    </h3>

                    <p className="max-w-[580px] font-ui text-[13px] leading-[1.45] text-charcoal">
                      {work.summary}
                    </p>

                    <p className="font-ui text-[12px] text-charcoal/75">
                      Client: <strong className="font-medium text-black">{work.client}</strong> ·
                      Image: <code>{work.imageUrl}</code>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0 sm:justify-end">
                  <button
                    type="button"
                    disabled={actualIndex <= 0 || saving}
                    onClick={() => handleMove(actualIndex, -1)}
                    title="Move up"
                    aria-label={`Move ${work.title} up`}
                    className="pill-chip px-3 py-2 text-[12px] disabled:opacity-40"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={actualIndex >= works.length - 1 || saving}
                    onClick={() => handleMove(actualIndex, 1)}
                    title="Move down"
                    aria-label={`Move ${work.title} down`}
                    className="pill-chip px-3 py-2 text-[12px] disabled:opacity-40"
                  >
                    ↓
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingWork(work);
                      setPrefillImageUrl('');
                      setModalOpen(true);
                    }}
                    className="pill-chip pill-chip-active"
                  >
                    Edit
                  </button>

                  {isDeleting ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleDeleteWork(work)}
                        className="rounded-[3000px] border-[1.5px] border-black bg-coral-link px-4 py-2 font-ui text-[12px] font-medium text-black cursor-pointer"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="pill-chip py-2 text-[12px]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(work.id)}
                      className="coral-inline-link bg-transparent px-2 font-ui text-[13px]"
                    >
                      delete
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <AddWorkModal
        isOpen={modalOpen}
        editingWork={editingWork}
        prefillImageUrl={prefillImageUrl}
        allWorks={works}
        onClose={() => {
          setModalOpen(false);
          setEditingWork(null);
          setPrefillImageUrl('');
        }}
        onSave={handleSaveWork}
        onExportJson={() => formatWorksAsJsonDownload(works)}
        onUploadImageFile={handleUploadToPublicWorks}
        existingWorksImages={uploadedImages}
      />
    </div>
  );
};
