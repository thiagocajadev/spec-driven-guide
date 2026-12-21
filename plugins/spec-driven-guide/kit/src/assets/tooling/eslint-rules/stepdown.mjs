/**
 * stepdown: a helper with one caller sits below that caller.
 *
 * A file reads top-down, intent first and detail after. A top-level function
 * whose every use is inside one other top-level function is a detail of it,
 * so it is declared after it. A function that is exported, used by two
 * functions, or used at module level has no single caller and may sit anywhere.
 *
 * why: the check this rule replaced counted functions per file, which said
 * nothing about their order and pushed code into new files to pass the count.
 *
 * No autofix: a function moves together with the comment that explains it,
 * and the rule cannot tell which comment that is.
 */
export const stepdown = {
  meta: {
    type: "suggestion",
    docs: {
      description: "require a helper with one caller to sit below that caller",
    },
    schema: [],
    messages: {
      above: "Move '{{helper}}' below '{{caller}}', its only caller.",
    },
  },

  create(context) {
    function reportHelpersAboveCaller(program) {
      const functions = program.body.map(readFunction).filter(Boolean);
      const callers = mapOnlyCallers(functions, context.sourceCode);

      for (const [helper, caller] of callers) {
        const isAbove = helper.range[0] < caller.range[0];

        if (isAbove && !isInCycle(helper, callers)) {
          context.report({
            node: helper.id,
            messageId: "above",
            data: { helper: helper.id.name, caller: caller.id.name },
          });
        }
      }
    }

    const visitors = { Program: reportHelpersAboveCaller };
    return visitors;
  },
};

function readFunction(statement) {
  const isNamedFunction =
    statement.type === "FunctionDeclaration" ||
    (statement.type === "ExportNamedDeclaration" &&
      statement.declaration?.type === "FunctionDeclaration") ||
    (statement.type === "ExportDefaultDeclaration" &&
      statement.declaration.type === "FunctionDeclaration" &&
      statement.declaration.id !== null);

  if (!isNamedFunction) {
    return null;
  }

  const functionNode = statement.declaration ?? statement;
  return functionNode;
}

function mapOnlyCallers(functions, sourceCode) {
  const callers = new Map();

  for (const helper of functions) {
    const caller = findOnlyCaller(helper, functions, sourceCode);

    if (caller !== null) {
      callers.set(helper, caller);
    }
  }

  return callers;
}

function findOnlyCaller(helper, functions, sourceCode) {
  const isExported = helper.parent.type !== "Program";
  if (isExported) {
    return null;
  }

  const helperVariable = sourceCode
    .getDeclaredVariables(helper)
    .find((variable) => variable.name === helper.id.name);

  const users = new Set(
    helperVariable.references.map(({ identifier }) =>
      functions.find((candidate) => isInside(identifier, candidate)),
    ),
  );

  // why: a recursive call is the helper's own business, not a second caller.
  users.delete(helper);

  const [onlyUser] = users;
  const onlyCaller = users.size === 1 && onlyUser ? onlyUser : null;
  return onlyCaller;
}

function isInside(node, container) {
  const isContained =
    node.range[0] >= container.range[0] && node.range[1] <= container.range[1];

  return isContained;
}

/**
 * why: two functions that only call each other have no order that satisfies
 * both, so a cycle of only callers is left alone.
 */
function isInCycle(helper, callers) {
  const visited = new Set();
  let current = callers.get(helper);

  while (current !== undefined && !visited.has(current)) {
    if (current === helper) {
      return true;
    }

    visited.add(current);
    current = callers.get(current);
  }

  return false;
}
