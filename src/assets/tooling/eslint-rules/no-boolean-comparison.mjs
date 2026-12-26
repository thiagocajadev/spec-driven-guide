const TIGHT_EXPRESSIONS = new Set([
  "Identifier",
  "MemberExpression",
  "CallExpression",
  "ChainExpression",
  "ThisExpression",
  "Literal",
  "UnaryExpression",
]);

export const noBooleanComparison = {
  meta: {
    type: "suggestion",
    docs: {
      description: "disallow comparisons to boolean literals",
    },
    // why: the two forms differ where the value is not a boolean
    // (`undefined === false`), so the change is offered and never applied alone.
    hasSuggestions: true,
    schema: [],
    messages: {
      avoidLiteral:
        "Avoid comparing to boolean literals. Use the value directly.",
      useValue: "Use {{replacement}}.",
    },
  },

  create(context) {
    function isBooleanLiteral(node) {
      const isBoolean =
        node.type === "Literal" && typeof node.value === "boolean";

      return isBoolean;
    }

    // why: anything else binds looser than the `!` or the code around it.
    function requiresParens(node) {
      const needsParens = !TIGHT_EXPRESSIONS.has(node.type);
      return needsParens;
    }

    const visitors = {
      BinaryExpression(node) {
        if (!["==", "===", "!=", "!=="].includes(node.operator)) {
          return;
        }

        const leftIsBool = isBooleanLiteral(node.left);
        const rightIsBool = isBooleanLiteral(node.right);
        if (!leftIsBool && !rightIsBool) {
          return;
        }

        const subject = rightIsBool ? node.left : node.right;
        const literal = rightIsBool ? node.right : node.left;
        const isNegated = node.operator === "!=" || node.operator === "!==";
        const wantNegated = literal.value ? isNegated : !isNegated;

        const subjectText = context.sourceCode.getText(subject);
        const wrapped = requiresParens(subject)
          ? `(${subjectText})`
          : subjectText;

        const replacement = wantNegated ? `!${wrapped}` : wrapped;

        context.report({
          node,
          messageId: "avoidLiteral",
          suggest: [
            {
              messageId: "useValue",
              data: { replacement },
              fix: (fixer) => fixer.replaceText(node, replacement),
            },
          ],
        });
      },
    };

    return visitors;
  },
};
