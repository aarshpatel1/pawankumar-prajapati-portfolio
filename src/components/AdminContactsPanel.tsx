import React, { useMemo, useState } from 'react';
import {
  CONTACT_SCOPES,
  CONTACT_STATUSES,
  type ContactStatus,
  type ContactSubmission,
} from '../types/contact';
import {
  createContactAdmin,
  deleteContactAdmin,
  updateContactAdmin,
} from '../utils/adminApi';

interface AdminContactsPanelProps {
  contacts: ContactSubmission[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onContactsChange: (nextContacts: ContactSubmission[]) => void;
  onToast: (message: string) => void;
}

const STATUS_BADGE_STYLES: Record<ContactStatus, string> = {
  New: 'border-cobalt-wash bg-white text-black shadow-[2px_-2px_0px_0px_#81aed9]',
  'In Review': 'border-dusty-sky bg-warm-paper text-charcoal',
  Replied: 'border-black bg-white text-black',
  Archived: 'border-dusty-sky/60 bg-warm-paper text-charcoal/70',
};

function formatTimestamp(ts: number): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return String(ts);
  }
}

export const AdminContactsPanel: React.FC<AdminContactsPanelProps> = ({
  contacts,
  loading,
  onRefresh,
  onContactsChange,
  onToast,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ContactStatus>('All');
  const [viewingContact, setViewingContact] = useState<ContactSubmission | null>(null);
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<ContactSubmission | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Form fields for Create / Update
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [scope, setScope] = useState(CONTACT_SCOPES[0]);
  const [status, setStatus] = useState<ContactStatus>('New');
  const [message, setMessage] = useState('');
  const [notes, setNotes] = useState('');
  const [savingForm, setSavingForm] = useState(false);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { All: contacts.length };
    for (const s of CONTACT_STATUSES) {
      counts[s] = contacts.filter((c) => c.status === s).length;
    }
    return counts;
  }, [contacts]);

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.scope.toLowerCase().includes(q) ||
        c.message.toLowerCase().includes(q) ||
        (c.notes || '').toLowerCase().includes(q)
      );
    });
  }, [contacts, search, statusFilter]);

  const openCreateModal = () => {
    setEditingContact(null);
    setName('');
    setEmail('');
    setScope(CONTACT_SCOPES[0]);
    setStatus('New');
    setMessage('');
    setNotes('');
    setFormModalOpen(true);
  };

  const openEditModal = (contact: ContactSubmission) => {
    setEditingContact(contact);
    setName(contact.name);
    setEmail(contact.email);
    setScope(contact.scope || CONTACT_SCOPES[0]);
    setStatus(contact.status || 'New');
    setMessage(contact.message);
    setNotes(contact.notes || '');
    setFormModalOpen(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim() || savingForm) return;
    setSavingForm(true);
    try {
      if (editingContact) {
        const updated = await updateContactAdmin(editingContact.id, {
          name: name.trim(),
          email: email.trim(),
          scope: scope.trim() || CONTACT_SCOPES[0],
          status,
          message: message.trim(),
          notes: notes.trim(),
        });
        onContactsChange(
          contacts.map((item) => (item.id === updated.id ? updated : item))
        );
        if (viewingContact?.id === updated.id) {
          setViewingContact(updated);
        }
        onToast(`Updated inquiry from "${updated.name}".`);
      } else {
        const created = await createContactAdmin({
          name: name.trim(),
          email: email.trim(),
          scope: scope.trim() || CONTACT_SCOPES[0],
          status,
          message: message.trim(),
          notes: notes.trim(),
        });
        onContactsChange([created, ...contacts]);
        onToast(`Added inquiry from "${created.name}".`);
      }
      setFormModalOpen(false);
      setEditingContact(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save inquiry.');
    } finally {
      setSavingForm(false);
    }
  };

  const handleQuickStatusChange = async (
    contact: ContactSubmission,
    nextStatus: ContactStatus
  ) => {
    setBusyId(contact.id);
    try {
      const updated = await updateContactAdmin(contact.id, { status: nextStatus });
      onContactsChange(
        contacts.map((item) => (item.id === updated.id ? updated : item))
      );
      if (viewingContact?.id === updated.id) {
        setViewingContact(updated);
      }
      onToast(`Marked "${contact.name}" as ${nextStatus}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (contact: ContactSubmission) => {
    setBusyId(contact.id);
    try {
      await deleteContactAdmin(contact.id);
      onContactsChange(contacts.filter((item) => item.id !== contact.id));
      if (viewingContact?.id === contact.id) {
        setViewingContact(null);
      }
      setConfirmDeleteId(null);
      onToast(`Deleted inquiry from "${contact.name}".`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to delete inquiry.');
    } finally {
      setBusyId(null);
    }
  };

  const handleExportContactsJson = () => {
    const blob = new Blob([JSON.stringify(contacts, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'pawankumar-contacts.json';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      {/* Header & Controls Card */}
      <div className="sketch-card p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div>
            <p className="font-ui text-[13px] text-charcoal">
              (Contact Form Ledger — Stored locally in <code>data/contacts.json</code>)
            </p>
            <h2 className="font-editorial mt-1 text-[32px] leading-[1.08] text-black sm:text-[38px]">
              Contact <em>inquiries</em>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={openCreateModal}
              className="pill-cta px-6 py-3 text-[12px]"
            >
              + ADD INQUIRY
            </button>
            <button
              type="button"
              onClick={() => void onRefresh()}
              disabled={loading}
              className="pill-chip"
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
            <button
              type="button"
              onClick={handleExportContactsJson}
              className="pill-chip"
            >
              Export JSON
            </button>
          </div>
        </div>

        {/* Status Filter Pills + Search */}
        <div className="mt-6 flex flex-col gap-4 border-t border-black/10 pt-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {(['All', ...CONTACT_STATUSES] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setStatusFilter(item)}
                className={`pill-chip ${statusFilter === item ? 'pill-chip-active' : ''}`}
              >
                <span>{item}</span>
                <span className="text-[11px] opacity-60">({statusCounts[item] || 0})</span>
              </button>
            ))}
          </div>

          <div className="w-full lg:max-w-[300px]">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, scope, message..."
              className="sketch-input py-2.5 text-[14px]"
            />
          </div>
        </div>
      </div>

      {/* Table Card */}
      <div className="sketch-card overflow-hidden">
        {loading && contacts.length === 0 ? (
          <div className="p-10 text-center font-ui text-[14px] text-charcoal">
            Loading inquiries from <code>data/contacts.json</code>...
          </div>
        ) : filteredContacts.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-editorial text-[28px] text-black">
              No contact inquiries <em>yet</em>
            </p>
            <p className="mt-2 font-ui text-[14px] text-charcoal">
              When someone submits the contact form on the portfolio (or you add one here),
              it appears in this table and saves to <code>data/contacts.json</code>.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left font-ui">
              <thead>
                <tr className="border-b-[1.5px] border-dusty-sky bg-warm-paper/90 text-[12px] uppercase tracking-[0.05em] text-charcoal">
                  <th className="px-5 py-4 font-semibold">Date</th>
                  <th className="px-5 py-4 font-semibold">Sender</th>
                  <th className="px-5 py-4 font-semibold">Project Focus</th>
                  <th className="px-5 py-4 font-semibold">Message</th>
                  <th className="px-5 py-4 font-semibold">Status</th>
                  <th className="px-5 py-4 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dusty-sky/45 text-[13px]">
                {filteredContacts.map((contact) => {
                  const isBusy = busyId === contact.id;
                  const isConfirmingDelete = confirmDeleteId === contact.id;

                  return (
                    <tr
                      key={contact.id}
                      className="transition-colors hover:bg-warm-paper/60"
                    >
                      <td className="whitespace-nowrap px-5 py-4 align-top text-[12px] text-charcoal">
                        {formatTimestamp(contact.createdAt)}
                      </td>

                      <td className="px-5 py-4 align-top">
                        <p className="font-medium text-black">{contact.name}</p>
                        <a
                          href={`mailto:${contact.email}`}
                          className="coral-inline-link text-[12px]"
                        >
                          {contact.email}
                        </a>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 align-top">
                        <span className="inline-block rounded-[3000px] border border-dusty-sky bg-warm-paper px-3 py-1 text-[12px] text-black">
                          {contact.scope}
                        </span>
                      </td>

                      <td className="max-w-[300px] px-5 py-4 align-top text-charcoal">
                        <p className="line-clamp-2 leading-[1.45]">{contact.message}</p>
                        {contact.notes && (
                          <p className="mt-1 truncate text-[11px] text-cobalt-deep">
                            Note: {contact.notes}
                          </p>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 align-top">
                        <select
                          aria-label={`Status for ${contact.name}`}
                          disabled={isBusy}
                          value={contact.status}
                          onChange={(e) =>
                            void handleQuickStatusChange(
                              contact,
                              e.target.value as ContactStatus
                            )
                          }
                          className={`cursor-pointer rounded-[3000px] border-[1.5px] px-3 py-1.5 font-ui text-[12px] font-medium outline-none ${
                            STATUS_BADGE_STYLES[contact.status] || STATUS_BADGE_STYLES.New
                          }`}
                        >
                          {CONTACT_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-right align-top">
                        {isConfirmingDelete ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDelete(contact)}
                              className="cursor-pointer rounded-[3000px] border-[1.5px] border-black bg-coral-link px-3 py-1 text-[12px] font-medium text-black"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="pill-chip px-3 py-1 text-[12px]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => setViewingContact(contact)}
                              className="pill-chip px-3 py-1.5 text-[12px]"
                            >
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(contact)}
                              className="pill-chip pill-chip-active px-3 py-1.5 text-[12px]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(contact.id)}
                              className="coral-inline-link bg-transparent p-0 text-[12px]"
                            >
                              delete
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* View Detail Modal */}
      {viewingContact && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Inquiry from ${viewingContact.name}`}
          onClick={() => setViewingContact(null)}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-warm-paper/90 p-4 sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="sketch-card animate-modal-enter relative my-auto w-full max-w-[660px] p-7 sm:p-[44px]"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-ui text-[12px] text-charcoal">
                  ({viewingContact.scope} · {formatTimestamp(viewingContact.createdAt)})
                </p>
                <h3 className="font-editorial mt-1 text-[34px] leading-[1.08] text-black">
                  {viewingContact.name}
                </h3>
                <a
                  href={`mailto:${viewingContact.email}`}
                  className="coral-inline-link font-ui text-[14px]"
                >
                  {viewingContact.email}
                </a>
              </div>

              <button
                type="button"
                onClick={() => setViewingContact(null)}
                aria-label="Close inquiry details"
                className="flex h-[40px] w-[40px] shrink-0 cursor-pointer items-center justify-center rounded-[3000px] border-[1.5px] border-black bg-white font-ui text-[18px] leading-none text-black shadow-[4px_-4px_0px_0px_#333333]"
              >
                ×
              </button>
            </div>

            <div className="mt-6 space-y-4">
              <div className="rounded-[22px] border-[1.5px] border-dusty-sky bg-white p-5">
                <p className="mb-2 font-ui text-[11px] uppercase tracking-[0.06em] text-charcoal/70">
                  Inquiry Message
                </p>
                <p className="whitespace-pre-wrap font-ui text-[14px] leading-[1.6] text-black">
                  {viewingContact.message}
                </p>
              </div>

              {viewingContact.notes && (
                <div className="rounded-[22px] border-[1.5px] border-dusty-sky/70 bg-warm-paper p-4">
                  <p className="mb-1 font-ui text-[11px] uppercase tracking-[0.06em] text-charcoal/70">
                    Admin Notes
                  </p>
                  <p className="whitespace-pre-wrap font-ui text-[13px] text-charcoal">
                    {viewingContact.notes}
                  </p>
                </div>
              )}
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-dusty-sky/50 pt-5">
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={`mailto:${viewingContact.email}?subject=${encodeURIComponent(
                    `Re: ${viewingContact.scope} Inquiry`
                  )}`}
                  className="pill-cta px-6 py-3 text-[12px] no-underline"
                >
                  REPLY VIA EMAIL
                </a>
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingContact;
                    setViewingContact(null);
                    openEditModal(target);
                  }}
                  className="pill-chip pill-chip-active"
                >
                  Edit Entry
                </button>
              </div>

              <button
                type="button"
                onClick={() => void handleDelete(viewingContact)}
                className="coral-inline-link bg-transparent p-1 font-ui text-[13px]"
              >
                delete entry
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {formModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingContact ? 'Edit contact inquiry' : 'Add contact inquiry'}
          onClick={() => setFormModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-warm-paper/90 p-4 sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="sketch-card animate-modal-enter relative my-auto max-h-[92vh] w-full max-w-[680px] overflow-y-auto p-7 sm:p-[44px]"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-ui text-[13px] text-charcoal">
                  (Contact CRUD — {editingContact ? 'Update Record' : 'New Record'})
                </p>
                <h3 className="font-editorial mt-1 text-[32px] leading-[1.08] text-black sm:text-[38px]">
                  {editingContact ? (
                    <>
                      Edit <em>{editingContact.name}</em>
                    </>
                  ) : (
                    <>
                      Add <em>contact</em> inquiry
                    </>
                  )}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setFormModalOpen(false)}
                aria-label="Close modal"
                className="flex h-[40px] w-[40px] shrink-0 cursor-pointer items-center justify-center rounded-[3000px] border-[1.5px] border-black bg-white font-ui text-[18px] leading-none text-black shadow-[4px_-4px_0px_0px_#333333]"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="mt-6 space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="admin-contact-name" className="mb-1.5 block font-ui text-[13px] text-charcoal">
                    Name *
                  </label>
                  <input
                    id="admin-contact-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Client name"
                    className="sketch-input"
                  />
                </div>

                <div>
                  <label htmlFor="admin-contact-email" className="mb-1.5 block font-ui text-[13px] text-charcoal">
                    Email *
                  </label>
                  <input
                    id="admin-contact-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="client@example.com"
                    className="sketch-input"
                  />
                </div>
              </div>

              <div>
                <span className="mb-2 block font-ui text-[13px] text-charcoal">
                  Project Focus
                </span>
                <div className="flex flex-wrap gap-2">
                  {CONTACT_SCOPES.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setScope(item)}
                      className={`pill-chip ${scope === item ? 'pill-chip-active' : ''}`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-2 block font-ui text-[13px] text-charcoal">Status</span>
                <div className="flex flex-wrap gap-2">
                  {CONTACT_STATUSES.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setStatus(item)}
                      className={`pill-chip ${status === item ? 'pill-chip-active' : ''}`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="admin-contact-message" className="mb-1.5 block font-ui text-[13px] text-charcoal">
                  Message *
                </label>
                <textarea
                  id="admin-contact-message"
                  required
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Project inquiry message..."
                  className="sketch-input resize-y"
                />
              </div>

              <div>
                <label htmlFor="admin-contact-notes" className="mb-1.5 block font-ui text-[13px] text-charcoal">
                  Internal Studio Notes (optional)
                </label>
                <textarea
                  id="admin-contact-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Follow-up date, quote sent, timeline..."
                  className="sketch-input resize-y"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setFormModalOpen(false)}
                  className="pill-chip"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingForm}
                  className="pill-cta px-8 py-3.5 text-[13px] disabled:opacity-60"
                >
                  {savingForm
                    ? 'SAVING...'
                    : editingContact
                    ? 'SAVE CHANGES'
                    : 'CREATE INQUIRY'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
