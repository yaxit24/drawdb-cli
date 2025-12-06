/**
 * MySQL Converter Tests
 */

import { fromMySQL, toMySQL } from "../src/converters/mysql.js";
import { convert } from "../src/converters/index.js";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

describe("MySQL Converter", () => {
    describe("fromMySQL (Import)", () => {
        test("should parse basic table with fields", () => {
            const sql = `
        CREATE TABLE users (
          id INTEGER PRIMARY KEY AUTO_INCREMENT,
          name VARCHAR(255),
          email TEXT NOT NULL
        );
      `;

            const result = fromMySQL(sql);

            expect(result.tables).toHaveLength(1);
            expect(result.tables[0].name).toBe("users");
            expect(result.tables[0].fields).toHaveLength(3);
            expect(result.tables[0].fields[0].name).toBe("id");
            expect(result.tables[0].fields[0].primary).toBe(true);
            expect(result.tables[0].fields[2].notNull).toBe(true);
        });

        test("should parse table with AUTO_INCREMENT", () => {
            const sql = `
        CREATE TABLE users (
          id INTEGER AUTO_INCREMENT PRIMARY KEY,
          name VARCHAR(100)
        );
      `;

            const result = fromMySQL(sql);
            expect(result.tables[0].fields[0].increment).toBe(true);
        });

        test("should parse table with default values", () => {
            const sql = `
        CREATE TABLE users (
          id INTEGER PRIMARY KEY,
          status VARCHAR(50) DEFAULT 'active',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `;

            const result = fromMySQL(sql);
            const fields = result.tables[0].fields;
            expect(fields[1].default).toBe("active");
        });

        test("should parse ENUM type", () => {
            const sql = `
        CREATE TABLE users (
          id INTEGER PRIMARY KEY,
          status ENUM('active', 'inactive', 'pending') DEFAULT 'active'
        );
      `;

            const result = fromMySQL(sql);
            expect(result.tables[0].fields[1].type).toBe("ENUM");
            expect(result.tables[0].fields[1].values).toEqual(["active", "inactive", "pending"]);
        });

        test("should parse ALTER TABLE foreign keys", () => {
            const sql = `
        CREATE TABLE users (
          id INTEGER PRIMARY KEY
        );
        
        CREATE TABLE posts (
          id INTEGER PRIMARY KEY,
          user_id INTEGER
        );
        
        ALTER TABLE posts
        ADD FOREIGN KEY(user_id) REFERENCES users(id)
        ON UPDATE NO ACTION ON DELETE CASCADE;
      `;

            const result = fromMySQL(sql);

            expect(result.relationships).toHaveLength(1);
            expect(result.relationships[0].deleteConstraint).toBe("Cascade");
        });

        test("should parse CREATE INDEX statements", () => {
            const sql = `
        CREATE TABLE users (
          id INTEGER PRIMARY KEY,
          email VARCHAR(255)
        );
        
        CREATE UNIQUE INDEX email_idx ON users (email);
      `;

            const result = fromMySQL(sql);

            expect(result.tables[0].indices).toHaveLength(1);
            expect(result.tables[0].indices[0].name).toBe("email_idx");
            expect(result.tables[0].indices[0].unique).toBe(true);
        });

        test("should parse table comment", () => {
            const sql = `
        CREATE TABLE users (
          id INTEGER PRIMARY KEY
        ) COMMENT='User accounts table';
      `;

            const result = fromMySQL(sql);
            expect(result.tables[0].comment).toBe("User accounts table");
        });
    });

    describe("toMySQL (Export)", () => {
        test("should export basic table", () => {
            const diagram = {
                tables: [
                    {
                        id: "1",
                        name: "users",
                        color: "#175e7a",
                        fields: [
                            { id: "f1", name: "id", type: "INTEGER", primary: true, notNull: true, unique: false, increment: true, default: "", comment: "" },
                            { id: "f2", name: "name", type: "VARCHAR", size: "255", primary: false, notNull: false, unique: false, increment: false, default: "", comment: "" },
                        ],
                        indices: [],
                        comment: "",
                    },
                ],
                relationships: [],
            };

            const result = toMySQL(diagram);

            expect(result).toContain("CREATE TABLE IF NOT EXISTS `users`");
            expect(result).toContain("`id` INTEGER");
            expect(result).toContain("`name` VARCHAR(255)");
            expect(result).toContain("AUTO_INCREMENT");
            expect(result).toContain("PRIMARY KEY");
        });

        test("should export ENUM fields", () => {
            const diagram = {
                tables: [
                    {
                        id: "1",
                        name: "users",
                        color: "#175e7a",
                        fields: [
                            { id: "f1", name: "id", type: "INTEGER", primary: true, notNull: false, unique: false, increment: false, default: "", comment: "" },
                            { id: "f2", name: "status", type: "ENUM", values: ["active", "inactive"], primary: false, notNull: false, unique: false, increment: false, default: "", comment: "" },
                        ],
                        indices: [],
                        comment: "",
                    },
                ],
                relationships: [],
            };

            const result = toMySQL(diagram);

            expect(result).toContain("ENUM('active', 'inactive')");
        });

        test("should export foreign keys", () => {
            const diagram = {
                tables: [
                    {
                        id: "1",
                        name: "users",
                        color: "#175e7a",
                        fields: [{ id: "f1", name: "id", type: "INTEGER", primary: true, notNull: false, unique: false, increment: false, default: "", comment: "" }],
                        indices: [],
                        comment: "",
                    },
                    {
                        id: "2",
                        name: "posts",
                        color: "#175e7a",
                        fields: [
                            { id: "f2", name: "id", type: "INTEGER", primary: true, notNull: false, unique: false, increment: false, default: "", comment: "" },
                            { id: "f3", name: "user_id", type: "INTEGER", primary: false, notNull: false, unique: false, increment: false, default: "", comment: "" },
                        ],
                        indices: [],
                        comment: "",
                    },
                ],
                relationships: [
                    {
                        id: "r1",
                        name: "posts_user_fk",
                        startTableId: "2",
                        endTableId: "1",
                        startFieldId: "f3",
                        endFieldId: "f1",
                        cardinality: "many_to_one",
                        updateConstraint: "No action",
                        deleteConstraint: "Cascade",
                    },
                ],
            };

            const result = toMySQL(diagram);

            expect(result).toContain("ALTER TABLE `posts`");
            expect(result).toContain("ADD FOREIGN KEY(`user_id`)");
            expect(result).toContain("REFERENCES `users`(`id`)");
            expect(result).toContain("ON DELETE CASCADE");
        });

        test("should export indexes", () => {
            const diagram = {
                tables: [
                    {
                        id: "1",
                        name: "users",
                        color: "#175e7a",
                        fields: [
                            { id: "f1", name: "id", type: "INTEGER", primary: true, notNull: false, unique: false, increment: false, default: "", comment: "" },
                            { id: "f2", name: "email", type: "VARCHAR", size: "255", primary: false, notNull: false, unique: false, increment: false, default: "", comment: "" },
                        ],
                        indices: [{ id: 0, name: "email_idx", unique: true, fields: ["email"] }],
                        comment: "",
                    },
                ],
                relationships: [],
            };

            const result = toMySQL(diagram);

            expect(result).toContain("CREATE UNIQUE INDEX `email_idx`");
            expect(result).toContain("ON `users`");
        });

        test("should export table comment", () => {
            const diagram = {
                tables: [
                    {
                        id: "1",
                        name: "users",
                        color: "#175e7a",
                        fields: [{ id: "f1", name: "id", type: "INTEGER", primary: true, notNull: false, unique: false, increment: false, default: "", comment: "" }],
                        indices: [],
                        comment: "User accounts",
                    },
                ],
                relationships: [],
            };

            const result = toMySQL(diagram);

            expect(result).toContain("COMMENT='User accounts'");
        });
    });

    describe("convert() function", () => {
        test("should convert MySQL to JSON", () => {
            const sql = `CREATE TABLE users (id INTEGER PRIMARY KEY);`;
            const json = convert(sql, "mysql", "json");
            const parsed = JSON.parse(json);

            expect(parsed.tables).toHaveLength(1);
            expect(parsed.tables[0].name).toBe("users");
        });

        test("should convert JSON to MySQL", () => {
            const diagram = {
                tables: [
                    {
                        id: "1",
                        name: "test",
                        color: "#175e7a",
                        fields: [{ id: "f1", name: "id", type: "INTEGER", primary: true, notNull: false, unique: false, increment: false, default: "", comment: "" }],
                        indices: [],
                        comment: "",
                    },
                ],
                relationships: [],
            };

            const sql = convert(JSON.stringify(diagram), "json", "mysql");

            expect(sql).toContain("CREATE TABLE IF NOT EXISTS `test`");
            expect(sql).toContain("`id` INTEGER");
        });

        test("should convert DBML to MySQL", () => {
            const dbml = `Table users { id integer [pk] }`;
            const sql = convert(dbml, "dbml", "mysql");

            expect(sql).toContain("CREATE TABLE IF NOT EXISTS `users`");
        });
    });

    describe("Sample fixture file", () => {
        test("should parse sample.mysql.sql fixture", () => {
            const fixturePath = join(__dirname, "fixtures", "sample.mysql.sql");
            const content = readFileSync(fixturePath, "utf-8");
            const result = fromMySQL(content);

            expect(result.tables.length).toBeGreaterThan(0);
            expect(result.relationships.length).toBeGreaterThan(0);
        });
    });
});
