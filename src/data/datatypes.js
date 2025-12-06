/**
 * Simplified data type definitions for CLI usage
 * 
 * Only includes metadata needed for format conversion:
 * - isSized: whether type accepts size parameter (e.g., VARCHAR(255))
 * - hasPrecision: whether type accepts precision (e.g., DECIMAL(10,2))
 * - hasQuotes: whether default values need quotes
 */

import { DB } from "./constants.js";

const createTypeProxy = (types) => {
    return new Proxy(types, {
        get: (target, prop) => (prop in target ? target[prop] : { type: prop }),
    });
};

// Generic types (used as fallback)
const genericTypes = {
    INT: { type: "INT", isSized: false, hasPrecision: false },
    SMALLINT: { type: "SMALLINT", isSized: false, hasPrecision: false },
    BIGINT: { type: "BIGINT", isSized: false, hasPrecision: false },
    DECIMAL: { type: "DECIMAL", isSized: false, hasPrecision: true },
    NUMERIC: { type: "NUMERIC", isSized: false, hasPrecision: true },
    FLOAT: { type: "FLOAT", isSized: false, hasPrecision: true },
    DOUBLE: { type: "DOUBLE", isSized: false, hasPrecision: true },
    REAL: { type: "REAL", isSized: false, hasPrecision: false },
    CHAR: { type: "CHAR", isSized: true, hasPrecision: false, hasQuotes: true },
    VARCHAR: { type: "VARCHAR", isSized: true, hasPrecision: false, hasQuotes: true },
    TEXT: { type: "TEXT", isSized: false, hasPrecision: false, hasQuotes: true },
    BOOLEAN: { type: "BOOLEAN", isSized: false, hasPrecision: false },
    DATE: { type: "DATE", isSized: false, hasPrecision: false, hasQuotes: true },
    TIME: { type: "TIME", isSized: false, hasPrecision: false, hasQuotes: true },
    TIMESTAMP: { type: "TIMESTAMP", isSized: false, hasPrecision: false, hasQuotes: true },
    DATETIME: { type: "DATETIME", isSized: false, hasPrecision: false, hasQuotes: true },
    BLOB: { type: "BLOB", isSized: false, hasPrecision: false },
    JSON: { type: "JSON", isSized: false, hasPrecision: false },
    UUID: { type: "UUID", isSized: false, hasPrecision: false },
    ENUM: { type: "ENUM", isSized: false, hasPrecision: false, hasQuotes: true },
    SET: { type: "SET", isSized: false, hasPrecision: false },
};

// MySQL types
const mysqlTypes = {
    ...genericTypes,
    TINYINT: { type: "TINYINT", isSized: false, hasPrecision: false, signed: true },
    MEDIUMINT: { type: "MEDIUMINT", isSized: false, hasPrecision: false, signed: true },
    INTEGER: { type: "INTEGER", isSized: false, hasPrecision: false, signed: true },
    YEAR: { type: "YEAR", isSized: false, hasPrecision: false },
    TINYTEXT: { type: "TINYTEXT", isSized: true, hasPrecision: false, hasQuotes: true },
    MEDIUMTEXT: { type: "MEDIUMTEXT", isSized: true, hasPrecision: false, hasQuotes: true },
    LONGTEXT: { type: "LONGTEXT", isSized: true, hasPrecision: false, hasQuotes: true },
    TINYBLOB: { type: "TINYBLOB", isSized: false, hasPrecision: false },
    MEDIUMBLOB: { type: "MEDIUMBLOB", isSized: false, hasPrecision: false },
    LONGBLOB: { type: "LONGBLOB", isSized: false, hasPrecision: false },
    BINARY: { type: "BINARY", isSized: true, hasPrecision: false, hasQuotes: true },
    VARBINARY: { type: "VARBINARY", isSized: true, hasPrecision: false, hasQuotes: true },
    BIT: { type: "BIT", isSized: false, hasPrecision: true },
};

// PostgreSQL types
const postgresTypes = {
    ...genericTypes,
    INTEGER: { type: "INTEGER", isSized: false, hasPrecision: false },
    SERIAL: { type: "SERIAL", isSized: false, hasPrecision: false },
    BIGSERIAL: { type: "BIGSERIAL", isSized: false, hasPrecision: false },
    SMALLSERIAL: { type: "SMALLSERIAL", isSized: false, hasPrecision: false },
    MONEY: { type: "MONEY", isSized: false, hasPrecision: false },
    TIMESTAMPTZ: { type: "TIMESTAMPTZ", isSized: false, hasPrecision: false, hasQuotes: true },
    "TIMESTAMP WITH TIME ZONE": { type: "TIMESTAMP WITH TIME ZONE", isSized: false, hasPrecision: false, hasQuotes: true },
    TIMETZ: { type: "TIMETZ", isSized: false, hasPrecision: false, hasQuotes: true },
    INTERVAL: { type: "INTERVAL", isSized: false, hasPrecision: false, hasQuotes: true },
    BYTEA: { type: "BYTEA", isSized: false, hasPrecision: false },
    JSONB: { type: "JSONB", isSized: false, hasPrecision: false },
    CIDR: { type: "CIDR", isSized: false, hasPrecision: false },
    INET: { type: "INET", isSized: false, hasPrecision: false },
    MACADDR: { type: "MACADDR", isSized: false, hasPrecision: false },
    POINT: { type: "POINT", isSized: false, hasPrecision: false },
    LINE: { type: "LINE", isSized: false, hasPrecision: false },
    LSEG: { type: "LSEG", isSized: false, hasPrecision: false },
    BOX: { type: "BOX", isSized: false, hasPrecision: false },
    PATH: { type: "PATH", isSized: false, hasPrecision: false },
    POLYGON: { type: "POLYGON", isSized: false, hasPrecision: false },
    CIRCLE: { type: "CIRCLE", isSized: false, hasPrecision: false },
    VECTOR: { type: "VECTOR", isSized: true, hasPrecision: false },
};

// SQLite types
const sqliteTypes = {
    INTEGER: { type: "INTEGER", isSized: false, hasPrecision: false },
    REAL: { type: "REAL", isSized: false, hasPrecision: false },
    TEXT: { type: "TEXT", isSized: false, hasPrecision: false, hasQuotes: true },
    BLOB: { type: "BLOB", isSized: false, hasPrecision: false },
    NUMERIC: { type: "NUMERIC", isSized: false, hasPrecision: false },
    BOOLEAN: { type: "BOOLEAN", isSized: false, hasPrecision: false },
    DATE: { type: "DATE", isSized: false, hasPrecision: false, hasQuotes: true },
    TIME: { type: "TIME", isSized: false, hasPrecision: false, hasQuotes: true },
    DATETIME: { type: "DATETIME", isSized: false, hasPrecision: false, hasQuotes: true },
    VARCHAR: { type: "VARCHAR", isSized: true, hasPrecision: false, hasQuotes: true },
};

// MSSQL types
const mssqlTypes = {
    ...genericTypes,
    TINYINT: { type: "TINYINT", isSized: false, hasPrecision: false },
    MONEY: { type: "MONEY", isSized: false, hasPrecision: false },
    SMALLMONEY: { type: "SMALLMONEY", isSized: false, hasPrecision: false },
    BIT: { type: "BIT", isSized: false, hasPrecision: false },
    NCHAR: { type: "NCHAR", isSized: true, hasPrecision: false, hasQuotes: true },
    NVARCHAR: { type: "NVARCHAR", isSized: true, hasPrecision: false, hasQuotes: true },
    NTEXT: { type: "NTEXT", isSized: false, hasPrecision: false, hasQuotes: true },
    BINARY: { type: "BINARY", isSized: true, hasPrecision: false },
    VARBINARY: { type: "VARBINARY", isSized: true, hasPrecision: false },
    IMAGE: { type: "IMAGE", isSized: false, hasPrecision: false },
    DATETIME2: { type: "DATETIME2", isSized: false, hasPrecision: true, hasQuotes: true },
    DATETIMEOFFSET: { type: "DATETIMEOFFSET", isSized: false, hasPrecision: true, hasQuotes: true },
    SMALLDATETIME: { type: "SMALLDATETIME", isSized: false, hasPrecision: false, hasQuotes: true },
    UNIQUEIDENTIFIER: { type: "UNIQUEIDENTIFIER", isSized: false, hasPrecision: false },
    XML: { type: "XML", isSized: false, hasPrecision: false },
    GEOGRAPHY: { type: "GEOGRAPHY", isSized: false, hasPrecision: false },
    GEOMETRY: { type: "GEOMETRY", isSized: false, hasPrecision: false },
};

// MariaDB types (mostly same as MySQL)
const mariadbTypes = { ...mysqlTypes };

// OracleSQL types
const oracleTypes = {
    NUMBER: { type: "NUMBER", isSized: false, hasPrecision: true },
    VARCHAR2: { type: "VARCHAR2", isSized: true, hasPrecision: false, hasQuotes: true },
    NVARCHAR2: { type: "NVARCHAR2", isSized: true, hasPrecision: false, hasQuotes: true },
    CHAR: { type: "CHAR", isSized: true, hasPrecision: false, hasQuotes: true },
    NCHAR: { type: "NCHAR", isSized: true, hasPrecision: false, hasQuotes: true },
    CLOB: { type: "CLOB", isSized: false, hasPrecision: false, hasQuotes: true },
    NCLOB: { type: "NCLOB", isSized: false, hasPrecision: false, hasQuotes: true },
    BLOB: { type: "BLOB", isSized: false, hasPrecision: false },
    DATE: { type: "DATE", isSized: false, hasPrecision: false, hasQuotes: true },
    TIMESTAMP: { type: "TIMESTAMP", isSized: false, hasPrecision: true, hasQuotes: true },
    RAW: { type: "RAW", isSized: true, hasPrecision: false },
    LONG: { type: "LONG", isSized: false, hasPrecision: false },
    "LONG RAW": { type: "LONG RAW", isSized: false, hasPrecision: false },
    FLOAT: { type: "FLOAT", isSized: false, hasPrecision: true },
    BINARY_FLOAT: { type: "BINARY_FLOAT", isSized: false, hasPrecision: false },
    BINARY_DOUBLE: { type: "BINARY_DOUBLE", isSized: false, hasPrecision: false },
    ROWID: { type: "ROWID", isSized: false, hasPrecision: false },
    UROWID: { type: "UROWID", isSized: true, hasPrecision: false },
    XMLTYPE: { type: "XMLTYPE", isSized: false, hasPrecision: false },
};

export const dbToTypes = {
    [DB.MYSQL]: createTypeProxy(mysqlTypes),
    [DB.POSTGRES]: createTypeProxy(postgresTypes),
    [DB.SQLITE]: createTypeProxy(sqliteTypes),
    [DB.MSSQL]: createTypeProxy(mssqlTypes),
    [DB.MARIADB]: createTypeProxy(mariadbTypes),
    [DB.ORACLESQL]: createTypeProxy(oracleTypes),
    [DB.GENERIC]: createTypeProxy(genericTypes),
};
