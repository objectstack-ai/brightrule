import { describe, it, expect } from 'vitest';
import { PolicyInquirySkill } from '../policy-inquiry.skill.js';

// The platform expects an app's skills to add up to no more than 8,000
// characters of composed text (cloud `packages/service-ai/src/package-skills.ts`,
// PACKAGE_SKILL_TEXT_CAP, ADR-0118 D5; raised from 6,000 by cloud#5361). Over
// it, the skills still load but the app gets an `over-text-cap` warning, and
// objectstack#39102 moves the refusal to build time — so keep it under.
//
// What the cap measures is the skill's composed section
// (`SkillRegistry.composeSkillSection` in cloud `skill-registry.ts`): a
// heading line, the description, the instructions and a `Tools:` line, joined
// by newlines. This test rebuilds that section the same way.
const PLATFORM_CAP = 8_000;

function composedSection(skill: {
  label?: string;
  name: string;
  description?: string;
  instructions?: string;
  tools?: string[];
}): string {
  const lines = [`\n### ${skill.label} (${skill.name})`];
  if (skill.description) lines.push(skill.description);
  if (skill.instructions) lines.push(skill.instructions);
  if (skill.tools && skill.tools.length > 0) lines.push(`Tools: ${skill.tools.join(', ')}`);
  return lines.join('\n');
}

describe('the policy-inquiry skill text', () => {
  it('stays under the platform cap for app skills', () => {
    const size = composedSection(PolicyInquirySkill as Parameters<typeof composedSection>[0]).length;
    expect(size).toBeLessThanOrEqual(PLATFORM_CAP);
  });
});
