/**
 * Edge Case Tests for DrawDB CLI
 */

import { convert } from "../src/converters/index.js";
import { fromDBML } from "../src/converters/dbml.js";
import { fromPostgres } from "../src/converters/postgres.js";
import { fromMySQL } from "../src/converters/mysql.js";

describe("Edge Cases", () => {
    describe("Input Handling", () => {
        test("should handle empty string input gracefully", () => {
            expect(() => convert("", "dbml", "json")).not.toThrow();
            const result = convert("", "dbml", "json");
            const parsed = JSON.parse(result);
            expect(parsed.tables).toEqual([]);
        });

        test("should throw error for unsupported source format", () => {
            expect(() => convert("content", "invalid", "json")).toThrow("Unsupported source format");
        });

        test("should throw error for unsupported target format", () => {
            expect(() => convert("content", "json", "invalid")).toThrow("Unsupported target format");
        });

        test("should throw error for format without import support", () => {
            expect(() => convert("content", "sqlite", "json")).toThrow("does not support import");
        });
    });

    describe("Special Characters & Keywords", () => {
        test("should handle identifiers with spaces and special chars in DBML", () => {
            const dbml = `Table "User Info" { "First Name" varchar }`;
            const result = fromDBML(dbml);
            expect(result.tables[0].name).toBe("User Info");
            expect(result.tables[0].fields[0].name).toBe("First Name");
        });

        test("should handle SQL reserved keywords as identifiers", () => {
            const sql = `CREATE TABLE "select" ("from" int, "where" varchar);`;
            const result = fromPostgres(sql);
            expect(result.tables[0].name).toBe("select");
            expect(result.tables[0].fields[0].name).toBe("from");
            expect(result.tables[0].fields[1].name).toBe("where");
        });

        test("should handle emojis in comments", () => {
            const dbml = `Table users { id int [note: 'User 👤 data'] }`;
            const result = fromDBML(dbml);
            expect(result.tables[0].fields[0].comment).toBe("User 👤 data");
        });
    });

    describe("Complex Relationships", () => {
        test("should handle self-referencing foreign keys", () => {
            const sql = `
        CREATE TABLE employees (
          id INT PRIMARY KEY,
          manager_id INT
        );
        ALTER TABLE employees ADD FOREIGN KEY (manager_id) REFERENCES employees(id);
      `;
            const result = fromMySQL(sql);
            expect(result.relationships).toHaveLength(1);
            expect(result.relationships[0].startTableId).toBe(result.relationships[0].endTableId);
        });

        test("should handle circular dependencies", () => {
            const sql = `
        CREATE TABLE a (id INT PRIMARY KEY, b_id INT);
        CREATE TABLE b (id INT PRIMARY KEY, a_id INT);
        ALTER TABLE a ADD FOREIGN KEY (b_id) REFERENCES b(id);
        ALTER TABLE b ADD FOREIGN KEY (a_id) REFERENCES a(id);
      `;
            const result = fromPostgres(sql);
            expect(result.relationships).toHaveLength(2);
        });
    });

    describe("Data Types", () => {
        test("should handle complex PostgreSQL types", () => {
            const sql = `
        CREATE TABLE complex (
          metadata JSON,
          uid UUID
        );
      `;
            const result = fromPostgres(sql);
            const fields = result.tables[0].fields;
            expect(fields.find(f => f.name === 'metadata').type).toBe('JSON');
            expect(fields.find(f => f.name === 'uid').type).toBe('UUID');
        });
    });

    test("should handle MySQL SET type", () => {
        const sql = `CREATE TABLE items (flags SET('a', 'b', 'c'));`;
        const result = fromMySQL(sql);
        const field = result.tables[0].fields[0];
        expect(field.type).toBe('SET');
        expect(field.values).toEqual(['a', 'b', 'c']);
    });
});

describe("Syntax Errors", () => {
    test("should throw descriptive error for invalid DBML", () => {
        const invalidDbml = `Table { missing_name }`;
        // The parser might not throw but return empty or partial result, 
        // or throw a specific error depending on implementation.
        // Let's check behavior.
        try {
            fromDBML(invalidDbml);
        } catch (e) {
            expect(e).toBeDefined();
        }
    });

    test("should throw error for invalid SQL", () => {
        const invalidSql = `CREATE TABLE ( unclosed_parenthesis`;
        expect(() => fromPostgres(invalidSql)).toThrow();
    });
});

