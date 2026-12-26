// Source files for the guard tests: rules checked on the code itself, not on its behaviour.
import { readdirSync, readFileSync } from 'fs'
import { join, relative, resolve } from 'path'

export const SRC = resolve(__dirname, '../../..')
const TEST_CODE = /(\.(test|spec)\.tsx?$)|(\/__tests__\/)/

export interface SourceFile { path: string; text: string }

/** Every non-test .ts/.tsx file under src/<dir>, with paths relative to src/ */
export function sources(dir: string): SourceFile[] {
  return readdirSync(join(SRC, dir), { recursive: true, withFileTypes: true })
    .filter(e => e.isFile() && /\.tsx?$/.test(e.name))
    .map(e => join(e.parentPath, e.name))
    .map(file => ({ file, path: relative(SRC, file).replace(/\\/g, '/') }))
    .filter(({ path }) => !TEST_CODE.test(path))
    .map(({ file, path }) => ({ path, text: readFileSync(file, 'utf8') }))
}
