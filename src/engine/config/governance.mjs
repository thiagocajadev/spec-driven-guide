import path from "node:path";
import { fileURLToPath } from "node:url";
import { NarrativeHeuristics } from "./heuristics/narrative-heuristics.mjs";
import { TextFile } from "../../assets/tooling/scripts/text-file.mjs";

/**
 * Governance SSOT: extracts the Form section of the Work Checklist from
 * code-style.md and wires each labeled item to its narrative-heuristic validator.
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STANDARDS_PATH = path.resolve(
  __dirname,
  "../../assets/skills/code-style.md",
);

const NARRATIVE_VALIDATION_STRATEGIES = {
  "Narrative Siblings": NarrativeHeuristics.validateNarrativeSiblings,
  "Explaining Returns": NarrativeHeuristics.validateExplainingReturns,
  "No framework abbreviations": NarrativeHeuristics.validateNamingDiscipline,
  "Vertical Density": NarrativeHeuristics.validateVerticalDensity,
  "Revealing Module Pattern":
    NarrativeHeuristics.validateRevealingModulePattern,
  "Boolean prefix": NarrativeHeuristics.validateBooleanPrefixes,
  "No section banners": NarrativeHeuristics.validateNoSectionBanners,
  "Pure entry point": NarrativeHeuristics.validateSlaCompliance,
};

/**
 * why: a label names a principle and its heuristic checks a narrower shape,
 * so "Boolean prefix" passing said more than it inspected. Each label carries
 * what its heuristic reads, and the audit prints it beside a failure.
 */
const HEURISTIC_SCOPES = {
  "Pure entry point":
    "the bodies of run, start and init: one statement, or const x = call(); return x;, with no console.log, path.resolve or process.argv",
  "Narrative Siblings":
    "function density only: more than 12 top-level functions, with fewer than half named in an export object",
  "Explaining Returns":
    "every return of an expression, or of a name with no const above it",
  "Revealing Module Pattern":
    "an export const X = { ... }; object, and no default export",
  "Vertical Density":
    "double blank lines, a loose explaining-return pair and an orphan declaration",
  "Boolean prefix":
    "four names only: loading, error, active and valid, declared without a prefix",
  "No framework abbreviations":
    "the banned abbreviations of code-style.md, as identifiers",
  "No section banners": "comment dividers such as // --- Section ---",
};

function loadDynamicRules() {
  const content = TextFile.read(STANDARDS_PATH);
  const dynamicRules = parseWorkChecklist(content);
  return dynamicRules;
}

/**
 * why: an empty checklist used to come back when the section was missing, and
 * TEST then verified nothing and passed. A Form check with nothing to inspect
 * is the vacuous pass this project exists to prevent, so a missing section
 * fails loudly at load instead.
 */
export function parseWorkChecklist(content) {
  const ruleSection = content.match(
    /<rule name="WorkChecklist">([\s\S]*?)<\/rule>/,
  );

  if (!ruleSection) {
    throw new Error('code-style.md has no <rule name="WorkChecklist">.');
  }

  const formSection = ruleSection[1].match(/### Form[^\n]*\n([\s\S]+)/);
  if (!formSection) {
    throw new Error("The WorkChecklist rule has no ### Form section.");
  }

  const checklistItemRegex =
    /- \[\s\] (?:\*\*)?(.+?)(?:\*\*)?(?:\s*:\s*(.*)|\s*\(.*\))?$/gm;

  const ruleLines = formSection[1].match(checklistItemRegex);
  if (!ruleLines) {
    throw new Error("The WorkChecklist Form section lists no items.");
  }

  const singleItemRegex =
    /- \[\s\] (?:\*\*)?(.+?)(?:\*\*)?(?:\s*:\s*(.*)|\s*\(.*\))?$/;

  const dynamicRules = ruleLines.map((ruleLine) => {
    const [, label, description] = ruleLine.match(singleItemRegex) || [];
    const id = label.toLowerCase().replace(/ /g, "-");

    const ruleEntry = {
      id,
      label,
      description: description || "",
      heuristic: NARRATIVE_VALIDATION_STRATEGIES[label] || null,
      checks: HEURISTIC_SCOPES[label] ?? null,
    };

    return ruleEntry;
  });

  const finalDynamicRules = dynamicRules;
  return finalDynamicRules;
}

export const NARRATIVE_CHECKLIST = loadDynamicRules();

export const Governance = {
  NARRATIVE_CHECKLIST,
  HEURISTIC_SCOPES,
};
