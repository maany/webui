/**
 * Node module hooks for the golden capture script: resolve the `@/` alias and extensionless imports of the
 * WebUI sources, and transpile .ts and .tsx files with the repo's own TypeScript. Registered by register.mjs.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve as resolvePath } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const repoRoot = resolvePath(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const EXTENSIONS = ['', '.ts', '.tsx', '.js', '.mjs', '.json', '/index.ts', '/index.tsx', '/index.js'];
// Packages that refuse to load outside their framework; the captured modules never call them.
const STUBS = new Set(['server-only', 'client-only']);

function findFile(base) {
    for (const extension of EXTENSIONS) {
        const candidate = base + extension;
        if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
    }
    return undefined;
}

export async function resolve(specifier, context, nextResolve) {
    if (STUBS.has(specifier)) return { url: 'golden-stub:empty', shortCircuit: true };
    let base;
    if (specifier.startsWith('@/test/')) base = join(repoRoot, 'test', specifier.slice('@/test/'.length));
    else if (specifier.startsWith('@/')) base = join(repoRoot, 'src', specifier.slice(2));
    else if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file:')) {
        const parent = fileURLToPath(context.parentURL);
        if (!parent.includes('node_modules')) base = resolvePath(dirname(parent), specifier);
    }
    if (base) {
        const file = findFile(base);
        if (file) return { url: pathToFileURL(file).href, shortCircuit: true };
    }
    return nextResolve(specifier, context);
}

const COMPILER_OPTIONS = {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
    jsx: ts.JsxEmit.ReactJSX,
    esModuleInterop: true,
    experimentalDecorators: true,
    emitDecoratorMetadata: true,
};

export async function load(url, context, nextLoad) {
    if (url === 'golden-stub:empty') return { format: 'module', source: 'export {};', shortCircuit: true };
    if (url.startsWith('file:') && !url.includes('/node_modules/')) {
        const file = fileURLToPath(url);
        if (/\.tsx?$/.test(file)) {
            const output = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: COMPILER_OPTIONS, fileName: file });
            return { format: 'module', source: output.outputText, shortCircuit: true };
        }
        if (file.endsWith('.json')) {
            return { format: 'module', source: `export default ${readFileSync(file, 'utf8')};`, shortCircuit: true };
        }
    }
    return nextLoad(url, context);
}
