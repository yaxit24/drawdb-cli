/**
 * DBML Converter - Import and export DBML format
 * 
 * Adapted from DrawDB's src/utils/exportAs/dbml.js and src/utils/importFrom/dbml.js
 */

import { Parser } from "@dbml/core";
import { nanoid } from "nanoid";
import { Cardinality, Constraint, defaultBlue, DB } from "../data/constants.js";
import { dbToTypes } from "../data/datatypes.js";
import { escapeQuotes, isFunction, isKeyword } from "../utils/utils.js";
import { arrangeTables } from "../utils/arrangeTables.js";

const parser = new Parser();

// ============================================================================
// DBML IMPORT (DBML -> JSON)
// ============================================================================

/**
 * Parse DBML source string and convert to DrawDB diagram JSON
 * @param {string} src - DBML source code
 * @returns {Object} DrawDB diagram object
 */
export function fromDBML(src) {
    const ast = parser.parse(src, "dbmlv2");

    const tables = [];
    const enums = [];
    const relationships = [];

    for (const schema of ast.schemas) {
        for (const table of schema.tables) {
            let parsedTable = {};
            parsedTable.id = nanoid();
            parsedTable.name = table.name;
            parsedTable.comment = table.note ?? "";
            parsedTable.color = table.headerColor ?? defaultBlue;
            parsedTable.fields = [];
            parsedTable.indices = [];

            for (const column of table.fields) {
                const field = {};

                field.id = nanoid();
                field.name = column.name;
                field.type = column.type.type_name.toUpperCase();
                field.default = column.dbdefault?.value ?? "";
                field.check = "";
                field.primary = !!column.pk;
                field.unique = !!column.pk;
                field.notNull = !!column.not_null;
                field.increment = !!column.increment;
                field.comment = column.note ?? "";

                // Handle sized types
                if (column.type.args) {
                    field.size = column.type.args;
                }

                parsedTable.fields.push(field);
            }

            for (const idx of table.indexes) {
                const parsedIndex = {};

                parsedIndex.id = idx.id - 1;
                parsedIndex.fields = idx.columns.map((x) => x.value);
                parsedIndex.name =
                    idx.name ?? `${parsedTable.name}_index_${parsedIndex.id}`;
                parsedIndex.unique = !!idx.unique;

                parsedTable.indices.push(parsedIndex);
            }

            tables.push(parsedTable);
        }

        for (const ref of schema.refs) {
            const startTableName = ref.endpoints[0].tableName;
            const endTableName = ref.endpoints[1].tableName;
            const startFieldName = ref.endpoints[0].fieldNames[0];
            const endFieldName = ref.endpoints[1].fieldNames[0];

            const startTable = tables.find((t) => t.name === startTableName);
            if (!startTable) continue;

            const endTable = tables.find((t) => t.name === endTableName);
            if (!endTable) continue;

            const endField = endTable.fields.find((f) => f.name === endFieldName);
            if (!endField) continue;

            const startField = startTable.fields.find(
                (f) => f.name === startFieldName,
            );
            if (!startField) continue;

            const relationship = {};

            relationship.name =
                "fk_" + startTableName + "_" + startFieldName + "_" + endTableName;
            relationship.startTableId = startTable.id;
            relationship.endTableId = endTable.id;
            relationship.endFieldId = endField.id;
            relationship.startFieldId = startField.id;
            relationship.id = nanoid();

            relationship.updateConstraint = ref.onUpdate
                ? ref.onUpdate[0].toUpperCase() + ref.onUpdate.substring(1)
                : Constraint.NONE;
            relationship.deleteConstraint = ref.onDelete
                ? ref.onDelete[0].toUpperCase() + ref.onDelete.substring(1)
                : Constraint.NONE;

            const startRelation = ref.endpoints[0].relation;
            const endRelation = ref.endpoints[1].relation;

            if (startRelation === "*" && endRelation === "1") {
                relationship.cardinality = Cardinality.MANY_TO_ONE;
            }

            if (startRelation === "1" && endRelation === "*") {
                relationship.cardinality = Cardinality.ONE_TO_MANY;
            }

            if (startRelation === "1" && endRelation === "1") {
                relationship.cardinality = Cardinality.ONE_TO_ONE;
            }

            relationships.push(relationship);
        }

        for (const schemaEnum of schema.enums) {
            const parsedEnum = {};

            parsedEnum.name = schemaEnum.name;
            parsedEnum.values = schemaEnum.values.map((x) => x.name);

            enums.push(parsedEnum);
        }
    }

    const diagram = {
        tables,
        enums,
        relationships,
        database: DB.GENERIC,  // Default to generic
        types: [],
        notes: [],
        subjectAreas: [],
    };

    arrangeTables(diagram);

    return diagram;
}

// ============================================================================
// DBML EXPORT (JSON -> DBML)
// ============================================================================

const IDENT_SAFE_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

function escapeIdentifier(s) {
    return String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function quoteIdentifier(name) {
    if (name == null) return name;
    const s = String(name);
    return IDENT_SAFE_RE.test(s) ? s : `"${escapeIdentifier(s)}"`;
}

function parseDefaultDbml(field, database) {
    if (isFunction(field.default)) {
        return `\`${field.default}\``;
    }

    const typeInfo = dbToTypes[database]?.[field.type];
    if (isKeyword(field.default) || !typeInfo?.hasQuotes) {
        return field.default;
    }

    return `'${escapeQuotes(field.default)}'`;
}

function columnDefault(field, database) {
    if (!field.default) {
        return "";
    }

    if (typeof field.default === "string" && !field.default.trim()) {
        return "";
    }

    return `default: ${parseDefaultDbml(field, database)}`;
}

function processComment(comment) {
    if (comment.includes("\n")) {
        return `'''${comment}'''`;
    }
    return `'${escapeQuotes(comment)}'`;
}

function columnComment(field) {
    if (!field.comment || field.comment.trim() === "") {
        return "";
    }
    return `note: ${processComment(field.comment)}`;
}

function columnSettings(field, database) {
    let constraints = [];

    field.primary && constraints.push("pk");
    field.increment && constraints.push("increment");
    field.notNull && constraints.push("not null");
    field.unique && !field.primary && constraints.push("unique");
    constraints.push(columnDefault(field, database));
    constraints.push(columnComment(field));

    constraints = constraints.filter((x) => Boolean(x));

    if (!constraints.length) {
        return "";
    }

    return ` [ ${constraints.join(", ")} ]`;
}

function cardinality(rel) {
    switch (rel.cardinality) {
        case Cardinality.ONE_TO_ONE:
            return "-";
        case Cardinality.ONE_TO_MANY:
            return "<";
        case Cardinality.MANY_TO_ONE:
            return ">";
        default:
            return "-";
    }
}

function fieldSize(field, database) {
    const typeMetadata = dbToTypes[database]?.[field.type];

    if ((typeMetadata?.isSized || typeMetadata?.hasPrecision) && field.size) {
        return `(${field.size})`;
    }

    return "";
}

function processType(type) {
    // Handle special case
    if (type.toUpperCase() === "TIMESTAMP WITH TIME ZONE") {
        return "timestamptz";
    }
    return type.toLowerCase();
}

/**
 * Convert DrawDB diagram JSON to DBML string
 * @param {Object} diagram - DrawDB diagram object
 * @returns {string} DBML source code
 */
export function toDBML(diagram) {
    const database = diagram.database || DB.GENERIC;
    const tables = diagram.tables || [];
    const relationships = diagram.relationships || [];
    const enums = diagram.enums || [];

    const generateRelString = (rel) => {
        const startTable = tables.find((t) => t.id === rel.startTableId);
        const endTable = tables.find((t) => t.id === rel.endTableId);

        if (!startTable || !endTable) return "";

        const startField = startTable.fields.find((f) => f.id === rel.startFieldId);
        const endField = endTable.fields.find((f) => f.id === rel.endFieldId);

        if (!startField || !endField) return "";

        return `Ref ${quoteIdentifier(rel.name)} {\n\t${quoteIdentifier(startTable.name)}.${quoteIdentifier(startField.name)} ${cardinality(rel)} ${quoteIdentifier(endTable.name)}.${quoteIdentifier(endField.name)} [ delete: ${rel.deleteConstraint.toLowerCase()}, update: ${rel.updateConstraint.toLowerCase()} ]\n}`;
    };

    // Generate inline enum definitions from ENUM/SET fields
    let enumDefinitions = "";
    for (const table of tables) {
        for (const field of table.fields) {
            if (
                (field.type === "ENUM" || field.type === "SET") &&
                Array.isArray(field.values)
            ) {
                enumDefinitions += `enum ${quoteIdentifier(`${field.name}_${field.values.join("_")}_t`)} {\n\t${field.values.map((v) => quoteIdentifier(v)).join("\n\t")}\n}\n\n`;
            }
        }
    }

    // Generate schema-level enums
    const schemaEnums = enums
        .map(
            (en) =>
                `enum ${quoteIdentifier(en.name)} {\n${en.values.map((v) => `\t${quoteIdentifier(v)}`).join("\n")}\n}\n\n`,
        )
        .join("\n\n");

    // Generate tables
    const tableDefinitions = tables
        .map(
            (table) =>
                `Table ${quoteIdentifier(table.name)} [headercolor: ${table.color}] {\n${table.fields
                    .map(
                        (field) =>
                            `\t${quoteIdentifier(field.name)} ${field.type === "ENUM" || field.type === "SET"
                                ? quoteIdentifier(`${field.name}_${field.values?.join("_") || ""}_t`)
                                : processType(field.type)
                            }${fieldSize(field, database)}${columnSettings(field, database)}`,
                    )
                    .join("\n")}${table.indices.length > 0
                    ? "\n\n\tindexes {\n" +
                    table.indices
                        .map(
                            (index) =>
                                `\t\t(${index.fields
                                    .map((f) => quoteIdentifier(f))
                                    .join(", ")}) [ name: '${index.name}'${index.unique ? ", unique" : ""} ]`,
                        )
                        .join("\n") +
                    "\n\t}"
                    : ""
                }${table.comment && table.comment.trim() !== ""
                    ? `\n\n\tNote: ${processComment(table.comment)}`
                    : ""
                }\n}`,
        )
        .join("\n\n");

    // Generate relationships
    const relationshipDefinitions = relationships
        .map((rel) => generateRelString(rel))
        .filter(Boolean)
        .join("\n\n");

    return `${schemaEnums}${enumDefinitions}${tableDefinitions}${relationshipDefinitions ? `\n\n${relationshipDefinitions}` : ""}`;
}
