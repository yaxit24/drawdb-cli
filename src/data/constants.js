/**
 * Database constants for DrawDB CLI
 */

export const Cardinality = {
    ONE_TO_ONE: "one_to_one",
    ONE_TO_MANY: "one_to_many",
    MANY_TO_ONE: "many_to_one",
};

export const Constraint = {
    NONE: "No action",
    RESTRICT: "Restrict",
    CASCADE: "Cascade",
    SET_NULL: "Set null",
    SET_DEFAULT: "Set default",
};

export const DB = {
    MYSQL: "mysql",
    POSTGRES: "postgresql",
    MSSQL: "transactsql",
    SQLITE: "sqlite",
    MARIADB: "mariadb",
    ORACLESQL: "oraclesql",
    GENERIC: "generic",
};

export const defaultBlue = "#175e7a";
