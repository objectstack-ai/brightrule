import { describe, it, expect } from 'vitest';
import { PolicyInquirySkill } from '../policy-inquiry.skill.js';

// The platform measures an app's skills against a composed-text cap (cloud
// `packages/service-ai/src/package-skills.ts`, PACKAGE_SKILL_TEXT_CAP,
// ADR-0118 D5). cloud#5361 raised it from 6,000 to 8,000 and stopped dropping
// a skill over it (a warning only); a server before that leaves a skill over
// 6,000 out of the turn whole. Keep a margin for the section header and
// `Tools:` line the platform adds around label, description and instructions.
const PLATFORM_CAP = 8_000;
const MARGIN = 400;

describe('the policy-inquiry skill text', () => {
  it('stays under the platform cap for app skills', () => {
    const { label = '', description = '', instructions = '' } = PolicyInquirySkill as {
      label?: string;
      description?: string;
      instructions?: string;
    };
    const size = label.length + description.length + instructions.length;
    expect(size).toBeLessThanOrEqual(PLATFORM_CAP - MARGIN);
  });
});
