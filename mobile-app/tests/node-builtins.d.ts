declare module 'node:test' {
  export function describe(name: string, fn: () => void | Promise<void>): void;
  export function it(name: string, fn: () => void | Promise<void>): void;
  export function beforeEach(fn: () => void | Promise<void>): void;
}

declare module 'node:assert/strict' {
  const assert: {
    equal(actual: unknown, expected: unknown, message?: string): void;
    notEqual(actual: unknown, expected: unknown, message?: string): void;
    deepEqual(actual: unknown, expected: unknown, message?: string): void;
    ok(value: unknown, message?: string): void;
  };
  export default assert;
}

interface KmrgTestEnv {
  reset: () => void;
  getInteractions?: () => any[];
  seedInteractions?: (rows: any[]) => void;
  getCoupleStates?: () => any[];
  setCoupleStatesTableMissing?: (missing: boolean) => void;
  seedCoupleState?: (row: { state_key: string; sender?: string; payload: any; updated_at?: string }) => void;
  getStorageMap?: () => Map<string, string>;
}

declare var process: {
  env: Record<string, string | undefined>;
};

declare var global: typeof globalThis & {
  __kmrgTestEnv: KmrgTestEnv;
};
