module.exports = {
  transform: { "^.+\\.tsx?$": ["ts-jest", { tsconfig: "tsconfig.json" }] },
  testMatch: ["**/*.spec.ts", "**/*.spec.tsx"],
  testTimeout: 60000,
  roots: ["<rootDir>/apps"],
};
