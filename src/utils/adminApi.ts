import type { ContactStatus, ContactSubmission } from '../types/contact';
import type { PortfolioWork } from '../types/work';

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function checkAdminSession(): Promise<boolean> {
  const res = await fetch('/api/admin/session', { credentials: 'same-origin' });
  const data = await parseJsonResponse<{ authenticated: boolean }>(res);
  return Boolean(data.authenticated);
}

export async function loginAdminWithPassword(password: string): Promise<void> {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ password }),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function logoutAdmin(): Promise<void> {
  const res = await fetch('/api/admin/logout', {
    method: 'POST',
    credentials: 'same-origin',
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function fetchWorksFromServer(): Promise<PortfolioWork[]> {
  const res = await fetch('/api/works', { credentials: 'same-origin' });
  const data = await parseJsonResponse<{ works: PortfolioWork[] }>(res);
  return Array.isArray(data.works) ? data.works : [];
}

export async function saveWorksToServer(works: PortfolioWork[]): Promise<PortfolioWork[]> {
  const res = await fetch('/api/works', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ works }),
  });
  const data = await parseJsonResponse<{ works: PortfolioWork[] }>(res);
  return data.works;
}

export async function resetWorksOnServer(): Promise<PortfolioWork[]> {
  const res = await fetch('/api/works/reset', {
    method: 'POST',
    credentials: 'same-origin',
  });
  const data = await parseJsonResponse<{ works: PortfolioWork[] }>(res);
  return data.works;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result) {
        resolve(reader.result);
      } else {
        reject(new Error('Empty image data.'));
      }
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadWorkImageFile(
  file: File
): Promise<{ filename: string; imageUrl: string }> {
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image is larger than 15 MB. Please choose a smaller file.');
  }
  const dataUrl = await readFileAsDataUrl(file);
  const res = await fetch('/api/works/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({
      filename: file.name,
      dataUrl,
    }),
  });
  const data = await parseJsonResponse<{ filename: string; imageUrl: string }>(res);
  return { filename: data.filename, imageUrl: data.imageUrl };
}

export async function listUploadedWorkImages(): Promise<
  Array<{ filename: string; imageUrl: string }>
> {
  const res = await fetch('/api/works/images', { credentials: 'same-origin' });
  const data = await parseJsonResponse<{
    images: Array<{ filename: string; imageUrl: string }>;
  }>(res);
  return Array.isArray(data.images) ? data.images : [];
}

export async function submitContactForm(payload: {
  name: string;
  email: string;
  scope: string;
  message: string;
}): Promise<ContactSubmission> {
  const res = await fetch('/api/contacts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(payload),
  });
  const data = await parseJsonResponse<{ contact: ContactSubmission }>(res);
  return data.contact;
}

export async function fetchContacts(): Promise<ContactSubmission[]> {
  const res = await fetch('/api/contacts', { credentials: 'same-origin' });
  const data = await parseJsonResponse<{ contacts: ContactSubmission[] }>(res);
  return Array.isArray(data.contacts) ? data.contacts : [];
}

export async function createContactAdmin(payload: {
  name: string;
  email: string;
  scope: string;
  message: string;
  status: ContactStatus;
  notes: string;
}): Promise<ContactSubmission> {
  const res = await fetch('/api/contacts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(payload),
  });
  const data = await parseJsonResponse<{ contact: ContactSubmission }>(res);
  return data.contact;
}

export async function updateContactAdmin(
  id: string,
  payload: Partial<{
    name: string;
    email: string;
    scope: string;
    message: string;
    status: ContactStatus;
    notes: string;
  }>
): Promise<ContactSubmission> {
  const res = await fetch(`/api/contacts/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(payload),
  });
  const data = await parseJsonResponse<{ contact: ContactSubmission }>(res);
  return data.contact;
}

export async function deleteContactAdmin(id: string): Promise<void> {
  const res = await fetch(`/api/contacts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'same-origin',
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}
