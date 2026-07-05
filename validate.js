#!/usr/bin/env node
/**
 * Zero-dependency validator for Irie packet contracts.
 *
 * Usage:
 *   node validate.js                          # validate every example against its schema
 *   node validate.js path/to/your-packet.json # validate one packet (schema picked by its schemaVersion)
 *
 * This is intentionally a small subset of JSON Schema — enough to check the
 * envelope discipline (required fields, types, const versions, enums). For
 * full validation use any JSON Schema 2020-12 validator with the files in schemas/.
 */
const fs = require('fs');
const path = require('path');

const SCHEMA_DIR = path.join(__dirname, 'schemas');
const EXAMPLE_DIR = path.join(__dirname, 'examples');

function load(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

// Index schemas by their schemaVersion const, e.g. "irie.cut.bundle.v1"
const schemasByVersion = {};
for (const file of fs.readdirSync(SCHEMA_DIR).filter((f) => f.endsWith('.schema.json'))) {
  const schema = load(path.join(SCHEMA_DIR, file));
  const version = schema.properties && schema.properties.schemaVersion && schema.properties.schemaVersion.const;
  if (version) schemasByVersion[version] = { schema, file };
}

function typeOf(v) {
  if (Array.isArray(v)) return 'array';
  if (v === null) return 'null';
  return typeof v;
}

function check(schema, data, at, errors) {
  if (schema.const !== undefined && data !== schema.const) {
    errors.push(`${at}: expected const ${JSON.stringify(schema.const)}, got ${JSON.stringify(data)}`);
    return;
  }
  if (schema.enum && !schema.enum.includes(data)) {
    errors.push(`${at}: ${JSON.stringify(data)} not in enum [${schema.enum.join(', ')}]`);
    return;
  }
  if (schema.type) {
    const t = typeOf(data);
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    const ok = types.some((want) => (want === 'integer' ? t === 'number' && Number.isInteger(data) : t === want));
    if (!ok) {
      errors.push(`${at}: expected ${types.join('|')}, got ${t}`);
      return;
    }
  }
  if (typeOf(data) === 'object') {
    for (const req of schema.required || []) {
      if (!(req in data)) errors.push(`${at}: missing required field "${req}"`);
    }
    for (const [key, sub] of Object.entries(schema.properties || {})) {
      if (key in data) check(sub, data[key], `${at}.${key}`, errors);
    }
    if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
      const known = new Set(Object.keys(schema.properties || {}));
      for (const [key, value] of Object.entries(data)) {
        if (!known.has(key)) check(schema.additionalProperties, value, `${at}.${key}`, errors);
      }
    }
  }
  if (typeOf(data) === 'array' && schema.items) {
    data.forEach((item, i) => check(schema.items, item, `${at}[${i}]`, errors));
  }
}

function validateFile(dataFile) {
  const data = load(dataFile);
  const entry = data.schemaVersion && schemasByVersion[data.schemaVersion];
  if (!entry) {
    return { errors: [`no schema found for schemaVersion ${JSON.stringify(data.schemaVersion)}`], version: data.schemaVersion };
  }
  const errors = [];
  check(entry.schema, data, '$', errors);
  return { errors, version: data.schemaVersion, schemaFile: entry.file };
}

const targets = process.argv[2]
  ? [process.argv[2]]
  : fs.readdirSync(EXAMPLE_DIR).filter((f) => f.endsWith('.json')).map((f) => path.join(EXAMPLE_DIR, f));

if (!process.argv[2] && targets.length === 0) {
  console.error('No examples found.');
  process.exit(1);
}

let failures = 0;
for (const file of targets) {
  const { errors, version } = validateFile(file);
  const name = path.relative(__dirname, file);
  if (errors.length) {
    console.error(`FAIL ${name}`);
    errors.forEach((e) => console.error(`  ${e}`));
    failures++;
  } else {
    console.log(`PASS ${name} (${version})`);
  }
}
process.exit(failures ? 1 : 0);
