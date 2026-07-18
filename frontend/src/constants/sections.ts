/**
 * Anchor ids for the single-page portfolio (Home). Kept here so the section
 * markup, the in-page nav, and the scroll-spy all reference one source of truth
 * instead of scattering magic strings.
 */
export const SECTIONS = {
  HOME: 'home',
  ABOUT: 'about',
  EXPERIENCE: 'experience',
  PROJECTS: 'projects',
  SKILLS: 'skills',
  EDUCATION: 'education',
  CERTIFICATIONS: 'certifications',
  CONTACT: 'contact',
} as const;

export type SectionId = (typeof SECTIONS)[keyof typeof SECTIONS];

/** Build an in-page anchor href for a section id. */
export const sectionHref = (id: SectionId) => `#${id}`;
