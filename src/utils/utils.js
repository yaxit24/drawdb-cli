/**
 * Utility functions for DrawDB CLI
 */

/**
 * Check if string has surrounding quotes
 */
export function strHasQuotes(str) {
    if (!str || str.length < 2) return false;
    return (
        (str[0] === str[str.length - 1] && str[0] === "'") ||
        (str[0] === str[str.length - 1] && str[0] === '"') ||
        (str[0] === str[str.length - 1] && str[0] === "`")
    );
}

/**
 * SQL keywords that don't need quotes as defaults
 */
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

/**
 * Check if string is a SQL keyword
 */
export function isKeyword(str) {
    if (typeof str !== "string") return false;
    return keywords.includes(str.toUpperCase());
}

/**
 * Check if string looks like a function call (e.g., uuid_generate_v4())
 */
export function isFunction(str) {
    return /\w+\([^)]*\)$/.test(str);
}

/**
 * Escape single quotes in a string
 */
export function escapeQuotes(str) {
    return str.replace(/'/g, "''");
}
