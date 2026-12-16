// The project uses Node 20 typings. Only the optional volume adapter needs 22.13+.
declare module "node:sqlite" {
  export class DatabaseSync {
    constructor(path: string);
    exec(sql: string): void;
    prepare(sql: string): {
      get(): unknown;
      run(...args: string[]): { changes: number };
    };
    close(): void;
  }
}
