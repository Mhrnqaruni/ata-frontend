// Writes docs/maps/FORMS.json from the server's openapi.json: for each operation that takes a body, its fields, which are
// required, and whether it refuses or drops the others. tests/serverForms.test.mjs holds what the pages send against it.
// Area: platform

const METHODS = ['post', 'put', 'patch', 'delete'];
const KINDS = {
  'application/json': 'json',
  'multipart/form-data': 'form',
  'application/x-www-form-urlencoded': 'form',
  'text/plain': 'text',
};

/** The forms as the text of FORMS.json: one operation or shared shape to a line. */
export function renderForms(openapi) {
  const shapes = new Map();
  const shapeOf = shapeMaker(openapi.components?.schemas ?? {}, shapes);
  const operations = [];
  for (const [path, item] of Object.entries(openapi.paths).sort(byName)) {
    for (const method of METHODS.filter((name) => item[name])) {
      const content = item[method].requestBody?.content;
      const [type, media] = content ? Object.entries(content)[0] : [];
      const form = content ? { as: KINDS[type] ?? type, body: shapeOf(media.schema) ?? {} } : {};
      operations.push(`${JSON.stringify(`${method.toUpperCase()} ${path}`)}: ${JSON.stringify(form)}`);
    }
  }
  const named = [...shapes].sort(byName).filter(([, shape]) => shape);
  const lines = named.map(([name, shape]) => `${JSON.stringify(name)}: ${JSON.stringify(shape)}`);
  return `{\n"operations": {\n${operations.join(',\n')}\n},\n"shapes": {\n${lines.join(',\n')}\n}\n}\n`;
}

const byName = ([a], [b]) => (a < b ? -1 : a > b ? 1 : 0);

// A schema as the check reads it, or null when there's nothing to hold a value against (a number, a string).
function shapeMaker(schemas, shapes) {
  const shapeOf = (schema) => {
    if (!schema) return null;
    if (schema.$ref) {
      const name = schema.$ref.split('/').at(-1);
      if (!shapes.has(name)) {
        shapes.set(name, {}); // a shape that holds itself finds itself here
        shapes.set(name, shapeOf(schemas[name]));
      }
      return shapes.get(name) ? { ref: name } : null;
    }
    const options = (schema.anyOf ?? schema.oneOf ?? schema.allOf)?.filter((each) => each.type !== 'null');
    if (options) {
      const made = options.map(shapeOf).filter(Boolean);
      return made.length > 1 ? { anyOf: made } : (made[0] ?? null);
    }
    if (schema.type === 'array') {
      const items = shapeOf(schema.items);
      return items ? { items } : null;
    }
    if (schema.properties) return fieldsOf(schema, shapeOf);
    if (schema.type !== 'object') return null;
    const values = typeof schema.additionalProperties === 'object' ? shapeOf(schema.additionalProperties) : null;
    return values ? { map: values } : { free: true };
  };
  return shapeOf;
}

function fieldsOf(schema, shapeOf) {
  const required = new Set(schema.required ?? []);
  const fields = {};
  for (const [name, part] of Object.entries(schema.properties).sort(byName)) {
    const spec = required.has(name) ? { required: true } : {};
    const shape = shapeOf(part);
    if (shape) spec.shape = shape;
    // What the server says beside its schema: a form inside a string of JSON, or one that another field chooses.
    if (part['x-mst-json']) spec.json = shapeOf({ $ref: `#/components/schemas/${part['x-mst-json']}` });
    if (part['x-mst-forms']) spec.by = byField(part['x-mst-forms']);
    fields[name] = spec;
  }
  const extra = { false: 'forbid', true: 'allow' }[schema.additionalProperties];
  const patterns = Object.keys(schema.patternProperties ?? {}); // names like `student_<id>_files`
  return { fields, ...(extra ? { extra } : {}), ...(patterns.length ? { patterns } : {}) };
}

// { field: 'tool_id', forms: { name: { fields: [...], required: [...] } } } as shapes, one for each name.
function byField({ field, forms }) {
  const shape = ({ fields, required }) => ({
    fields: Object.fromEntries(fields.map((name) => [name, required.includes(name) ? { required: true } : {}])),
  });
  return { field, forms: Object.fromEntries(Object.entries(forms).map(([name, form]) => [name, shape(form)])) };
}
