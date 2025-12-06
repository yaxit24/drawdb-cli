#!/bin/bash

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

CLI="../../bin/drawdb-cli.js"
OUT_DIR="matrix_output"
mkdir -p $OUT_DIR

# Source files
SRC_DBML="complex.dbml"
SRC_MYSQL="legacy.mysql.sql"
SRC_PG="modern.pgsql"
# Generate a JSON source first
node $CLI convert $SRC_DBML -o $OUT_DIR/source.json
SRC_JSON="$OUT_DIR/source.json"

# Formats
SOURCES=("dbml" "mysql" "postgres" "json")
TARGETS=("dbml" "json" "postgres" "mysql" "sqlite" "mariadb" "mssql" "mermaid")

echo "========================================================"
echo "      EXHAUSTIVE CONVERSION MATRIX (4 x 8 = 32)"
echo "========================================================"

total=0
passed=0
failed=0

for src in "${SOURCES[@]}"; do
    # Determine input file based on source format
    if [ "$src" == "dbml" ]; then
        input_file="$SRC_DBML"
    elif [ "$src" == "mysql" ]; then
        input_file="$SRC_MYSQL"
    elif [ "$src" == "postgres" ]; then
        input_file="$SRC_PG"
    elif [ "$src" == "json" ]; then
        input_file="$SRC_JSON"
    fi

    echo -e "\n${BLUE}SOURCE: $src ($input_file)${NC}"
    
    for tgt in "${TARGETS[@]}"; do
        output_file="$OUT_DIR/${src}_to_${tgt}.${tgt}"
        # Fix extension for some
        if [ "$tgt" == "mysql" ]; then output_file="$OUT_DIR/${src}_to_${tgt}.sql"; fi
        if [ "$tgt" == "postgres" ]; then output_file="$OUT_DIR/${src}_to_${tgt}.pgsql"; fi
        if [ "$tgt" == "mermaid" ]; then output_file="$OUT_DIR/${src}_to_${tgt}.mmd"; fi
        
        cmd="node $CLI convert $input_file -o $output_file --from $src --to $tgt"
        
        # Run
        eval "$cmd" > /dev/null 2>&1
        ret=$?
        
        if [ $ret -eq 0 ] && [ -f "$output_file" ] && [ -s "$output_file" ]; then
            echo -e "  [${GREEN}OK${NC}] -> $tgt"
            ((passed++))
        else
            echo -e "  [${RED}FAIL${NC}] -> $tgt"
            ((failed++))
        fi
        ((total++))
    done
done

echo "========================================================"
echo "SUMMARY: $passed/$total PASSED"
echo "========================================================"
