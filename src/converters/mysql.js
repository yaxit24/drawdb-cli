/**
 * MySQL Converter - Import and export MySQL SQL
 * 
 * Adapted from DrawDB's src/utils/exportSQL/mysql.js and src/utils/importSQL/mysql.js
 */

import pkg from "node-sql-parser";
const { Parser } = pkg;
import { nanoid } from "nanoid";
import { Cardinality, Constraint, DB, defaultBlue } from "../data/constants.js";
import { dbToTypes } from "../data/datatypes.js";
import {
    escapeQuotes,
    parseDefault,
    buildSQLFromAST
} from "../utils/sqlShared.js";
import { arrangeTables } from "../utils/arrangeTables.js";

const parser = new Parser();

// Type affinity mappings for import
const affinity = {
    [DB.MYSQL]: new Proxy(
        { INT: "INTEGER" },
        { get: (target, prop) => (prop in target ? target[prop] : "TEXT") },
    ),
    [DB.GENERIC]: new Proxy(
        {
            INTEGER: "INT",
            TINYINT: "SMALLINT",
            MEDIUMINT: "INTEGER",
            BIT: "BOOLEAN",
            YEAR: "INTEGER",
        },
        { get: (target, prop) => (prop in target ? target[prop] : "TEXT") },
    ),
};

// ============================================================================
// MySQL EXPORT (JSON -> SQL)
// ============================================================================

/**
 * Parse field type with size and ENUM/SET values
 */
function parseType(field, database) {
    let res = field.type;

    // Handle ENUM/SET with values
    if (field.type === "SET" || field.type === "ENUM") {
        if (field.values && field.values.length > 0) {
            res += `(${field.values.map((value) => "'" + value + "'").join(", ")})`;
        }
    } else {
        // Check if type already has size embedded
        const typeHasSize = /\(\d+/.test(field.type);
        const typeInfo = dbToTypes[database]?.[field.type] || dbToTypes[DB.GENERIC]?.[field.type];

        if (!typeHasSize && (typeInfo?.isSized || typeInfo?.hasPrecision)) {
            if (field.size && field.size !== "") {
                res += `(${field.size})`;
            }
        }
    }

    return res;
}

/**
 * Convert DrawDB diagram to MySQL SQL
 * @param {Object} diagram - DrawDB diagram object
 * @returns {string} MySQL SQL DDL
 */
export function toMySQL(diagram) {
    const database = diagram.database || DB.MYSQL;
    const tables = diagram.tables || [];
    const relationships = diagram.relationships || diagram.references || [];

    // Generate TABLE statements
    const tableStatements = tables
        .map((table) => {
            const fieldDefinitions = table.fields
                .map((field) => {
                    const typeInfo = dbToTypes[database]?.[field.type] || {};
                    return `\t\`${field.name}\` ${parseType(field, database)}${typeInfo.signed && field.unsigned ? " UNSIGNED" : ""
                        }${field.notNull ? " NOT NULL" : ""}${field.increment ? " AUTO_INCREMENT" : ""
                        }${field.unique ? " UNIQUE" : ""}${field.default !== "" && field.default !== undefined
                            ? ` DEFAULT ${parseDefault(field, database)}`
                            : ""
                        }${field.check && typeInfo.hasCheck
                            ? ` CHECK(${field.check})`
                            : ""
                        }${field.comment ? ` COMMENT '${escapeQuotes(field.comment)}'` : ""}`;
                })
                .join(",\n");

            const primaryKeyClause = table.fields.filter((f) => f.primary).length > 0
                ? `,\n\tPRIMARY KEY(${table.fields
                    .filter((f) => f.primary)
                    .map((f) => `\`${f.name}\``)
                    .join(", ")})`
                : "";

            const indexStatements = (table.indices || [])
                .map(
                    (i) =>
                        `\nCREATE ${i.unique ? "UNIQUE " : ""}INDEX \`${i.name}\`\nON \`${table.name}\` (${i.fields
                            .map((f) => `\`${f}\``)
                            .join(", ")});`,
                )
                .join("");

            const tableComment = table.comment ? ` COMMENT='${escapeQuotes(table.comment)}'` : "";

            return `CREATE TABLE IF NOT EXISTS \`${table.name}\` (\n${fieldDefinitions}${primaryKeyClause}\n)${tableComment};${indexStatements}`;
        })
        .join("\n\n");

    // Generate FOREIGN KEY statements
    const foreignKeyStatements = relationships
        .map((r) => {
            const startTable = tables.find((t) => t.id === r.startTableId);
            const endTable = tables.find((t) => t.id === r.endTableId);

            if (!startTable || !endTable) return "";

            const startField = startTable.fields.find((f) => f.id === r.startFieldId);
            const endField = endTable.fields.find((f) => f.id === r.endFieldId);

            if (!startField || !endField) return "";

            return `ALTER TABLE \`${startTable.name}\`\nADD FOREIGN KEY(\`${startField.name}\`) REFERENCES \`${endTable.name}\`(\`${endField.name}\`)\nON UPDATE ${r.updateConstraint.toUpperCase()} ON DELETE ${r.deleteConstraint.toUpperCase()};`;
        })
        .filter(Boolean)
        .join("\n\n");

    return [tableStatements, foreignKeyStatements].filter(Boolean).join("\n\n");
}

// ============================================================================
// MySQL IMPORT (SQL -> JSON)
// ============================================================================

/**
 * Parse MySQL SQL and convert to DrawDB diagram JSON
 * @param {string} src - MySQL SQL source code
 * @param {string} diagramDb - Target database for the diagram (default: GENERIC)
 * @returns {Object} DrawDB diagram object
 */
export function fromMySQL(src, diagramDb = DB.GENERIC) {
    // Parse SQL
    let ast;
    try {
        ast = parser.astify(src, { database: "MySQL" });
    } catch (error) {
        throw new Error(`Failed to parse MySQL: ${error.message}`);
    }

    const tables = [];
    const relationships = [];

    const parseSingleStatement = (e) => {
        if (e.type === "create") {
            if (e.keyword === "table") {
                const table = {};
                table.name = e.table[0].table;
                table.comment = "";
                table.color = defaultBlue;
                table.fields = [];
                table.indices = [];
                table.id = nanoid();

                e.create_definitions?.forEach((d) => {
                    if (d.resource === "column") {
                        const field = {};
                        field.id = nanoid();
                        field.name = d.column?.column || d.column?.column?.expr?.value;

                        // Determine type
                        let type = d.definition?.dataType;
                        if (type && !dbToTypes[diagramDb][type]) {
                            type = affinity[diagramDb]?.[type] || type;
                        }
                        field.type = type || "TEXT";

                        // Handle ENUM/SET values
                        if (d.definition?.expr?.type === "expr_list") {
                            field.values = d.definition.expr.value.map((v) => v.value);
                        }

                        field.comment = d.comment?.value?.value || "";
                        field.unique = !!d.unique;
                        field.increment = !!d.auto_increment;
                        field.notNull = !!d.nullable;
                        field.primary = !!d.primary_key;
                        field.default = "";

                        // Parse default value
                        if (d.default_val) {
                            let defaultValue = "";
                            if (d.default_val.value?.type === "function") {
                                defaultValue = d.default_val.value.name?.name?.[0]?.value ||
                                    d.default_val.value.name || "";
                                if (d.default_val.value.args) {
                                    defaultValue +=
                                        "(" +
                                        d.default_val.value.args.value
                                            .map((v) => {
                                                if (v.type === "single_quote_string" || v.type === "double_quote_string")
                                                    return "'" + v.value + "'";
                                                return v.value;
                                            })
                                            .join(", ") +
                                        ")";
                                }
                            } else if (d.default_val.value?.type === "null") {
                                defaultValue = "NULL";
                            } else {
                                defaultValue = d.default_val.value?.value?.toString() || "";
                            }
                            field.default = defaultValue;
                        }

                        // Handle size/precision
                        if (d.definition?.["length"]) {
                            if (d.definition.scale) {
                                field.size = d.definition["length"] + "," + d.definition.scale;
                            } else {
                                field.size = d.definition["length"].toString();
                            }
                        }

                        field.check = "";
                        if (d.check) {
                            field.check = buildSQLFromAST(d.check.definition[0], DB.MYSQL);
                        }

                        table.fields.push(field);
                    } else if (d.resource === "constraint") {
                        if (d.constraint_type === "primary key") {
                            d.definition?.forEach((c) => {
                                table.fields.forEach((f) => {
                                    if (f.name === (c.column || c.column?.expr?.value) && !f.primary) {
                                        f.primary = true;
                                    }
                                });
                            });
                        } else if (d.constraint_type?.toLowerCase() === "foreign key") {
                            parseInlineForeignKey(d, table, tables, relationships);
                        }
                    }
                });

                // Parse table options (comment)
                e.table_options?.forEach((opt) => {
                    if (opt.keyword === "comment") {
                        table.comment = opt.value?.replace(/^["']|["']$/g, "") || "";
                    }
                });

                tables.push(table);
            } else if (e.keyword === "index") {
                const index = {
                    name: e.index,
                    unique: e.index_type === "unique",
                    fields: e.index_columns?.map((f) => f.column || f.column?.expr?.value) || [],
                };

                const table = tables.find((t) => t.name === e.table?.table);
                if (table) {
                    table.indices.push(index);
                    table.indices.forEach((i, j) => {
                        i.id = j;
                    });
                }
            }
        } else if (e.type === "alter") {
            parseAlterStatement(e, tables, relationships);
        }
    };

    // Parse statements
    if (Array.isArray(ast)) {
        ast.forEach((e) => parseSingleStatement(e));
    } else {
        parseSingleStatement(ast);
    }

    const diagram = {
        tables,
        relationships,
        enums: [],
        types: [],
        database: DB.GENERIC,
        notes: [],
        subjectAreas: [],
    };

    arrangeTables(diagram);

    return diagram;
}

// Helper functions

function parseInlineForeignKey(d, table, tables, relationships) {
    const startFieldName = d.definition?.[0]?.column || d.definition?.[0]?.column?.expr?.value;
    const endTableName = d.reference_definition?.table?.[0]?.table;
    const endFieldName = d.reference_definition?.definition?.[0]?.column ||
        d.reference_definition?.definition?.[0]?.column?.expr?.value;

    const endTable = tables.find((t) => t.name === endTableName);
    if (!endTable) return;

    const endField = endTable.fields.find((f) => f.name === endFieldName);
    if (!endField) return;

    const startField = table.fields.find((f) => f.name === startFieldName);
    if (!startField) return;

    const relationship = {
        id: nanoid(),
        name: `fk_${table.name}_${startFieldName}_${endTableName}`,
        startTableId: table.id,
        endTableId: endTable.id,
        startFieldId: startField.id,
        endFieldId: endField.id,
        updateConstraint: Constraint.NONE,
        deleteConstraint: Constraint.NONE,
        cardinality: startField.unique ? Cardinality.ONE_TO_ONE : Cardinality.MANY_TO_ONE,
    };

    d.reference_definition?.on_action?.forEach((c) => {
        if (c.type === "on update") {
            relationship.updateConstraint = capitalize(c.value.value);
        } else if (c.type === "on delete") {
            relationship.deleteConstraint = capitalize(c.value.value);
        }
    });

    relationships.push(relationship);
}

function parseAlterStatement(e, tables, relationships) {
    if (!Array.isArray(e.expr)) return;

    e.expr.forEach((expr) => {
        if (
            expr.action === "add" &&
            expr.create_definitions?.constraint_type?.toLowerCase() === "foreign key"
        ) {
            const startTableName = e.table?.[0]?.table;
            const startFieldName = expr.create_definitions?.definition?.[0]?.column ||
                expr.create_definitions?.definition?.[0]?.column?.expr?.value;
            const endTableName = expr.create_definitions?.reference_definition?.table?.[0]?.table;
            const endFieldName = expr.create_definitions?.reference_definition?.definition?.[0]?.column ||
                expr.create_definitions?.reference_definition?.definition?.[0]?.column?.expr?.value;

            const startTable = tables.find((t) => t.name === startTableName);
            if (!startTable) return;

            const endTable = tables.find((t) => t.name === endTableName);
            if (!endTable) return;

            const startField = startTable.fields.find((f) => f.name === startFieldName);
            if (!startField) return;

            const endField = endTable.fields.find((f) => f.name === endFieldName);
            if (!endField) return;

            const relationship = {
                id: nanoid(),
                name: `fk_${startTableName}_${startFieldName}_${endTableName}`,
                startTableId: startTable.id,
                endTableId: endTable.id,
                startFieldId: startField.id,
                endFieldId: endField.id,
                updateConstraint: Constraint.NONE,
                deleteConstraint: Constraint.NONE,
                cardinality: startField.unique ? Cardinality.ONE_TO_ONE : Cardinality.MANY_TO_ONE,
            };

            expr.create_definitions?.reference_definition?.on_action?.forEach((c) => {
                if (c.type === "on update") {
                    relationship.updateConstraint = capitalize(c.value.value);
                } else if (c.type === "on delete") {
                    relationship.deleteConstraint = capitalize(c.value.value);
                }
            });

            relationships.push(relationship);
        }
    });
}

function capitalize(str) {
    if (!str) return str;
    return str[0].toUpperCase() + str.substring(1);
}
