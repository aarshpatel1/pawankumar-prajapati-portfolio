import type { PortfolioWork } from '../types/work';
import defaultWorks from './defaultWorks.json';

export const DESIGNER_PROFILE = {
  fullName: 'Pawankumar Prajapati',
  shortMark: 'P.P.',
  role: 'Graphic Designer',
  experienceYears: 2,
  experienceHeadline: '2 years of experience',
  location: 'India · Working Worldwide',
  availability: 'Open for freelance branding, packaging & editorial commissions',
  portraitUrl: '/images/profile.jpg',
  email: 'hello@pawankumarprajapati.design',
  socials: [
    { label: 'Behance', url: 'https://www.behance.net/' },
    { label: 'Instagram', url: 'https://www.instagram.com/' },
    { label: 'LinkedIn', url: 'https://www.linkedin.com/' },
  ],
  timeline: [
    {
      period: '2025 — Present',
      title: 'Independent Graphic Designer',
      detail:
        'Partnering with emerging founders, cultural initiatives, and independent labels on visual identities, tactile packaging, and editorial layouts.',
    },
    {
      period: '2024 — 2025',
      title: 'Junior Brand & Visual Designer',
      detail:
        'Built multi-touchpoint brand systems, print collateral, social campaign templates, and production-ready packaging dielines for studio clients.',
    },
  ],
  disciplines: [
    {
      index: '01',
      title: 'Brand Identity & Logos',
      note: 'Custom wordmarks, visual systems, color & type direction, and concise brand guidelines.',
    },
    {
      index: '02',
      title: 'Packaging & Tactile Print',
      note: 'Label architecture, box dielines, paper stock selection, and print-ready mechanicals.',
    },
    {
      index: '03',
      title: 'Editorial & Publication',
      note: 'Zines, lookbooks, catalogs, and typography-driven spreads with deliberate breathing room.',
    },
    {
      index: '04',
      title: 'Posters, Type & Campaigns',
      note: 'Event key visuals, experimental poster series, and cohesive launch graphics.',
    },
  ],
  toolkit: [
    'Adobe Illustrator',
    'Adobe InDesign',
    'Adobe Photoshop',
    'Figma',
    'Print Pre-Press',
    'Typography & Grid Systems',
  ],
};

/**
 * DUMMY / PLACEHOLDER WORKS
 * ---------------------------------------------------------------------------
 * Pawankumar: To permanently add your real projects in code:
 * 1. Drop your image (PNG/JPG/WebP) inside `public/images/works/`
 * 2. Replace any item below (or append a new object) and set `isPlaceholder: false`
 * 3. Or use the "+ ADD WORK" button directly on the site and click "Export JSON"!
 */
export const DUMMY_WORKS: PortfolioWork[] = defaultWorks as PortfolioWork[];
