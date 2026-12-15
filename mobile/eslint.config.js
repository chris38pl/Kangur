/** @type {import('eslint').Linter.Config[]} */
const expoConfig = require("eslint-config-expo/flat");

module.exports = [
  ...expoConfig,
  {
    ignores: ["node_modules/", ".expo/", "dist/", "scripts/", "index.js"],
  },
  {
    // React Compiler eslint rules false-positive on Reanimated shared values /
    // gesture worklets (mutating `.value`, closing over shared values).
    files: ["**/*.{ts,tsx}"],
    rules: {
      "react-hooks/immutability": "off",
      "react-hooks/refs": "off",
    },
  },
  {
    // NativeWind (react-native-css-interop) turns a style function into an empty
    // style on iOS and Android. The browser keeps it, so a preview hides the bug.
    files: ["**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "JSXAttribute[name.name='style'] > JSXExpressionContainer > :matches(ArrowFunctionExpression, FunctionExpression)",
          message:
            "A style function is lost on phones. Use <Pressable>{({ pressed }) => <View style={{ ... }} />}</Pressable>.",
        },
      ],
    },
  },
];
