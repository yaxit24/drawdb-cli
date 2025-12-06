/**
 * DrawDB CLI - Main module export
 * 
 * Provides programmatic access to converters for use as a library
 */

// Core conversion functions
export { convert, getSupportedFormats, getConverter, detectFormat } from "./converters/index.js";

// DBML (import + export)
export { fromDBML, toDBML } from "./converters/dbml.js";

// PostgreSQL (import + export)
export { fromPostgres, toPostgres } from "./converters/postgres.js";

// MySQL (import + export)
export { fromMySQL, toMySQL } from "./converters/mysql.js";

// Export-only formats (now with import!)
export { fromSqlite, toSqlite } from "./converters/sqlite.js";
export { fromMariaDB, toMariaDB } from "./converters/mariadb.js";
export { fromMSSQL, toMSSQL } from "./converters/mssql.js";
export { toMermaid } from "./converters/mermaid.js";

// Constants
export { DB, Cardinality, Constraint } from "./data/constants.js";
