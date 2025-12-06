/**
 * Mermaid ER Diagram Converter - Export to Mermaid ERD syntax
 * 
 * Generates Mermaid erDiagram that can be rendered in documentation,
 * GitHub, and many other markdown viewers.
 */

import { Cardinality, DB } from "../data/constants.js";
import { dbToTypes } from "../data/datatypes.js";

/**
 * Get Mermaid relationship notation
 */
function getMermaidRelationship(cardinality) {
    switch (cardinality) {
        case Cardinality.ONE_TO_ONE:
        case "one_to_one":
            return "||--||";
        case Cardinality.MANY_TO_ONE:
        case "many_to_one":
            return "}o--||";
        case Cardinality.ONE_TO_MANY:
        case "one_to_many":
            return "||--o{";
        case Cardinality.MANY_TO_MANY:
        case "many_to_many":
            return "}o--o{";
        default:
            return "--";
    }
}

/**
 * Convert DrawDB diagram to Mermaid ER diagram
 * @param {Object} diagram - DrawDB diagram object
 * @returns {string} Mermaid erDiagram syntax
 */
export function toMermaid(diagram) {
    const database = diagram.database || DB.GENERIC;
    const tables = diagram.tables || [];
    const relationships = diagram.relationships || diagram.references || [];

    // Generate entity definitions
    const mermaidEntities = tables
        .map((table) => {
            const fields = table.fields
                .map((field) => {
                    const typeInfo = dbToTypes[database]?.[field.type] || {};
                    const typeHasSize = /\(\d+/.test(field.type);
                    const fieldType =
                        field.type +
                        (!typeHasSize && (typeInfo.isSized || typeInfo.hasPrecision) && field.size
                            ? `(${field.size})`
                            : "");

                    // Add constraint indicators
                    let constraints = "";
                    if (field.primary) constraints += " PK";
                    if (field.unique && !field.primary) constraints += " UK";
                    if (field.notNull) constraints += " \"NOT NULL\"";

                    return `\t\t${fieldType} ${field.name}${constraints}`;
                })
                .join("\n");
            return `\t${table.name} {\n${fields}\n\t}`;
        })
        .join("\n\n");

    // Generate relationship definitions
    const mermaidRelationships = relationships.length
        ? relationships
            .map((r) => {
                const startTable = tables.find((t) => t.id === r.startTableId);
                const endTable = tables.find((t) => t.id === r.endTableId);

                if (!startTable || !endTable) return null;

                const startField = startTable.fields.find((f) => f.id === r.startFieldId);
                const endField = endTable.fields.find((f) => f.id === r.endFieldId);

                const label = startField && endField
                    ? `"${startField.name} -> ${endField.name}"`
                    : '"references"';

                return `\t${startTable.name} ${getMermaidRelationship(r.cardinality)} ${endTable.name} : ${label}`;
            })
            .filter(Boolean)
            .join("\n")
        : "";

    return `erDiagram\n${mermaidRelationships ? `${mermaidRelationships}\n\n` : ""}${mermaidEntities}`;
}

/**
 * Mermaid import not supported
 */
export function fromMermaid(src) {
    throw new Error("Mermaid import is not supported. Mermaid is export-only.");
}
