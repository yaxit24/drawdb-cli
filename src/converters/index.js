/**
 * Converter registry - manages all format converters
 */

import { fromDBML, toDBML } from "./dbml.js";
import { fromPostgres, toPostgres } from "./postgres.js";
import { fromMySQL, toMySQL } from "./mysql.js";
import { fromSqlite, toSqlite } from "./sqlite.js";
import { fromMariaDB, toMariaDB } from "./mariadb.js";
import { fromMSSQL, toMSSQL } from "./mssql.js";
import { toMermaid } from "./mermaid.js";

/**
 * Available format converters
 */
export const converters = {
    dbml: {
        name: "DBML",
        extensions: [".dbml"],
        import: fromDBML,
        export: toDBML,
    },
    json: {
        name: "JSON",
        extensions: [".json"],
        import: (src) => JSON.parse(src),
        export: (diagram) => JSON.stringify(diagram, null, 2),
    },
    postgres: {
        name: "PostgreSQL",
        extensions: [".pgsql"],
        import: fromPostgres,
        export: toPostgres,
    },
    mysql: {
        name: "MySQL",
        extensions: [".sql", ".mysql"],
        import: fromMySQL,
        export: toMySQL,
    },
    sqlite: {
        name: "SQLite",
        extensions: [".sqlite"],
        import: fromSqlite,
        export: toSqlite,
    },
    mariadb: {
        name: "MariaDB",
        extensions: [".mariadb"],
        import: fromMariaDB,
        export: toMariaDB,
    },
    mssql: {
        name: "MSSQL",
        extensions: [".mssql"],
        import: fromMSSQL,
        export: toMSSQL,
    },
    mermaid: {
        name: "Mermaid ER Diagram",
        extensions: [".mmd", ".mermaid"],
        import: null,  // Export only
        export: toMermaid,
    },
};

/**
 * Get list of supported formats
 */
export function getSupportedFormats() {
    return Object.keys(converters);
}

/**
 * Get converter for a specific format
 */
export function getConverter(format) {
    const key = format.toLowerCase();
    return converters[key] || null;
}

/**
 * Detect format from file extension
 */
export function detectFormat(filename) {
    const ext = filename.toLowerCase().slice(filename.lastIndexOf("."));

    for (const [format, converter] of Object.entries(converters)) {
        if (converter.extensions.includes(ext)) {
            return format;
        }
    }

    return null;
}

/**
 * Convert between formats
 * @param {string} input - Input content
 * @param {string} fromFormat - Source format
 * @param {string} toFormat - Target format
 * @returns {string} Converted output
 */
export function convert(input, fromFormat, toFormat) {
    const sourceConverter = getConverter(fromFormat);
    const targetConverter = getConverter(toFormat);

    if (!sourceConverter) {
        throw new Error(`Unsupported source format: ${fromFormat}`);
    }

    if (!targetConverter) {
        throw new Error(`Unsupported target format: ${toFormat}`);
    }

    if (!sourceConverter.import) {
        throw new Error(`Format '${fromFormat}' does not support import`);
    }

    if (!targetConverter.export) {
        throw new Error(`Format '${toFormat}' does not support export`);
    }

    // Parse input to intermediate diagram format
    const diagram = sourceConverter.import(input);

    // Export to target format
    return targetConverter.export(diagram);
}
