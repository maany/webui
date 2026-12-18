const nextJest = require('next/jest')
const { withEsmPackages } = require('../jest.esm')

const createJestConfig = nextJest({
    // Provide the path to your Next.js app to load next.config.js and .env files in your test environment
    dir: './',
})

// Tests for src/lib/sdk-ai. sdk-ai is framework-free, so unlike test/sdk there are no auth or next-auth mocks:
// a test that needs one is testing app code and belongs in another project.
/** @type {import('jest').Config} */
const customJestConfig = {
    displayName: 'sdk-ai',
    rootDir: '../../',
    setupFiles: ['<rootDir>/test/jest.polyfills.js'],
    setupFilesAfterEnv: ['<rootDir>/test/sdk-ai/jest.sdk-ai.setup.ts'],
    moduleDirectories: ['node_modules', '<rootDir>/'],
    moduleNameMapper: {
        '^@/(.*)$': '<rootDir>/src/$1',
    },
    // jsdom, like test/sdk, so browser adapters (localStorage, IndexedDB fakes) run as they do today.
    // Node-only server code can opt out with the `@jest-environment node` docblock.
    testEnvironment: 'jest-environment-jsdom',
    testRegex: 'test/sdk-ai/.*\\.test\\.(ts|tsx)$',
}

// createJestConfig is exported this way to ensure that next/jest can load the Next.js config which is async.
// withEsmPackages lets Jest compile ESM-only dependencies such as @tanstack/ai (see test/jest.esm.js).
module.exports = withEsmPackages(createJestConfig(customJestConfig))
