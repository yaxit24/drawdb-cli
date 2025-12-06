/**
 * DBML Converter Tests
 */

import { fromDBML, toDBML } from "../src/converters/dbml.js";
import { convert } from "../src/converters/index.js";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

describe("DBML Converter", () => {
    describe("fromDBML (Import)", () => {
        test("should parse basic table with fields", () => {
            const dbml = `
        Table users {
          id integer [pk]
          name varchar
        }
      `;

            const result = fromDBML(dbml);

            expect(result.tables).toHaveLength(1);
            expect(result.tables[0].name).toBe("users");
            expect(result.tables[0].fields).toHaveLength(2);
            expect(result.tables[0].fields[0].name).toBe("id");
            expect(result.tables[0].fields[0].type).toBe("INTEGER");
            expect(result.tables[0].fields[0].primary).toBe(true);
            expect(result.tables[0].fields[1].name).toBe("name");
            expect(result.tables[0].fields[1].type).toBe("VARCHAR");
        });

        test("should parse table with field constraints", () => {
            const dbml = `
        Table users {
          id integer [pk, increment]
          email varchar [not null, unique]
          status varchar [default: 'active']
        }
      `;

            const result = fromDBML(dbml);
            const fields = result.tables[0].fields;

            expect(fields[0].primary).toBe(true);
            expect(fields[0].increment).toBe(true);
            expect(fields[1].notNull).toBe(true);
            expect(fields[2].default).toBe("active");
        });

        test("should parse relationships", () => {
            const dbml = `
        Table users {
          id integer [pk]
        }
        
        Table posts {
          id integer [pk]
          user_id integer
        }
        
        Ref: posts.user_id > users.id
      `;

            const result = fromDBML(dbml);

            expect(result.relationships).toHaveLength(1);
            expect(result.relationships[0].cardinality).toBe("many_to_one");
        });

        test("should parse enums", () => {
            const dbml = `
        enum status {
          active
          inactive
          pending
        }
      `;

            const result = fromDBML(dbml);

            expect(result.enums).toHaveLength(1);
            expect(result.enums[0].name).toBe("status");
            expect(result.enums[0].values).toEqual(["active", "inactive", "pending"]);
        });

        test("should parse indexes", () => {
            const dbml = `
        Table users {
          id integer [pk]
          email varchar
          
          indexes {
            (email) [name: 'email_idx', unique]
          }
        }
      `;

            const result = fromDBML(dbml);
            const indices = result.tables[0].indices;

            expect(indices).toHaveLength(1);
            expect(indices[0].name).toBe("email_idx");
            expect(indices[0].unique).toBe(true);
            expect(indices[0].fields).toEqual(["email"]);
        });

        test("should parse table notes", () => {
            const dbml = `
        Table users {
          id integer [pk]
          
          Note: 'User accounts table'
        }
      `;

            const result = fromDBML(dbml);

            expect(result.tables[0].comment).toBe("User accounts table");
        });
    });

    describe("toDBML (Export)", () => {
        test("should export basic table", () => {
            const diagram = {
                tables: [
                    {
                        id: "1",
                        name: "users",
                        color: "#175e7a",
                        fields: [
                            { id: "f1", name: "id", type: "INTEGER", primary: true, notNull: false, unique: false, increment: false, default: "", comment: "" },
                            { id: "f2", name: "name", type: "VARCHAR", primary: false, notNull: false, unique: false, increment: false, default: "", comment: "" },
                        ],
                        indices: [],
                        comment: "",
                    },
                ],
                relationships: [],
                enums: [],
            };

            const result = toDBML(diagram);

            expect(result).toContain("Table users");
            expect(result).toContain("id integer");
            expect(result).toContain("name varchar");
            expect(result).toContain("pk");
        });

        test("should export relationships", () => {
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
                enums: [],
            };

            const result = toDBML(diagram);

            expect(result).toContain("Ref posts_user_fk");
            expect(result).toContain("posts.user_id > users.id");
            expect(result).toContain("delete: cascade");
        });

        test("should export enums", () => {
            const diagram = {
                tables: [],
                relationships: [],
                enums: [{ name: "status", values: ["active", "inactive"] }],
            };

            const result = toDBML(diagram);

            expect(result).toContain("enum status");
            expect(result).toContain("active");
            expect(result).toContain("inactive");
        });
    });

    describe("Round-trip conversion", () => {
        test("should preserve table structure through round-trip", () => {
            const originalDbml = `
        Table users {
          id integer [pk, increment]
          email varchar [not null, unique]
        }
      `;

            const diagram = fromDBML(originalDbml);
            const exportedDbml = toDBML(diagram);
            const reimported = fromDBML(exportedDbml);

            expect(reimported.tables[0].name).toBe(diagram.tables[0].name);
            expect(reimported.tables[0].fields.length).toBe(diagram.tables[0].fields.length);
        });
    });

    describe("convert() function", () => {
        test("should convert DBML to JSON", () => {
            const dbml = `Table users { id integer [pk] }`;
            const json = convert(dbml, "dbml", "json");
            const parsed = JSON.parse(json);

            expect(parsed.tables).toHaveLength(1);
            expect(parsed.tables[0].name).toBe("users");
        });

        test("should convert JSON to DBML", () => {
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
                enums: [],
            };

            const dbml = convert(JSON.stringify(diagram), "json", "dbml");

            expect(dbml).toContain("Table test");
            expect(dbml).toContain("id integer");
        });
    });

    describe("Sample fixture file", () => {
        test("should parse sample.dbml fixture", () => {
            const fixturePath = join(__dirname, "fixtures", "sample.dbml");
            const content = readFileSync(fixturePath, "utf-8");
            const result = fromDBML(content);

            expect(result.tables.length).toBeGreaterThan(0);
            expect(result.relationships.length).toBeGreaterThan(0);
            expect(result.enums.length).toBeGreaterThan(0);
        });
    });
});
