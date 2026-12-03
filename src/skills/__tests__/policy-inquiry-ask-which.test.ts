import { describe, expect, it } from 'vitest';
import { PolicyInquirySkill } from '../policy-inquiry.skill.js';

const skill = PolicyInquirySkill as { instructions?: string; tools?: string[] };
const instructions = skill.instructions ?? '';

// When the asker's company is unknown and units rule differently, the skill
// asks through the platform's `ask_which`, which the console draws as a
// clickable question card, instead of a question the employee has to type.
describe('the policy-inquiry skill, on asking which company', () => {
  it('declares ask_which', () => {
    expect(skill.tools).toContain('ask_which');
  });

  it('asks through ask_which with the units as readings, within the tool’s 2–3', () => {
    expect(instructions).toContain('调用 ask_which 问「您在哪家公司？」');
    expect(instructions).toContain('「其他单位（按集团规定）」，共 2–3 项');
  });

  it('keeps the typed question where the card cannot carry it', () => {
    expect(instructions).toContain('另有规定的公司超过 2 家，或没有 ask_which 时');
    expect(instructions).toContain('请问您在哪家公司？告诉我后按贵公司的规定答复');
  });
});
