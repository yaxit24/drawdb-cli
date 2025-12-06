/**
 * Arrange tables in a grid layout for imported diagrams
 */

const tableWidth = 220;
const tableFieldHeight = 36;
const tableHeaderHeight = 50;
const tableColorStripHeight = 7;
const gridSpacing = 50;

function getTableHeight(table) {
    return (
        table.fields.length * tableFieldHeight +
        tableHeaderHeight +
        tableColorStripHeight
    );
}

/**
 * Arrange tables from an imported diagram in a grid layout
 * @param {Object} diagram - The diagram object with tables array
 */
export function arrangeTables(diagram) {
    if (!diagram.tables || diagram.tables.length === 0) return;

    const columns = Math.ceil(Math.sqrt(diagram.tables.length));
    let currentX = 0;
    let currentY = 0;
    let maxHeightInRow = 0;
    let currentColumn = 0;

    for (const table of diagram.tables) {
        table.x = currentX;
        table.y = currentY;

        const height = getTableHeight(table);
        maxHeightInRow = Math.max(maxHeightInRow, height);

        currentColumn++;
        if (currentColumn >= columns) {
            currentColumn = 0;
            currentX = 0;
            currentY += maxHeightInRow + gridSpacing;
            maxHeightInRow = 0;
        } else {
            currentX += tableWidth + gridSpacing;
        }
    }
}
