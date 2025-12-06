#!/bin/bash

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo "========================================================"
echo "      DRAWDB-CLI END-TO-END VERIFICATION SCRIPT"
echo "========================================================"

CLI_BIN="../../bin/drawdb-cli.js"
OUT_DIR="output"

mkdir -p $OUT_DIR

# Function to run a test
run_test() {
    local name="$1"
    local cmd="$2"
    local check_file="$3"
    
    echo -n "Testing $name... "
    
    # Run command
    eval "$cmd" > /dev/null 2>&1
    local exit_code=$?
    
    if [ $exit_code -eq 0 ]; then
        if [ -f "$check_file" ]; then
            echo -e "${GREEN}PASSED${NC}"
            return 0
        else
            echo -e "${RED}FAILED (Output file missing)${NC}"
            return 1
        fi
    else
        echo -e "${RED}FAILED (Exit code $exit_code)${NC}"
        return 1
    fi
}

# 1. DBML -> All Formats
echo -e "\n--- Converting Complex DBML ---"
run_test "DBML -> JSON" \
    "node $CLI_BIN convert complex.dbml -o $OUT_DIR/complex.json" \
    "$OUT_DIR/complex.json"

run_test "DBML -> PostgreSQL" \
    "node $CLI_BIN convert complex.dbml -o $OUT_DIR/complex.pgsql --to postgres" \
    "$OUT_DIR/complex.pgsql"

run_test "DBML -> MySQL" \
    "node $CLI_BIN convert complex.dbml -o $OUT_DIR/complex.mysql.sql --to mysql" \
    "$OUT_DIR/complex.mysql.sql"

run_test "DBML -> SQLite" \
    "node $CLI_BIN convert complex.dbml -o $OUT_DIR/complex.sqlite --to sqlite" \
    "$OUT_DIR/complex.sqlite"

run_test "DBML -> Mermaid" \
    "node $CLI_BIN convert complex.dbml -o $OUT_DIR/complex.mmd --to mermaid" \
    "$OUT_DIR/complex.mmd"

# 2. MySQL -> All Formats
echo -e "\n--- Converting Legacy MySQL ---"
run_test "MySQL -> JSON" \
    "node $CLI_BIN convert legacy.mysql.sql -o $OUT_DIR/legacy.json" \
    "$OUT_DIR/legacy.json"

run_test "MySQL -> PostgreSQL (Cross-convert)" \
    "node $CLI_BIN convert legacy.mysql.sql -o $OUT_DIR/legacy.pgsql --from mysql --to postgres" \
    "$OUT_DIR/legacy.pgsql"

run_test "MySQL -> Mermaid" \
    "node $CLI_BIN convert legacy.mysql.sql -o $OUT_DIR/legacy.mmd --from mysql --to mermaid" \
    "$OUT_DIR/legacy.mmd"

# 3. PostgreSQL -> All Formats
echo -e "\n--- Converting Modern PostgreSQL ---"
run_test "PostgreSQL -> JSON" \
    "node $CLI_BIN convert modern.pgsql -o $OUT_DIR/modern.json" \
    "$OUT_DIR/modern.json"

run_test "PostgreSQL -> MySQL (Cross-convert)" \
    "node $CLI_BIN convert modern.pgsql -o $OUT_DIR/modern.mysql.sql --from postgres --to mysql" \
    "$OUT_DIR/modern.mysql.sql"

# 4. Content Verification
echo -e "\n--- Verifying Content ---"

# Check for ENUM in DBML->Postgres output
if grep -q "CREATE TYPE \"order_status\"" "$OUT_DIR/complex.pgsql"; then
    echo -e "Content Check (Enum in Postgres): ${GREEN}PASSED${NC}"
else
    echo -e "Content Check (Enum in Postgres): ${RED}FAILED${NC}"
fi

# Check for AUTO_INCREMENT in MySQL output
if grep -q "AUTO_INCREMENT" "$OUT_DIR/complex.mysql.sql"; then
    echo -e "Content Check (AutoInc in MySQL): ${GREEN}PASSED${NC}"
else
    echo -e "Content Check (AutoInc in MySQL): ${RED}FAILED${NC}"
fi

# Check for Mermaid relationships
if grep -q "}o--||" "$OUT_DIR/complex.mmd"; then
    echo -e "Content Check (Mermaid Relations): ${GREEN}PASSED${NC}"
else
    echo -e "Content Check (Mermaid Relations): ${RED}FAILED${NC}"
fi

echo -e "\n========================================================"
echo "Verification Complete"
echo "========================================================"
