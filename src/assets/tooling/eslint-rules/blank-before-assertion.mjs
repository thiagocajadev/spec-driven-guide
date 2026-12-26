// why: a file of Windows ends each line with \r\n.
const BLANK_LINE = /\n\r?\n/;

export const blankBeforeAssertion = {
  meta: {
    type: "layout",
    docs: {
      description:
        "require a blank line before the first assertion in each test block",
    },
    fixable: "whitespace",
    schema: [],
  },

  create(context) {
    const lineBreak = context.sourceCode.text.includes("\r\n") ? "\r\n" : "\n";

    function isAssertionCall(node) {
      if (node.type === "CallExpression") {
        const callee = node.callee;
        if (callee.type === "Identifier") {
          const isExpectCall = callee.name === "expect";
          return isExpectCall;
        }

        if (callee.type === "MemberExpression") {
          if (
            callee.object.type === "Identifier" &&
            callee.object.name === "assert"
          ) {
            return true;
          }

          const isChainedAssertion = isAssertionCall(callee.object);
          return isChainedAssertion;
        }
      }

      if (node.type === "MemberExpression") {
        const isMemberAssertion = isAssertionCall(node.object);
        return isMemberAssertion;
      }

      return false;
    }

    function isPreviousSiblingAssertion(node) {
      const siblings = node.parent?.body;
      if (!siblings) {
        return false;
      }

      const index = siblings.indexOf(node);
      if (index <= 0) {
        return false;
      }

      const { type, expression } = siblings[index - 1];
      const previousCall =
        expression?.type === "AwaitExpression"
          ? expression.argument
          : expression;

      const isPreviousAssertion =
        type === "ExpressionStatement" && isAssertionCall(previousCall);

      return isPreviousAssertion;
    }

    function hasBlankLineBefore(node) {
      const tokenBefore = context.sourceCode.getTokenBefore(node);
      if (!tokenBefore) {
        return true;
      }

      if (tokenBefore.value === "{") {
        return true;
      }

      const textBetween = context.sourceCode.text.slice(
        tokenBefore.range[1],
        node.range[0],
      );

      const hasBlankLine = BLANK_LINE.test(textBetween);
      return hasBlankLine;
    }

    const visitors = {
      ExpressionStatement(node) {
        if (!isAssertionCall(node.expression)) {
          return;
        }

        if (isPreviousSiblingAssertion(node)) {
          return;
        }

        if (hasBlankLineBefore(node)) {
          return;
        }

        context.report({
          node,
          message: "Expected a blank line before the first assertion.",
          fix(fixer) {
            const tokenBefore = context.sourceCode.getTokenBefore(node);
            // why: a comment at the end of the line speaks of that line, so the
            // blank line goes after it.
            const lineEnd = context.sourceCode
              .getCommentsAfter(tokenBefore)
              .filter(({ loc }) => loc.start.line === tokenBefore.loc.end.line)
              .at(-1);

            const blankLineFix = fixer.insertTextAfter(
              lineEnd ?? tokenBefore,
              lineBreak,
            );

            return blankLineFix;
          },
        });
      },
    };

    return visitors;
  },
};
