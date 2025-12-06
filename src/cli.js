/**
 * DrawDB CLI - Command-line interface
 */

import { Command } from "commander";
import { readFileSync, writeFileSync } from "fs";
import { convert, getSupportedFormats, detectFormat } from "./converters/index.js";

const program = new Command();

program
    .name("drawdb-cli")
    .description("Convert between DrawDB diagrams and database schema formats")
    .version("1.0.0");

program
    .command("convert <input>")
    .description("Convert between schema formats")
    .option("-o, --output <file>", "Output file (default: stdout)")
    .option("-f, --from <format>", "Source format (auto-detected from extension if not specified)")
    .option("-t, --to <format>", "Target format (required if output not specified)")
    .action((input, options) => {
        try {
            // Read input
            let inputContent;
            if (input === "-") {
                // Read from stdin
                inputContent = readFileSync(0, "utf-8");
            } else {
                inputContent = readFileSync(input, "utf-8");
            }

            // Determine source format
            let fromFormat = options.from;
            if (!fromFormat && input !== "-") {
                fromFormat = detectFormat(input);
            }
            if (!fromFormat) {
                console.error("Error: Could not detect source format. Use --from to specify.");
                process.exit(1);
            }

            // Determine target format
            let toFormat = options.to;
            if (!toFormat && options.output) {
                toFormat = detectFormat(options.output);
            }
            if (!toFormat) {
                console.error("Error: Could not detect target format. Use --to to specify.");
                process.exit(1);
            }

            // Convert
            const output = convert(inputContent, fromFormat, toFormat);

            // Write output
            if (options.output) {
                writeFileSync(options.output, output);
                console.error(`✓ Converted ${input} to ${options.output}`);
            } else {
                process.stdout.write(output);
            }
        } catch (error) {
            console.error(`Error: ${error.message || JSON.stringify(error, null, 2)}`);
            process.exit(1);
        }
    });

program
    .command("formats")
    .description("List supported formats")
    .action(() => {
        console.log("Supported formats:");
        for (const format of getSupportedFormats()) {
            console.log(`  - ${format}`);
        }
    });

export function run() {
    program.parse();
}
