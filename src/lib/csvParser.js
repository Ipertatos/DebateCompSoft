/**
 * CSV parser that handles quoted fields and commas inside values.
 */
export function parseCsvLine(line) {
  const result = [];
  let start = 0;
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') {
      inQuotes = !inQuotes;
    } else if ((line[i] === ',' && !inQuotes) || (line[i] === ';' && !inQuotes)) {
      let field = line.substring(start, i).trim();
      if (field.startsWith('"') && field.endsWith('"')) {
        field = field.substring(1, field.length - 1).replace(/""/g, '"');
      }
      result.push(field);
      start = i + 1;
    }
  }
  let lastField = line.substring(start).trim();
  if (lastField.startsWith('"') && lastField.endsWith('"')) {
    lastField = lastField.substring(1, lastField.length - 1).replace(/""/g, '"');
  }
  result.push(lastField);
  return result;
}

export function parseCsvText(text) {
  return text.split(/\r?\n/).map(parseCsvLine);
}
