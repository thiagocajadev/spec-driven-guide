const BANNED_ABBREVIATIONS = [
  "req",
  "res",
  "ctx",
  "idx",
  "tmp",
  "arr",
  "val",
  "cb",
  "mgr",
  "ctrl",
  "svc",
  "prev",
  "fn",
];

const ATOMIC_DECLARATION_PATTERN =
  /^\s*(const|let|var|readonly)\s+[A-Za-z_]\w*\s*(:[^=]*)?=\s*[^;{]*;?\s*$/;

const CONTROL_BLOCK = /^(?:if|for|while|do|switch|try)\b[\s\S]*\{\n/;

const SECTION_BANNER_PATTERN = /^\s*(\/\/|#|--)\s*[-=]{3,}/gm;

function validateSlaCompliance(content) {
  const entryPointRegex =
    /(?:async\s+)?function\s+(run|start|init)\s*\([\s\S]*?\)\s*\{([\s\S]*?)\n\}/g;

  const violations = [];
  let regexMatch;

  while ((regexMatch = entryPointRegex.exec(content)) !== null) {
    const entryPointName = regexMatch[1];
    const shapeViolation = detectEntryPointShapeViolation(
      entryPointName,
      listStatements(regexMatch[2]),
    );

    if (shapeViolation) {
      violations.push(shapeViolation);
    }
  }

  const runFunctionMatch = content.match(
    /(?:async\s+)?function run\(\) \{([\s\S]*?)\n\}/,
  );

  if (runFunctionMatch) {
    const runBody = runFunctionMatch[1];
    const forbiddenPatterns = [
      { pattern: /console\.log\(/, label: "console.log" },
      { pattern: /path\.resolve\(/, label: "path.resolve" },
      { pattern: /process\.argv/, label: "process.argv access" },
    ];

    forbiddenPatterns.forEach((item) => {
      if (item.pattern.test(runBody)) {
        violations.push(`Implementation logic (${item.label}) in run()`);
      }
    });
  }

  const slaResult = {
    pass: violations.length === 0,
    reason:
      violations.length > 0
        ? `Pure Entry Point violation: ${violations.join("; ")}`
        : null,
  };

  return slaResult;
}

/**
 * why: the formatter spreads one call over many lines, so a line starts a
 * statement only at the indentation of the body, and not when it closes or goes
 * on with the one before it. A comment is no statement.
 */
function listStatements(functionBody) {
  const codeLines = functionBody
    .replace(/^\s*\/\*[\s\S]*?\*\//gm, "")
    .split("\n")
    .filter((line) => line.trim() !== "" && !/^\s*\/\//.test(line));

  const readIndent = (line) => line.search(/\S/);
  const bodyIndent = Math.min(...codeLines.map(readIndent));
  const statements = [];

  for (const line of codeLines) {
    const isContinued =
      statements.length > 0 &&
      (readIndent(line) > bodyIndent || /^\s*[)\]}.?:&|]/.test(line));

    if (isContinued) {
      statements.push(`${statements.pop()}\n${line.trim()}`);
      continue;
    }

    statements.push(line.trim());
  }

  return statements;
}

function detectEntryPointShapeViolation(entryPointName, statements) {
  if (statements.length === 1 && CONTROL_BLOCK.test(statements[0])) {
    const blockViolation = `${entryPointName}() holds a block of control flow: move it to a function of its own`;
    return blockViolation;
  }

  if (statements.length === 1) {
    const hasTernary = /(?<!\?)\?(?![.?])[^?]*:/.test(statements[0]);
    if (hasTernary) {
      const ternaryViolation = `${entryPointName}() has ternary on body: extract to 'const X = ...; return X;'`;
      return ternaryViolation;
    }

    return null;
  }

  if (statements.length === 2 && isCanonicalDelegationShape(statements)) {
    return null;
  }

  const lengthViolation = `${entryPointName}() body must be 1 statement OR canonical 'const X = call(); return X;' (got ${statements.length} statements)`;
  return lengthViolation;
}

function isCanonicalDelegationShape(statements) {
  const [declaration, terminal] = statements;
  const constMatch = declaration.match(/^const\s+(\w+)\s*=/);
  if (!constMatch) {
    return false;
  }

  const constName = constMatch[1];
  const expectedReturn = `return ${constName};`;

  const isMatching =
    terminal === expectedReturn || terminal === `return ${constName}`;

  return isMatching;
}

function validateNamingDiscipline(content) {
  const cleanContent = content
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*/g, "")
    .replace(/(['"`])(?:(?!\1)[^\\]|\\.)*\1/g, "");

  const abbreviationPattern = new RegExp(
    `\\b(${BANNED_ABBREVIATIONS.join("|")})\\b\\s*(?=[,)=:.])`,
    "g",
  );

  const abbreviationMatches = cleanContent.match(abbreviationPattern) || [];
  const normalized = abbreviationMatches.map((match) => match.trim());

  const namingResult = {
    pass: normalized.length === 0,
    reason:
      normalized.length > 0
        ? `Banned abbreviations detected: ${normalized.join(", ")}`
        : null,
  };

  return namingResult;
}

function validateVerticalDensity(content) {
  const lines = content.split("\n");
  const doubleBlankViolations = scanDoubleBlankLines(lines);
  const tightReturnViolations = scanExplainingReturnTight(lines);
  const orphanAtomicViolations = scanOrphanAtomic(lines);

  const violations = [
    ...doubleBlankViolations,
    ...tightReturnViolations,
    ...orphanAtomicViolations,
  ];

  const densityResult = {
    pass: violations.length === 0,
    reason:
      violations.length > 0
        ? `Vertical Density violation: ${violations.join("; ")}`
        : null,
  };

  return densityResult;
}

function scanDoubleBlankLines(lines) {
  const violations = [];

  for (let index = 0; index < lines.length - 1; index++) {
    const isDoubleBlank =
      lines[index].trim() === "" && lines[index + 1].trim() === "";

    if (isDoubleBlank) {
      violations.push(`line ${index + 1} (double blank line)`);
    }
  }

  return violations;
}

function scanExplainingReturnTight(lines) {
  const violations = [];
  const tightReturnPattern = /^\s*return\s+\w+\s*;?\s*$/;

  for (let index = 3; index < lines.length; index++) {
    const isReturnLine = tightReturnPattern.test(lines[index]);
    if (!isReturnLine) {
      continue;
    }

    const hasBlankAbove = lines[index - 1].trim() === "";
    const hasAtomicPrep = isAtomicDeclaration(lines[index - 2]);
    const hasDeclarationBoundary = isDeclarationBoundary(lines[index - 3]);

    const isTightPairViolation =
      hasBlankAbove && hasAtomicPrep && hasDeclarationBoundary;

    if (isTightPairViolation) {
      violations.push(
        `line ${index + 1} (Explaining Return pair must be tight)`,
      );
    }
  }

  return violations;
}

function scanOrphanAtomic(lines) {
  const violations = [];

  for (let index = 3; index < lines.length; index++) {
    const orphan = lines[index];
    const blankBefore = lines[index - 1];
    const pairSecond = lines[index - 2];
    const pairFirst = lines[index - 3];
    const nextLine = lines[index + 1];

    const hasOrphanShape =
      isSimpleLiteralAtomic(orphan) &&
      blankBefore.trim() === "" &&
      isSimpleLiteralAtomic(pairSecond) &&
      isSimpleLiteralAtomic(pairFirst) &&
      isIsolatedBelow(nextLine);

    if (!hasOrphanShape) {
      continue;
    }

    const isNextContinuingGroup =
      typeof nextLine === "string" && isAtomicDeclaration(nextLine);

    if (isNextContinuingGroup) {
      continue;
    }

    violations.push(
      `line ${index + 1} (orphan atomic, fold into trio or rebalance to 2+2)`,
    );
  }

  return violations;
}

function isAtomicDeclaration(line) {
  if (typeof line !== "string") {
    return false;
  }

  const hasValidShape = ATOMIC_DECLARATION_PATTERN.test(line);
  if (!hasValidShape) {
    return false;
  }

  const hasTrailingBrace = /\{\s*$/.test(line);
  const isAtomic = !hasTrailingBrace;
  return isAtomic;
}

function isSimpleLiteralAtomic(line) {
  if (!isAtomicDeclaration(line)) {
    return false;
  }

  const rhs = line.split("=").slice(1).join("=");

  const hasAwait = /\bawait\b/.test(rhs);
  const hasCall = rhs.includes("(");
  const hasIndex = rhs.includes("[");
  const isLiteralOnly = !hasAwait && !hasCall && !hasIndex;
  return isLiteralOnly;
}

function isDeclarationBoundary(line) {
  if (line === undefined || line === null) {
    return true;
  }

  const trimmed = line.trim();
  if (trimmed === "") {
    return true;
  }

  const isBlockOpen = /\{\s*$/.test(line);
  if (isBlockOpen) {
    return true;
  }

  const isArrowBlock = /=>\s*\{?\s*$/.test(line);
  return isArrowBlock;
}

function isIsolatedBelow(nextLine) {
  if (nextLine === undefined) {
    return true;
  }

  const trimmed = nextLine.trim();
  if (trimmed === "") {
    return true;
  }

  const isBlockClose = /^\s*}/.test(nextLine);
  return isBlockClose;
}

function validateRevealingModulePattern(content) {
  const hasRevealingObject = /export const \w+ = \{[\s\S]*\};/m.test(content);
  // why: written as one literal, the two words would make this very file trip its own detector.
  const forbiddenDefaultExport = "export " + "default";
  const hasExportDefault = content.includes(forbiddenDefaultExport);

  let revealingReason = null;
  if (!hasRevealingObject) {
    revealingReason = "Missing Revealing Module Pattern export.";
  } else if (hasExportDefault) {
    revealingReason = `Uses ${forbiddenDefaultExport}.`;
  }

  const revealingResult = {
    pass: hasRevealingObject && !hasExportDefault,
    reason: revealingReason,
  };

  return revealingResult;
}

function validateBooleanPrefixes(content) {
  const bareBooleanMatches = content.match(
    /\bconst\s+(loading|error|active|valid)\s*=/g,
  );

  const booleanResult = {
    pass: !bareBooleanMatches,
    reason: bareBooleanMatches
      ? `Bare boolean detected: ${bareBooleanMatches.join(", ")}`
      : null,
  };

  return booleanResult;
}

function validateNoSectionBanners(content) {
  const banners = content.match(SECTION_BANNER_PATTERN) || [];
  const uniqueBanners = [...new Set(banners.map((banner) => banner.trim()))];

  const bannerResult = {
    pass: uniqueBanners.length === 0,
    reason:
      uniqueBanners.length > 0
        ? `Section banner detected: ${uniqueBanners.join(", ")}`
        : null,
  };

  return bannerResult;
}

export const NarrativeHeuristics = {
  validateSlaCompliance,
  validateNamingDiscipline,
  validateVerticalDensity,
  validateRevealingModulePattern,
  validateBooleanPrefixes,
  validateNoSectionBanners,
};
