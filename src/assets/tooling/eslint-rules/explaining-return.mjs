/**
 * explaining-return: a `return` hands back a value that already has a name.
 *
 * It refuses two shapes. Logic on the return line (a call, a ternary, an
 * operation, an object) hides what the function produces, so it gets a named
 * const. A const that only renames another variable on its way out
 * (`const parsed = blobs; return parsed;`) explains nothing, so it goes.
 *
 * why: the text heuristic this rule replaced asked for a const above every
 * return, and code grew renames to satisfy it. Reading the syntax tree lets a
 * plain name, a property path or a literal return as it is. JSX, functions and
 * classes return as they are too: the function's own name explains them.
 */
const LOGIC_SHAPES = {
  ArrayExpression: "array",
  AssignmentExpression: "assignment",
  AwaitExpression: "awaited value",
  BinaryExpression: "operation",
  CallExpression: "call",
  ConditionalExpression: "ternary",
  ImportExpression: "import",
  LogicalExpression: "logical expression",
  NewExpression: "constructor",
  ObjectExpression: "object",
  SequenceExpression: "sequence",
  TaggedTemplateExpression: "tagged template",
  TemplateLiteral: "template literal",
  UnaryExpression: "operation",
  UpdateExpression: "operation",
  YieldExpression: "yielded value",
};

const SIGNS = new Set(["-", "+"]);

// why: the write that declares the const and the read in the return.
const RENAME_REFERENCE_COUNT = 2;

const TRANSPARENT_WRAPPERS = new Set([
  "ChainExpression",
  "TSAsExpression",
  "TSNonNullExpression",
  "TSSatisfiesExpression",
  "TSTypeAssertion",
]);

export const explainingReturn = {
  meta: {
    type: "suggestion",
    docs: {
      description:
        "require a named const for logic in a return, and refuse one that only renames a variable",
    },
    fixable: "code",
    schema: [],
    messages: {
      unnamed: "Name this {{shape}} in a const before returning it.",
      rename:
        "'{{alias}}' only renames '{{source}}'. Return '{{source}}' itself.",
    },
  },

  create(context) {
    const visitors = {
      ReturnStatement(node) {
        if (node.argument === null) {
          return;
        }

        const shape = findLogicShape(node.argument);
        if (shape !== null) {
          context.report({ node, messageId: "unnamed", data: { shape } });
          return;
        }

        reportRename(node);
      },
    };

    function reportRename(returnNode) {
      const declaration = findRenameDeclaration(returnNode);
      if (declaration === null || isReadElsewhere(declaration)) {
        return;
      }

      const [{ id, init }] = declaration.declarations;

      context.report({
        node: declaration,
        messageId: "rename",
        data: { alias: id.name, source: init.name },
        fix: (fixer) =>
          returnSourceDirectly(fixer, { declaration, returnNode, init }),
      });
    }

    // why: a callback above the pair may read the const too, and removing it
    // would leave that callback with a name that no longer exists.
    function isReadElsewhere(declaration) {
      const [alias] = context.sourceCode.getDeclaredVariables(declaration);

      const hasOtherReads = alias.references.length > RENAME_REFERENCE_COUNT;
      return hasOtherReads;
    }

    // why: a comment between the two statements would be deleted with the
    // const, so the finding stays and the author decides where it goes.
    function returnSourceDirectly(fixer, { declaration, returnNode, init }) {
      const pairRange = [declaration.range[0], returnNode.range[1]];

      const hasComment = context.sourceCode
        .getAllComments()
        .some(
          (comment) =>
            comment.range[0] >= pairRange[0] &&
            comment.range[1] <= pairRange[1],
        );

      if (hasComment) {
        return null;
      }

      const directReturn = fixer.replaceTextRange(
        pairRange,
        `return ${init.name};`,
      );

      return directReturn;
    }

    return visitors;
  },
};

function findLogicShape(expression) {
  const value = unwrapExpression(expression);

  if (value.type === "MemberExpression") {
    const shapeInPath = findShapeInPath(value);
    return shapeInPath;
  }

  if (isPlainValue(value)) {
    return null;
  }

  const shape = LOGIC_SHAPES[value.type] ?? null;
  return shape;
}

// why: `order.total` is a name, and `findOrder(id).total` hides a call.
function findShapeInPath(member) {
  const shapeInObject = findLogicShape(member.object);
  if (shapeInObject !== null || !member.computed) {
    return shapeInObject;
  }

  const shapeInKey = findLogicShape(member.property);
  return shapeInKey;
}

function unwrapExpression(expression) {
  let value = expression;

  while (TRANSPARENT_WRAPPERS.has(value.type)) {
    value = value.expression;
  }

  return value;
}

/**
 * why: an empty list, an empty object, a fixed template and `-1` hold no
 * logic. Naming them repeats what the function's own name says.
 */
function isPlainValue(value) {
  const isEmptyArray =
    value.type === "ArrayExpression" && value.elements.length === 0;

  const isEmptyObject =
    value.type === "ObjectExpression" && value.properties.length === 0;

  const isFixedTemplate =
    value.type === "TemplateLiteral" && value.expressions.length === 0;

  const isSignedLiteral =
    value.type === "UnaryExpression" &&
    SIGNS.has(value.operator) &&
    value.argument.type === "Literal";

  const isPlain =
    isEmptyArray || isEmptyObject || isFixedTemplate || isSignedLiteral;

  return isPlain;
}

/**
 * why: `undefined` parses as an identifier and is a value, so a const that
 * names it says something. A type annotation says something too.
 */
function findRenameDeclaration(returnNode) {
  const returned = returnNode.argument;
  const declaration = findPreviousStatement(returnNode);

  const isSingleConst =
    declaration?.type === "VariableDeclaration" &&
    declaration.kind === "const" &&
    declaration.declarations.length === 1;

  if (!isSingleConst || returned.type !== "Identifier") {
    return null;
  }

  const [{ id, init }] = declaration.declarations;

  const isReturnedName =
    id.type === "Identifier" && id.name === returned.name && !id.typeAnnotation;

  const isOtherVariable =
    init.type === "Identifier" && init.name !== "undefined";

  const renameDeclaration =
    isReturnedName && isOtherVariable ? declaration : null;

  return renameDeclaration;
}

function findPreviousStatement(statement) {
  const { parent } = statement;
  const siblings =
    parent.type === "SwitchCase" ? parent.consequent : parent.body;

  if (!Array.isArray(siblings)) {
    return null;
  }

  const previousStatement = siblings[siblings.indexOf(statement) - 1] ?? null;
  return previousStatement;
}
