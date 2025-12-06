import fs from 'fs';

const TABLE_COUNT = 100;
const FIELDS_PER_TABLE = 10;
const RELATIONS_COUNT = 50;

let dbml = `Project "Heavy Load Test" {
  database_type: 'PostgreSQL'
  Note: 'Stress testing schema with ${TABLE_COUNT} tables'
}\n\n`;

// Generate Tables
for (let i = 1; i <= TABLE_COUNT; i++) {
    dbml += `Table "table_${i}" {\n`;
    dbml += `  "id" integer [pk, increment]\n`;

    for (let j = 1; j <= FIELDS_PER_TABLE; j++) {
        const type = j % 3 === 0 ? 'varchar(255)' : (j % 3 === 1 ? 'integer' : 'timestamp');
        const constraints = j % 5 === 0 ? '[not null]' : '';
        dbml += `  "field_${j}" ${type} ${constraints}\n`;
    }

    dbml += `  "created_at" timestamp [default: \`now()\`]\n`;
    dbml += `  Note: 'Table number ${i} for stress testing'\n`;
    dbml += `}\n\n`;
}

// Generate Relationships
const relationships = new Set();
let attempts = 0;
while (relationships.size < RELATIONS_COUNT && attempts < RELATIONS_COUNT * 10) {
    const start = Math.floor(Math.random() * (TABLE_COUNT - 1)) + 1;
    const end = start + 1;
    const key = `${start}-${end}`;

    if (!relationships.has(key)) {
        relationships.add(key);
        dbml += `Ref: "table_${start}"."id" < "table_${end}"."field_1"\n`;
    }
    attempts++;
}

// Generate Enums
dbml += `Enum "status_enum" {\n`;
dbml += `  "active"\n  "inactive"\n  "pending"\n  "archived"\n`;
dbml += `}\n`;

fs.writeFileSync('heavy.dbml', dbml);
console.log(`Generated heavy.dbml with ${TABLE_COUNT} tables and ${RELATIONS_COUNT} relationships.`);
