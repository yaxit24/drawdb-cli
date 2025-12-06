/**
 * Shared utilities for SQL export
 */

import { DB } from "../data/constants.js";
import { dbToTypes } from "../data/datatypes.js";

const keywords = [
    "NULL",
    "TRUE",
    "FALSE",
    "CURRENT_DATE",
    "CURRENT_TIME",
    "CURRENT_TIMESTAMP",
    "LOCALTIME",
    "LOCALTIMESTAMP",
];

export function isKeyword(str) {
    if (typeof str !== "string") return false;
    return keywords.includes(str.toUpperCase());
}

export function isFunction(str) {
    return /\w+\([^)]*\)$/.test(str);
}

export function escapeQuotes(str) {
    return str.replace(/[']/g, "'$&");
}

export function parseDefault(field, database = DB.GENERIC) {
    if (
        isFunction(field.default) ||
        isKeyword(field.default) ||
        !dbToTypes[database]?.[field.type]?.hasQuotes
    ) {
        return field.default;
    }

    return `'${escapeQuotes(field.default)}'`;
}

export function exportFieldComment(comment, db) {
    if (!comment) return "";
    if (db === DB.MYSQL || db === DB.MARIADB) {
        return ` COMMENT '${comment.replace(/'/g, "\\'")}'`;
    }
    return "";
}

/**
 * Quote column name according to database dialect
 */
export function quoteColumn(str, db) {
    switch (db) {
        case DB.MYSQL:
        case DB.MARIADB:
            return `\`${str}\``;
        case DB.MSSQL:
            return `[${str}]`;
        default:
            return `"${str}"`;
    }
}

/**
 * Build SQL expression from AST node
 */
export function buildSQLFromAST(ast, db = DB.MYSQL) {
    if (ast.type === "binary_expr") {
        const leftSQL = buildSQLFromAST(ast.left, db);
        const rightSQL = buildSQLFromAST(ast.right, db);
        return `${leftSQL} ${ast.operator} ${rightSQL}`;
    }

    if (ast.type === "function") {
        let expr = ast.name;
        if (ast.args) {
            expr +=
                "(" +
                ast.args.value
                    .map((v) => {
                        if (v.type === "column_ref") return quoteColumn(v.column, db);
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
        return expr;
    } else if (ast.type === "column_ref") {
        return quoteColumn(ast.column, db);
    } else if (ast.type === "expr_list") {
        return ast.value.map((v) => v.value).join(" AND ");
    } else {
        return typeof ast.value === "string" ? "'" + ast.value + "'" : ast.value;
    }
}
