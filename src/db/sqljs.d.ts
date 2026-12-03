declare module "sql.js" {
  type BindParams =
    | (string | number | Uint8Array | null)[]
    | Record<string, string | number | Uint8Array | null>;

  interface SqlJsStatement {
    bind(values?: BindParams): boolean;
    step(): boolean;
    getAsObject(params?: BindParams): Record<string, string | number | Uint8Array | null>;
    free(): boolean;
  }

  interface QueryExecResult {
    columns: string[];
    values: (string | number | Uint8Array | null)[][];
  }

  class SqlJsDatabase {
    constructor(data?: ArrayLike<number> | Buffer | null);
    run(sql: string, params?: BindParams): SqlJsDatabase;
    exec(sql: string, params?: BindParams): QueryExecResult[];
    prepare(sql: string, params?: BindParams): SqlJsStatement;
    export(): Uint8Array;
  }

  interface SqlJsStatic {
    Database: typeof SqlJsDatabase;
  }

  export default function initSqlJs(config?: {
    locateFile?: (file: string, scriptDirectory: string) => string;
  }): Promise<SqlJsStatic>;
}
