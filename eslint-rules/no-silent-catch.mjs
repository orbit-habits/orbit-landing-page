function isMember(callee, name) {
  if (callee.type !== "MemberExpression") return false;
  if (!callee.computed)
    return callee.property.type === "Identifier" && callee.property.name === name;
  return callee.property.type === "Literal" && callee.property.value === name;
}

function isUndefinedValue(node) {
  if (node.type === "Identifier") return node.name === "undefined";
  return (
    node.type === "UnaryExpression" &&
    node.operator === "void" &&
    node.argument.type === "Literal" &&
    node.argument.value === 0
  );
}

function dropsValue(statement) {
  if (statement.type === "EmptyStatement") return true;
  if (statement.type !== "ReturnStatement") return false;
  return statement.argument === null || isUndefinedValue(statement.argument);
}

function isSilentHandler(handler) {
  if (handler.type !== "ArrowFunctionExpression" && handler.type !== "FunctionExpression")
    return false;
  if (handler.body.type !== "BlockStatement") return isUndefinedValue(handler.body);
  return handler.body.body.every(dropsValue);
}

export default {
  meta: {
    type: "problem",
    docs: { description: "Disallow a dropped error with no comment that says why" },
    schema: [],
    messages: {
      silentCatch: "This drops an error with no reason. Add a comment inside that says why.",
    },
  },
  create(context) {
    const { sourceCode } = context;
    const hasComment = (node) => sourceCode.getCommentsInside(node).length > 0;

    function checkHandler(handler) {
      if (!handler || !isSilentHandler(handler) || hasComment(handler)) return;
      context.report({ node: handler, messageId: "silentCatch" });
    }

    return {
      CatchClause(node) {
        if (
          node.body.body.every((statement) => statement.type === "EmptyStatement") &&
          !hasComment(node.body)
        )
          context.report({ node, messageId: "silentCatch" });
      },
      CallExpression(node) {
        if (isMember(node.callee, "catch")) checkHandler(node.arguments[0]);
        else if (isMember(node.callee, "then")) checkHandler(node.arguments[1]);
      },
    };
  },
};
