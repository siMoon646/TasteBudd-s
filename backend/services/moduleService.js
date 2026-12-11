// PostModule helpers. `PostModule.data` is JSON whose shape depends on
// `moduleType`; the DB doesn't enforce it, so it's validated here before any
// write. Shapes (from schema.prisma / docs/DATA_DICTIONARY.md):
//
//   text:           { body: string }
//   checklist:      { items: [{ id, text, checked }] }
//   numbered_list:  { items: [{ id, text }] }
//   video:          { video_id: string }                  // YouTube only
//   location:       { address?, longitude, latitude, label }
//   timer:          { hours: 0-99, minutes: 0-59, label? }
//   body_image:     { url: string, alt? }                 // Cloudinary

import httpError from '../lib/httpError.js';

/**
 * Validates one module's `data` against the shape for its `moduleType`.
 * Returns the parsed data, or throws a 400-status error describing what's wrong.
 */
function validateModuleData(moduleType, data) {
  if (!isPlainObject(data)) {
    throw httpError(400, `${moduleType} module data must be an object`);
  }
  // each validator returns a fresh object with only the known fields, so
  // unexpected keys from the client never reach the DB
  switch (moduleType) {
    case 'text':
      return { body: requireText(data.body, 'text module body') };

    case 'checklist':
      return {
        items: requireItems(data.items, 'checklist', (item, label) => {
          if (typeof item.checked !== 'boolean') {
            throw httpError(400, `${label}.checked must be a boolean`);
          }
          return { id: requireText(item.id, `${label}.id`), text: requireText(item.text, `${label}.text`), checked: item.checked };
        }),
      };

    case 'numbered_list':
      return {
        items: requireItems(data.items, 'numbered_list', (item, label) => ({
          id: requireText(item.id, `${label}.id`),
          text: requireText(item.text, `${label}.text`),
        })),
      };

    case 'video':
      // YouTube video ids are always 11 characters from this set
      if (typeof data.video_id !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(data.video_id)) {
        throw httpError(400, 'video module video_id must be a YouTube video id');
      }
      return { video_id: data.video_id };

    case 'timer': {
      if (!Number.isInteger(data.hours) || data.hours < 0 || data.hours > 99) {
        throw httpError(400, 'timer module hours must be an integer from 0 to 99');
      }
      if (!Number.isInteger(data.minutes) || data.minutes < 0 || data.minutes > 59) {
        throw httpError(400, 'timer module minutes must be an integer from 0 to 59');
      }
      const timer = { hours: data.hours, minutes: data.minutes };
      if (data.label !== undefined) {
        timer.label = requireString(data.label, 'timer module label');
      }
      return timer;
    }

    case 'body_image': {
      const image = { url: requireHttpsUrl(data.url, 'body_image module url') };
      if (data.alt !== undefined) {
        image.alt = requireString(data.alt, 'body_image module alt');
      }
      return image;
    }

    default:
      // includes 'location', which is documented but not in the ModuleType enum yet
      throw httpError(400, `unknown moduleType '${moduleType}'`);
  }
}

/**
 * Validates a full module list for create/update and prepares it for Prisma.
 * - Run validateModuleData on each entry.
 * - Reject duplicate positions (would violate @@unique([postId, position])).
 * - If positions are omitted, assign them from array order (1, 2, 3, ...).
 * Returns `[{ moduleType, position, data }]` ready for a nested create.
 */
function prepareModules(modules) {
  if (!Array.isArray(modules)) {
    throw httpError(400, 'modules must be an array');
  }
  if (modules.length > MAX_MODULES) {
    throw httpError(400, `a post can have at most ${MAX_MODULES} modules`);
  }

  // positions are all-or-nothing: mixing given and missing positions would make
  // the assigned ones collide with the given ones in confusing ways
  const withPosition = modules.filter(m => m?.position !== undefined).length;
  if (withPosition !== 0 && withPosition !== modules.length) {
    throw httpError(400, 'give a position for every module or for none of them');
  }

  const seenPositions = new Set();
  return modules.map((module, index) => {
    if (!isPlainObject(module)) {
      throw httpError(400, `modules[${index}] must be an object`);
    }
    const { moduleType, data } = module;
    if (typeof moduleType !== 'string') {
      throw httpError(400, `modules[${index}].moduleType must be a string`);
    }

    // positions start at 1 when assigned from array order
    const position = module.position !== undefined ? module.position : index + 1;
    if (typeof position !== 'number' || !Number.isFinite(position)) {
      throw httpError(400, `modules[${index}].position must be a number`);
    }
    // would violate @@unique([postId, position]) on insert
    if (seenPositions.has(position)) {
      throw httpError(400, `duplicate module position ${position}`);
    }
    seenPositions.add(position);

    return { moduleType, position, data: validateModuleData(moduleType, data) };
  });
}

// --- helpers ------------------------------------------------------------------

const MAX_MODULES = 50;
const MAX_LIST_ITEMS = 100;

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireString(value, label) {
  if (typeof value !== 'string') {
    throw httpError(400, `${label} must be a string`);
  }
  return value;
}

/** A string that isn't blank. */
function requireText(value, label) {
  if (!requireString(value, label).trim()) {
    throw httpError(400, `${label} must not be empty`);
  }
  return value;
}

function requireHttpsUrl(value, label) {
  requireString(value, label);
  let url;
  try {
    url = new URL(value);
  } catch {
    throw httpError(400, `${label} must be a valid URL`);
  }
  if (url.protocol !== 'https:') {
    throw httpError(400, `${label} must be an https URL`);
  }
  return value;
}

/** Validates a non-empty list of item objects, mapping each through `parseItem`. */
function requireItems(items, moduleType, parseItem) {
  if (!Array.isArray(items) || items.length === 0) {
    throw httpError(400, `${moduleType} module items must be a non-empty array`);
  }
  if (items.length > MAX_LIST_ITEMS) {
    throw httpError(400, `${moduleType} module can have at most ${MAX_LIST_ITEMS} items`);
  }
  return items.map((item, i) => {
    const label = `${moduleType} module items[${i}]`;
    if (!isPlainObject(item)) {
      throw httpError(400, `${label} must be an object`);
    }
    return parseItem(item, label);
  });
}

export { validateModuleData, prepareModules };
