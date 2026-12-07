"use strict";
/*
 * SQLite driver loader.
 * 1. Prefers the native "better-sqlite3" package when it loads on this machine.
 * 2. Falls back to Node's built-in "node:sqlite" (Node 22.13+ / 24+) so the backend still
 *    starts when better-sqlite3's native binary is missing or was built for another OS/Node version.
 * Both expose the same small API used by the project: prepare/exec/pragma/transaction/close/open.
 */

function tryBetterSqlite() {
  if (process.env.EVENTSPHERE_FORCE_NODE_SQLITE === "true") return null;
  try {
    const Database = require("better-sqlite3");
    new Database(":memory:").close(); // proves the native binding actually loads
    return Database;
  } catch (error) {
    console.warn(`better-sqlite3 is unavailable (${String(error.message).split("\n")[0]}). Trying node:sqlite instead.`);
    return null;
  }
}

function createNodeSqliteClass() {
  let DatabaseSync;
  try {
    ({ DatabaseSync } = require("node:sqlite"));
  } catch (error) {
    throw new Error(
      "No SQLite driver could be loaded. Fix: run `npm install` inside the backend folder "
      + "(delete node_modules first if it was copied from another computer), or install Node.js 22.13 or newer "
      + `(current: ${process.version}).`,
    );
  }

  const CODES = {
    787: "SQLITE_CONSTRAINT_FOREIGNKEY", 2067: "SQLITE_CONSTRAINT_UNIQUE", 1555: "SQLITE_CONSTRAINT_PRIMARYKEY",
    275: "SQLITE_CONSTRAINT_CHECK", 1299: "SQLITE_CONSTRAINT_NOTNULL", 19: "SQLITE_CONSTRAINT",
  };
  // Give node:sqlite errors the same `code` strings better-sqlite3 uses, so error handlers keep working.
  function translate(error) {
    if (error && typeof error.errcode === "number") {
      error.code = CODES[error.errcode] || (error.errcode % 256 === 19 ? "SQLITE_CONSTRAINT" : "SQLITE_ERROR");
    }
    return error;
  }
  const guard = (fn) => (...args) => { try { return fn(...args); } catch (error) { throw translate(error); } };

  return class NodeSqliteDatabase {
    constructor(file) {
      this.db = new DatabaseSync(file);
      this.depth = 0;
    }

    get open() { return this.db.isOpen !== false; }

    prepare(sql) {
      const statement = this.db.prepare(sql);
      // better-sqlite3 ignores extra keys in a named-parameter object; node:sqlite throws. Match that behaviour.
      const names = new Set([...String(sql).matchAll(/[@:$]([A-Za-z_]\w*)/g)].map((match) => match[1]));
      const clean = (params) => params.map((value) => {
        if (typeof value === "boolean") return Number(value);
        if (value && typeof value === "object" && !Array.isArray(value) && !(value instanceof Uint8Array)) {
          return Object.fromEntries(Object.entries(value)
            .filter(([key]) => names.has(key))
            .map(([key, item]) => [key, typeof item === "boolean" ? Number(item) : item]));
        }
        return value;
      });
      return {
        get: guard((...params) => statement.get(...clean(params))),
        all: guard((...params) => statement.all(...clean(params))),
        run: guard((...params) => statement.run(...clean(params))),
      };
    }

    exec(sql) { guard(() => this.db.exec(sql))(); return this; }

    pragma(text) {
      const rows = this.db.prepare(`PRAGMA ${text}`).all();
      return rows;
    }

    transaction(fn) {
      return (...args) => {
        const nested = this.depth > 0;
        const savepoint = `sp_${this.depth}`;
        this.db.exec(nested ? `SAVEPOINT ${savepoint}` : "BEGIN");
        this.depth += 1;
        try {
          const result = fn(...args);
          this.depth -= 1;
          this.db.exec(nested ? `RELEASE ${savepoint}` : "COMMIT");
          return result;
        } catch (error) {
          this.depth -= 1;
          try { this.db.exec(nested ? `ROLLBACK TO ${savepoint}; RELEASE ${savepoint}` : "ROLLBACK"); } catch (ignored) { /* ignore */ }
          throw error;
        }
      };
    }

    close() { if (this.open) this.db.close(); }
  };
}

module.exports = tryBetterSqlite() || createNodeSqliteClass();
