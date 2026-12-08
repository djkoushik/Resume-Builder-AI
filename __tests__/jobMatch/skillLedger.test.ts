import { initialResumeData, type ResumeData } from '../../types';
import type { ResumeModification, SkillRequirement } from '../../types/jobMatch';
import { createLookup, dictionary } from '../../services/jobMatch/dictionary';
import {
  addConfirmedSkill, reconcileLedger, removeAllConfirmedSkills, removeConfirmedSkill,
} from '../../services/jobMatch/skillLedger';

const lookup = createLookup(dictionary);

const resume = (...groups: string[][]): ResumeData => ({
  ...initialResumeData,
  skills: groups.map((keywords, i) => ({ id: `g${i + 1}`, name: `Group ${i + 1}`, keywords })),
});

const wants = (term: string, changes: Partial<SkillRequirement> = {}): SkillRequirement => ({
  id: `skill:${term}`, term, type: 'skill', origin: 'dictionary',
  priority: 'must', confidence: 'high', sourceText: term, ...changes,
});

const add = (data: ResumeData, term: string, ledger: readonly ResumeModification[] = [], now = 1) =>
  addConfirmedSkill(data, ledger, wants(term), lookup, now);

const keywords = (data: ResumeData) => data.skills.map(group => group.keywords);

describe('adding a confirmed skill', () => {
  it('writes it properly into the first group and records it', () => {
    const change = add(resume(['Java'], ['Hindi']), 'sql');
    expect(keywords(change.resume)).toEqual([['Java', 'SQL'], ['Hindi']]);
    expect(change.ledger).toEqual([{
      id: '1:sql', canonicalSkill: 'sql', action: 'added', origin: 'job_match_confirmation',
      createdAt: 1, groupId: 'g1', text: 'SQL', createdGroup: false,
    }]);
  });

  it('does not mutate the resume it was given', () => {
    const data = resume(['Java']);
    const before = JSON.stringify(data);
    add(data, 'sql');
    expect(JSON.stringify(data)).toBe(before);
  });

  it('makes a group when the resume has none', () => {
    const change = add(resume(), 'sql');
    expect(change.resume.skills).toEqual([{ id: 'job-match-1', name: 'Skills', keywords: ['SQL'] }]);
    expect(change.ledger[0].createdGroup).toBe(true);
  });

  it.each([
    ['sql', 'SQL'], ['sql', 'sql'], ['kubernetes', 'K8s'], ['excel', 'Advanced Excel'], ['go', 'Go'],
  ])('does not add %s when "%s" is already listed', (term, listed) => {
    const data = resume([listed]);
    expect(add(data, term)).toEqual({ resume: data, ledger: [] });
  });

  it('adds React even though React Native is listed', () => {
    expect(keywords(add(resume(['React Native']), 'react').resume)).toEqual([['React Native', 'React']]);
  });

  it('keeps the capitals of a name the dictionary does not have', () => {
    const requirement = wants('debezium', { origin: 'phrase', sourceText: 'Experience with Debezium.' });
    const change = addConfirmedSkill(resume(['Java']), [], requirement, lookup, 1);
    expect(keywords(change.resume)).toEqual([['Java', 'Debezium']]);
  });
});

describe('taking it back', () => {
  it('restores the resume exactly', () => {
    const data = resume(['Java'], ['Hindi']);
    const added = add(data, 'sql');
    const removed = removeConfirmedSkill(added.resume, added.ledger, 'sql');
    expect(removed).toEqual({ resume: data, ledger: [] });
  });

  it('never removes a skill the user typed themselves', () => {
    const data = resume(['SQL']);
    expect(removeConfirmedSkill(data, [], 'sql').resume).toBe(data);
  });

  it('leaves an edited skill alone', () => {
    const added = add(resume(['Java']), 'sql');
    const edited = resume(['Java', 'SQL (advanced)']);
    expect(removeConfirmedSkill(edited, added.ledger, 'sql')).toEqual({ resume: edited, ledger: [] });
  });

  it('removes one copy when the user typed the same word again', () => {
    const added = add(resume(['Java']), 'sql');
    const twice = resume(['Java', 'SQL', 'SQL']);
    expect(keywords(removeConfirmedSkill(twice, added.ledger, 'sql').resume)).toEqual([['Java', 'SQL']]);
  });

  it('removes its own group once the last of its skills is gone, in any order', () => {
    const first = add(resume(), 'sql');
    const second = add(first.resume, 'docker', first.ledger, 2);
    const one = removeConfirmedSkill(second.resume, second.ledger, 'sql');
    expect(keywords(one.resume)).toEqual([['Docker']]);
    expect(removeConfirmedSkill(one.resume, one.ledger, 'docker').resume.skills).toEqual([]);
  });

  it('keeps a group the user has since renamed', () => {
    const added = add(resume(), 'sql');
    const renamed = { ...added.resume, skills: [{ ...added.resume.skills[0], name: 'Data' }] };
    expect(removeConfirmedSkill(renamed, added.ledger, 'sql').resume.skills)
      .toEqual([{ id: 'job-match-1', name: 'Data', keywords: [] }]);
  });

  it('can undo everything it added at once', () => {
    const data = resume(['Java']);
    const first = add(data, 'sql');
    const second = add(first.resume, 'docker', first.ledger, 2);
    expect(removeAllConfirmedSkills(second.resume, second.ledger)).toEqual({ resume: data, ledger: [] });
  });
});

describe('after the user edits the resume', () => {
  it('forgets what is no longer there', () => {
    const first = add(resume(['Java']), 'sql');
    const second = add(first.resume, 'docker', first.ledger, 2);
    const edited = resume(['Java', 'Docker']);
    expect(reconcileLedger(edited, second.ledger).map(e => e.canonicalSkill)).toEqual(['docker']);
  });
});
