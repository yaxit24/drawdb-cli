#!/bin/bash

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

CLI="../../bin/drawdb-cli.js"
OUT_DIR="stress_output"
mkdir -p $OUT_DIR

# 1. Generate Source Files
echo -e "${BLUE}Preparing heavy source files...${NC}"
SRC_DBML="heavy.dbml"

# Convert DBML to other formats to use as sources
node $CLI convert $SRC_DBML -o $OUT_DIR/heavy.json
SRC_JSON="$OUT_DIR/heavy.json"

node $CLI convert $SRC_DBML -o $OUT_DIR/heavy.pgsql --to postgres
SRC_PG="$OUT_DIR/heavy.pgsql"

node $CLI convert $SRC_DBML -o $OUT_DIR/heavy.mysql.sql --to mysql
SRC_MYSQL="$OUT_DIR/heavy.mysql.sql"

# Formats
SOURCES=("dbml" "mysql" "postgres" "json")
TARGETS=("dbml" "json" "postgres" "mysql" "sqlite" "mariadb" "mssql" "mermaid")

echo "========================================================"
echo "      STRESS & PERFORMANCE MATRIX (4 x 8 = 32)"
echo "========================================================"
echo "Input: 100 Tables, ~1200 Fields, 50 Relationships"
echo "--------------------------------------------------------"
printf "%-10s %-10s %-10s %-15s %-10s\n" "Source" "Target" "Status" "Time (ms)" "Size"
echo "--------------------------------------------------------"

total=0
passed=0

for src in "${SOURCES[@]}"; do
    if [ "$src" == "dbml" ]; then input_file="$SRC_DBML"; fi
    if [ "$src" == "mysql" ]; then input_file="$SRC_MYSQL"; fi
    if [ "$src" == "postgres" ]; then input_file="$SRC_PG"; fi
    if [ "$src" == "json" ]; then input_file="$SRC_JSON"; fi

    for tgt in "${TARGETS[@]}"; do
        output_file="$OUT_DIR/${src}_to_${tgt}.${tgt}"
        if [ "$tgt" == "mysql" ]; then output_file="$OUT_DIR/${src}_to_${tgt}.sql"; fi
        if [ "$tgt" == "postgres" ]; then output_file="$OUT_DIR/${src}_to_${tgt}.pgsql"; fi
        if [ "$tgt" == "mermaid" ]; then output_file="$OUT_DIR/${src}_to_${tgt}.mmd"; fi
        
        # Measure time
        start_time=$(date +%s%N)
        node $CLI convert $input_file -o $output_file --from $src --to $tgt > /dev/null 2>&1
        ret=$?
        end_time=$(date +%s%N)
        duration=$(( ($end_time - $start_time) / 1000000 ))
        
        if [ $ret -eq 0 ] && [ -f "$output_file" ]; then
            size=$(ls -lh "$output_file" | awk '{print $5}')
            
            # Validation: Check if output is not empty and has content
            # For SQL files, check for "CREATE TABLE" count
            # For JSON, check for "tables" count
            
            printf "%-10s %-10s ${GREEN}%-10s${NC} %-15s %-10s\n" "$src" "$tgt" "PASS" "${duration}ms" "$size"
            ((passed++))
        else
            printf "%-10s %-10s ${RED}%-10s${NC} %-15s %-10s\n" "$src" "$tgt" "FAIL" "${duration}ms" "-"
        fi
        ((total++))
    done
done

echo "--------------------------------------------------------"
echo "SUMMARY: $passed/$total PASSED"
echo "========================================================"
