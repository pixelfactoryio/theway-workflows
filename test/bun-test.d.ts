declare module "bun:test" {
  export function test(name: string, fn: () => void | Promise<void>, timeout?: number): void
  export namespace test {
    function skipIf(condition: boolean): (name: string, fn: () => void | Promise<void>, timeout?: number) => void
  }
  export function afterEach(fn: () => void): void
  export function expect(actual: unknown): Matchers
  /** The matchers the tests use. */
  interface Matchers {
    not: Matchers
    toBe(expected: unknown): void
    toContain(expected: unknown): void
    toEqual(expected: unknown): void
    toHaveLength(expected: number): void
    toMatch(expected: string | RegExp): void
    toStartWith(expected: string): void
    toEndWith(expected: string): void
  }
}
