import { describe, it, expect } from 'vitest';
import { PolicyInquirySkill } from '../policy-inquiry.skill.js';

// The platform loads an app's skills only while their composed text stays
// under 6,000 characters (cloud `packages/service-ai/src/package-skills.ts`,
// PACKAGE_SKILL_TEXT_CAP, ADR-0118 D5). A skill over it is left out of the
// turn whole, with only a log line: the ask agent then answers with its
// generic tools and none of these rules.
//
// What the cap measures is the skill's composed section
// (`SkillRegistry.composeSkillSection` in cloud `skill-registry.ts`): a
// heading line, the description, the instructions and a `Tools:` line, joined
// by newlines. This test rebuilds that section the same way.
const PLATFORM_CAP = 6_000;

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
