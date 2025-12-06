/**
 * MSSQL (SQL Server) Converter - Export to Microsoft SQL Server SQL
 * 
 * MSSQL uses square brackets for identifiers, IDENTITY for auto-increment,
 * and sp_addextendedproperty for comments.
 */

import { nanoid } from "nanoid";
import { DB, Cardinality } from "../data/constants.js";
import { dbToTypes } from "../data/datatypes.js";
import {
    escapeQuotes,
    parseDefault,
    buildSQLFromAST
} from "../utils/sqlShared.js";
import pkg from "node-sql-parser";
const { Parser } = pkg;

const affinity = {
    [DB.MSSQL]: new Proxy(
        { INT: "INTEGER" },
        { get: (target, prop) => (prop in target ? target[prop] : "TEXT") },
    ),
    [DB.GENERIC]: new Proxy(
        {
            INTEGER: "INT",
            TINYINT: "SMALLINT",
            MEDIUMINT: "INTEGER",
            BIT: "BOOLEAN",
            DATETIME2: "DATETIME",
            MONEY: "NUMERIC",
            SMALLMONEY: "NUMERIC",
            NCHAR: "CHAR",
            NVARCHAR: "VARCHAR",
            NTEXT: "TEXT",
            IMAGE: "BLOB",
            XML: "BLOB",
            DATETIMEOFFSET: "TEXT",
            SQL_VARIANT: "TEXT",
            UNIQUEIDENTIFIER: "UUID",
            SMALLDATETIME: "DATETIME",
            CURSOR: "BLOB",
        },
        { get: (target, prop) => (prop in target ? target[prop] : "TEXT") },
    ),
};

export function fromMSSQL(sql) {
    const parser = new Parser();
    let ast;
    try {
        ast = parser.astify(sql, { database: "transactsql" });
    } catch (error) {
        throw new Error(`Failed to parse MSSQL: ${error.message}`);
    }

    const tables = [];
    const relationships = [];

    const parseSingleStatement = (e) => {
        if (e.type === "create") {
            if (e.keyword === "table") {
                const table = {};
                table.name = e.table[0].table;
                table.comment = "";
                table.color = "#175e7a";
                table.fields = [];
                table.indices = [];
                table.id = nanoid();
                e.create_definitions.forEach((d) => {
                    if (d.resource === "column") {
                        const field = {};
                        field.id = nanoid();
                        field.name = d.column.column;

                        let type = d.definition.dataType;
                        if (!dbToTypes[DB.GENERIC][type]) {
                            type = affinity[DB.GENERIC][type];
                        }
                        field.type = type;

                        if (d.definition.expr && d.definition.expr.type === "expr_list") {
                            field.values = d.definition.expr.value.map((v) => v.value);
                        }
                        field.comment = d.comment ? d.comment.value.value : "";
                        field.unique = false;
                        if (d.unique) field.unique = true;
                        field.increment = false;
                        if (d.auto_increment) field.increment = true;
                        field.notNull = false;
                        if (d.nullable) field.notNull = true;
                        field.primary = false;
                        if (d.primary_key) field.primary = true;
                        field.default = "";
                        if (d.default_val) {
                            let defaultValue = "";
                            if (d.default_val.value.type === "function") {
                                defaultValue = d.default_val.value.name.name[0].value;
                                if (d.default_val.value.args) {
                                    defaultValue +=
                                        "(" +
                                        d.default_val.value.args.value
                                            .map((v) => {
                                                if (
                                                    v.type === "single_quote_string" ||
                                                    v.type === "double_quote_string"
                                                )
                                                    return "'" + v.value + "'";
                                                return v.value;
                                            })
                                            .join(", ") +
                                        ")";
                                }
                            } else if (d.default_val.value.type === "null") {
                                defaultValue = "NULL";
                            } else {
                                defaultValue = d.default_val.value.value.toString();
                            }
                            field.default = defaultValue;
                        }
                        if (d.definition["length"]) {
                            if (d.definition.scale) {
                                field.size = d.definition["length"] + "," + d.definition.scale;
                            } else {
                                field.size = d.definition["length"];
                            }
                        }
                        field.check = "";
                        if (d.check) {
                            field.check = buildSQLFromAST(d.check.definition[0], DB.MSSQL);
                        }

                        table.fields.push(field);
                    } else if (d.resource === "constraint") {
                        if (d.constraint_type === "primary key") {
                            d.definition.forEach((c) => {
                                table.fields.forEach((f) => {
                                    if (f.name === c.column && !f.primary) {
                                        f.primary = true;
                                    }
                                });
                            });
                        } else if (d.constraint_type.toLowerCase() === "foreign key") {
                            const relationship = {};
                            const startTableId = table.id;
                            const startTableName = e.table[0].table;
                            const startFieldName = d.definition[0].column;
                            const endTableName = d.reference_definition.table[0].table;
                            const endFieldName = d.reference_definition.definition[0].column;

                            const endTable = tables.find((t) => t.name === endTableName);
                            if (!endTable) return;

                            const endField = endTable.fields.find(
                                (f) => f.name === endFieldName,
                            );
                            if (!endField) return;

                            const startField = table.fields.find(
                                (f) => f.name === startFieldName,
                            );
                            if (!startField) return;

                            relationship.name = `fk_${startTableName}_${startFieldName}_${endTableName}`;
                            relationship.startTableId = startTableId;
                            relationship.endTableId = endTable.id;
                            relationship.endFieldId = endField.id;
                            relationship.startFieldId = startField.id;
                            relationship.id = nanoid();

                            let updateConstraint = "No action";
                            let deleteConstraint = "No action";
                            d.reference_definition.on_action.forEach((c) => {
                                if (c.type === "on update") {
                                    updateConstraint = c.value.value;
                                    updateConstraint =
                                        updateConstraint[0].toUpperCase() +
                                        updateConstraint.substring(1);
                                } else if (c.type === "on delete") {
                                    deleteConstraint = c.value.value;
                                    deleteConstraint =
                                        deleteConstraint[0].toUpperCase() +
                                        deleteConstraint.substring(1);
                                }
                            });

                            relationship.updateConstraint = updateConstraint;
                            relationship.deleteConstraint = deleteConstraint;

                            if (startField.unique) {
                                relationship.cardinality = Cardinality.ONE_TO_ONE;
                            } else {
                                relationship.cardinality = Cardinality.MANY_TO_ONE;
                            }

                            relationships.push(relationship);
                        }
                    }
                });
                tables.push(table);
            } else if (e.keyword === "index") {
                const index = {
                    name: e.index,
                    unique: e.index_type === "unique",
                    fields: e.index_columns.map((f) => f.column),
                };

                const table = tables.find((t) => t.name === e.table.table);

                if (table) {
                    table.indices.push(index);
                    table.indices.forEach((i, j) => {
                        i.id = j;
                    });
                }
            }
        } else if (e.type === "alter") {
            e.expr.forEach((expr) => {
                if (
                    expr.action === "add" &&
                    expr.create_definitions.constraint_type.toLowerCase() ===
                    "foreign key"
                ) {
                    const relationship = {};
                    const startTableName = e.table[0].table;
                    const startFieldName = expr.create_definitions.definition[0].column;
                    const endTableName =
                        expr.create_definitions.reference_definition.table[0].table;
                    const endFieldName =
                        expr.create_definitions.reference_definition.definition[0].column;
                    let updateConstraint = "No action";
                    let deleteConstraint = "No action";
                    expr.create_definitions.reference_definition.on_action.forEach(
                        (c) => {
                            if (c.type === "on update") {
                                updateConstraint = c.value.value;
                                updateConstraint =
                                    updateConstraint[0].toUpperCase() +
                                    updateConstraint.substring(1);
                            } else if (c.type === "on delete") {
                                deleteConstraint = c.value.value;
                                deleteConstraint =
                                    deleteConstraint[0].toUpperCase() +
                                    deleteConstraint.substring(1);
                            }
                        },
                    );

                    const startTable = tables.find((t) => t.name === startTableName);
                    if (!startTable) return;

                    const endTable = tables.find((t) => t.name === endTableName);
                    if (!endTable) return;

                    const endField = endTable.fields.find((f) => f.name === endFieldName);
                    if (!endField) return;

                    const startField = startTable.fields.find(
                        (f) => f.name === startFieldName,
                    );
                    if (!startField) return;

                    relationship.name =
                        "fk_" + startTableName + "_" + startFieldName + "_" + endTableName;
                    relationship.startTableId = startTable.id;
                    relationship.startFieldId = startField.id;
                    relationship.endTableId = endTable.id;
                    relationship.endFieldId = endField.id;
                    relationship.updateConstraint = updateConstraint;
                    relationship.deleteConstraint = deleteConstraint;
                    relationship.id = nanoid();

                    if (startField.unique) {
                        relationship.cardinality = Cardinality.ONE_TO_ONE;
                    } else {
                        relationship.cardinality = Cardinality.MANY_TO_ONE;
                    }

                    relationships.push(relationship);
                }
            });
        }
    };

    if (Array.isArray(ast)) {
        ast.forEach((e) => parseSingleStatement(e));
    } else {
        parseSingleStatement(ast);
    }

    return {
        tables,
        relationships,
        enums: [],
        types: [],
        notes: [],
        subjectAreas: [],
        database: DB.MSSQL
    };
}

/**
 * Generate MSSQL extended property SQL for comments
 */
function generateAddExtendedPropertySQL(value, tableName, columnName = null) {
    if (!value || value.trim() === "") {
        return "";
    }
    const escapedValue = escapeQuotes(value.replace(/\n/g, " "));
    const escapedTableName = escapeQuotes(tableName);

    if (columnName) {
        const escapedColumnName = escapeQuotes(columnName);
        return `
EXEC sys.sp_addextendedproperty
    @name=N'MS_Description', @value=N'${escapedValue}',
    @level0type=N'SCHEMA',@level0name=N'dbo',
    @level1type=N'TABLE',@level1name=N'${escapedTableName}',
    @level2type=N'COLUMN',@level2name=N'${escapedColumnName}';
GO
`;
    } else {
        return `
EXEC sys.sp_addextendedproperty
    @name=N'MS_Description', @value=N'${escapedValue}',
    @level0type=N'SCHEMA',@level0name=N'dbo',
    @level1type=N'TABLE',@level1name=N'${escapedTableName}';
GO
`;
    }
}

/**
 * Convert DrawDB diagram to MSSQL (SQL Server) SQL
 * @param {Object} diagram - DrawDB diagram object
 * @returns {string} MSSQL SQL DDL
 */
export function toMSSQL(diagram) {
    const database = diagram.database || DB.MSSQL;
    const tables = diagram.tables || [];
    const relationships = diagram.relationships || diagram.references || [];

    const tableStatements = tables
        .map((table) => {
            const fieldDefinitions = table.fields
                .map((field) => {
                    const typeInfo = dbToTypes[DB.MSSQL]?.[field.type?.toUpperCase()] || {};
                    const isSized = typeInfo.isSized || typeInfo.hasPrecision;
                    const typeHasSize = /\(\d+/.test(field.type);

                    return `\t[${field.name}] ${field.type}${field.size && isSized && !typeHasSize ? `(${field.size})` : ""
                        }${field.notNull ? " NOT NULL" : ""}${field.increment ? " IDENTITY" : ""
                        }${field.unique ? " UNIQUE" : ""}${field.default !== "" && field.default !== undefined
                            ? ` DEFAULT ${parseDefault(field, database)}`
                            : ""
                        }${field.check && typeInfo.hasCheck
                            ? ` CHECK(${field.check})`
                            : ""
                        }`;
                })
                .join(",\n");

            const primaryKeyClause = table.fields.filter((f) => f.primary).length > 0
                ? `,\n\tPRIMARY KEY(${table.fields
                    .filter((f) => f.primary)
                    .map((f) => `[${f.name}]`)
                    .join(", ")})`
                : "";

            const createTableSql = `CREATE TABLE [${table.name}] (\n${fieldDefinitions}${primaryKeyClause}\n);\nGO\n`;

            const tableCommentSql = generateAddExtendedPropertySQL(table.comment, table.name);

            const columnCommentsSql = table.fields
                .map((field) => generateAddExtendedPropertySQL(field.comment, table.name, field.name))
                .join("");

            const indexStatements = (table.indices || [])
                .map(
                    (i) =>
                        `\nCREATE ${i.unique ? "UNIQUE " : ""}INDEX [${i.name}]\nON [${table.name}] (${i.fields
                            .map((f) => `[${f}]`)
                            .join(", ")});\nGO\n`,
                )
                .join("");

            return `${createTableSql}${tableCommentSql}${columnCommentsSql}${indexStatements}`;
        })
        .join("\n");

    const foreignKeyStatements = relationships
        .map((r) => {
            const startTable = tables.find((t) => t.id === r.startTableId);
            const endTable = tables.find((t) => t.id === r.endTableId);

            if (!startTable || !endTable) return "";

            const startField = startTable.fields.find((f) => f.id === r.startFieldId);
            const endField = endTable.fields.find((f) => f.id === r.endFieldId);

            if (!startField || !endField) return "";

            return `\nALTER TABLE [${startTable.name}]
ADD FOREIGN KEY([${startField.name}])
REFERENCES [${endTable.name}]([${endField.name}])
ON UPDATE ${r.updateConstraint.toUpperCase()} ON DELETE ${r.deleteConstraint.toUpperCase()};
GO`;
        })
        .filter(Boolean)
        .join("");

    return `${tableStatements}\n${foreignKeyStatements}`;
}


