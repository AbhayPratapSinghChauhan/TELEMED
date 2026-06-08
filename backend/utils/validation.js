function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function ensureArray(value) {
  return Array.isArray(value) ? value : [];
}

function requireFields(body, fields) {
  const missing = [];
  for (const field of fields) {
    const value = body?.[field];
    if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) {
      missing.push(field);
    }
  }
  return missing;
}

module.exports = {
  isNonEmptyString,
  ensureArray,
  requireFields
};

