import { ResumeData, initialResumeData } from '../../types';

/**
 * A resume with no content, for the guided builder's first step.
 *
 * It spreads `initialResumeData` first so `sectionOrder` and `layout` come
 * along unchanged and can never drift from the real shape; only the content
 * fields are emptied. A function, not a constant, so nobody can mutate a
 * shared object by accident.
 */
export const blankResumeData = (): ResumeData => ({
  ...initialResumeData,
  basics: { name: '', headline: '', photo: '', email: '', phone: '', website: '', location: '' },
  summary: '',
  profiles: [],
  experience: [],
  education: [],
  skills: [],
  languages: [],
  certifications: [],
  projects: [],
  interests: [],
  references: '',
  resumeMode: 'simple',
});

/**
 * True while the visitor still has the built-in sample ("John Doe").
 * Used so the guided flow replaces the sample, and never a resume the
 * visitor has uploaded or started to write.
 */
export const isSampleResume = (data: ResumeData): boolean =>
  data.basics.name === initialResumeData.basics.name &&
  data.basics.email === initialResumeData.basics.email &&
  data.summary === initialResumeData.summary;
