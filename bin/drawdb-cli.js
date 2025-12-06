#!/usr/bin/env node

/**
 * DrawDB CLI - Command-line schema conversion tool
 * 
 * Usage:
 *   drawdb-cli convert input.dbml -o output.json --from dbml --to json
 *   drawdb-cli convert input.json -o output.dbml --from json --to dbml
 */

import { run } from '../src/cli.js';

run();
