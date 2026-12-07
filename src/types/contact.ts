export type ContactStatus = 'New' | 'In Review' | 'Replied' | 'Archived';

export const CONTACT_STATUSES: ContactStatus[] = [
  'New',
  'In Review',
  'Replied',
  'Archived',
];

export const CONTACT_SCOPES = [
  'Brand Identity',
  'Packaging Design',
  'Editorial / Print',
  'Poster & Campaign',
  'Full-Time / Studio Role',
];

export interface ContactSubmission {
  id: string;
  name: string;
  email: string;
  scope: string;
  message: string;
  status: ContactStatus;
  notes: string;
  createdAt: number;
  updatedAt: number;
}
