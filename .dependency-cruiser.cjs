/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment: "Circular dependencies are forbidden.",
      from: {},
      to: {
        circular: true,
      },
    },
    {
      name: "no-cross-feature-imports",
      severity: "error",
      comment:
        "Features cannot import from other features. Compose them in src/app/ or lift shared code to src/components/, src/hooks/, src/lib/, src/types/, or src/utils/.",
      from: {
        path: "^src/features/([^/]+)/",
      },
      to: {
        path: "^src/features/([^/]+)/",
        pathNot: "^src/features/$1/",
      },
    },
    {
      name: "no-feature-deep-imports",
      severity: "error",
      comment:
        "Code outside a feature must import from the feature's index.ts(x) barrel, never from its internal files.",
      from: {
        path: "^src/(?!features/)",
      },
      to: {
        path: "^src/features/[^/]+/.+",
        pathNot: "^src/features/[^/]+/index\\.(ts|tsx)$",
      },
    },
    {
      name: "no-shared-importing-features-or-app",
      severity: "error",
      comment:
        "Shared modules must not depend on feature or app layers.",
      from: {
        path: "^src/(components|config|hooks|lib|types|utils)/",
      },
      to: {
        path: "^src/(features|app)/",
      },
    },
    {
      name: "no-features-importing-app",
      severity: "error",
      comment:
        "Features must not depend on the app composition layer.",
      from: {
        path: "^src/features/",
      },
      to: {
        path: "^src/app/",
      },
    },
    {
      name: "no-prod-importing-test-only",
      severity: "error",
      comment:
        "Production code must not import test files or anything from src/testing/.",
      from: {
        pathNot: [
          "\\.(test|spec)\\.(ts|tsx)$",
          "^src/testing/",
        ],
      },
      to: {
        path: [
          "\\.(test|spec)\\.(ts|tsx)$",
          "^src/testing/",
        ],
      },
    },
    {
      name: "no-features-importing-mocks",
      severity: "error",
      comment:
        "Production code under src/features/ must not import from src/mocks/.",
      from: {
        path: "^src/features/",
        pathNot: "\\.(test|spec)\\.(ts|tsx)$",
      },
      to: {
        path: "^src/mocks/",
      },
    },
  ],
  options: {
    doNotFollow: {
      path: "node_modules",
    },
    tsConfig: {
      fileName: "tsconfig.app.json",
    },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default"],
      extensions: [".ts", ".tsx", ".js", ".jsx", ".json"],
      mainFields: ["module", "main"],
    },
  },
};
