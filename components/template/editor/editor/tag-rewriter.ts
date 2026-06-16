"use client";

export type TagRange = {
    from: number;
    to: number;
    isSelfClosing: boolean;
};

/**
 * Finds the starting and ending index of the opening/self-closing tag
 * in the source code, starting from the given AST node offset.
 */
export function getTagRange(source: string, offset: number): TagRange | null {
    if (offset < 0 || offset >= source.length) {
        return null;
    }

    let start = offset;
    // Align start to the nearest '<' tag indicator within 5 characters back/forward
    if (source[start] !== "<") {
        let found = false;
        for (let i = 0; i <= 5; i++) {
            if (source[start - i] === "<") {
                start = start - i;
                found = true;
                break;
            }
        }
        if (!found) {
            for (let i = 1; i <= 5; i++) {
                if (source[start + i] === "<") {
                    start = start + i;
                    found = true;
                    break;
                }
            }
        }
        if (!found) return null;
    }

    let index = start;
    let inDoubleQuote = false;
    let inSingleQuote = false;
    let isSelfClosing = false;

    while (index < source.length) {
        const char = source[index];

        // Track quotes to ignore '>' inside string literals
        if (char === '"' && source[index - 1] !== '\\') {
            inDoubleQuote = !inDoubleQuote;
        } else if (char === "'" && source[index - 1] !== '\\') {
            inSingleQuote = !inSingleQuote;
        } else if (!inDoubleQuote && !inSingleQuote) {
            if (char === '/' && source[index + 1] === '>') {
                isSelfClosing = true;
            } else if (char === '>') {
                return {
                    from: start,
                    to: index + 1,
                    isSelfClosing: isSelfClosing || source[index - 1] === "/",
                };
            }
        }
        index++;
    }

    return null;
}

/**
 * Serializes a tag name and its attributes record back into a valid DSL string.
 */
export function rebuildTag(
    type: string,
    attrs: Record<string, string | true>,
    isSelfClosing: boolean
): string {
    let tag = `<${type}`;

    for (const [key, val] of Object.entries(attrs)) {
        if (val === true) {
            tag += ` ${key}`;
        } else if (typeof val === "string" && val.trim() !== "") {
            // Escape any unescaped quotes in the attribute value
            const escapedVal = val.replace(/"/g, '&quot;');
            tag += ` ${key}="${escapedVal}"`;
        }
    }

    if (isSelfClosing) {
        tag += " />";
    } else {
        tag += ">";
    }

    return tag;
}
