"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.interpolate = interpolate;
exports.interpolateObject = interpolateObject;
function getNestedValue(obj, path) {
    if (obj === null || obj === undefined)
        return undefined;
    // Split path by dots and brackets. E.g., "items[0].name" -> ["items", "0", "name"]
    const keys = path.split(/[.\[\]]+/).filter(Boolean);
    let value = obj;
    for (const key of keys) {
        if (value === null || value === undefined) {
            return undefined;
        }
        // If the key is numeric, parse as integer index
        if (/^\d+$/.test(key)) {
            const index = parseInt(key, 10);
            value = value[index];
        }
        else {
            value = value[key];
        }
    }
    return value;
}
function interpolate(template, context) {
    if (typeof template !== 'string')
        return template;
    return template.replace(/\{\{([^}]+)\}\}/g, (match, path) => {
        const value = getNestedValue(context, path.trim());
        return value !== undefined ? String(value) : '';
    });
}
function interpolateObject(obj, context) {
    if (typeof obj === 'string') {
        // If the entire string is just one placeholder, return the actual object rather than stringifying it
        // E.g., target = "{{nodes.FetchItems.output.data.items}}" should return the actual array, not a string
        const match = obj.match(/^\{\{([^}]+)\}\}$/);
        if (match) {
            return getNestedValue(context, match[1].trim());
        }
        return interpolate(obj, context);
    }
    if (Array.isArray(obj)) {
        return obj.map(item => interpolateObject(item, context));
    }
    if (obj !== null && typeof obj === 'object') {
        const result = {};
        for (const key of Object.keys(obj)) {
            result[key] = interpolateObject(obj[key], context);
        }
        return result;
    }
    return obj;
}
