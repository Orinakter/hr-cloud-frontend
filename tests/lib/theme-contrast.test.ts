import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

type Tokens = Record<string, string>;

const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");

function extractBlock(source: string, selector: RegExp): string {
  const match = selector.exec(source);
  if (!match?.[1]) {
    throw new Error(`Could not find CSS block for ${selector}`);
  }
  return match[1];
}

function parseTokens(block: string): Tokens {
  const tokens: Tokens = {};
  const clean = block.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const match of clean.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    const name = match[1];
    const value = match[2]?.trim();
    if (name && value) {
      tokens[name] = value;
    }
  }
  return tokens;
}

function parseColor(value: string): Rgba {
  const trimmed = value.trim();
  const hexMatch = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(trimmed);
  if (hexMatch?.[1]) {
    const hex =
      hexMatch[1].length === 3
        ? hexMatch[1]
            .split("")
            .map((char) => `${char}${char}`)
            .join("")
        : hexMatch[1];
    return {
      r: Number.parseInt(hex.slice(0, 2), 16),
      g: Number.parseInt(hex.slice(2, 4), 16),
      b: Number.parseInt(hex.slice(4, 6), 16),
      a: 1,
    };
  }

  const rgbaMatch = /^rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)(?:\s*,\s*([0-9.]+))?\s*\)$/i.exec(
    trimmed,
  );
  if (rgbaMatch) {
    return {
      r: Number(rgbaMatch[1]),
      g: Number(rgbaMatch[2]),
      b: Number(rgbaMatch[3]),
      a: rgbaMatch[4] === undefined ? 1 : Number(rgbaMatch[4]),
    };
  }

  throw new Error(`Unsupported color value: ${value}`);
}

function blend(foreground: Rgba, background: Rgba): Rgba {
  return {
    r: foreground.r * foreground.a + background.r * (1 - foreground.a),
    g: foreground.g * foreground.a + background.g * (1 - foreground.a),
    b: foreground.b * foreground.a + background.b * (1 - foreground.a),
    a: 1,
  };
}

function relativeLuminance(color: Rgba): number {
  const linear = (channel: number) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(color.r) + 0.7152 * linear(color.g) + 0.0722 * linear(color.b);
}

function contrast(foreground: Rgba, background: Rgba): number {
  const lighter = Math.max(relativeLuminance(foreground), relativeLuminance(background));
  const darker = Math.min(relativeLuminance(foreground), relativeLuminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

function tokenColor(tokens: Tokens, name: string): Rgba {
  const value = tokens[name];
  if (!value) {
    throw new Error(`Missing design token --${name}`);
  }
  return parseColor(value);
}

function expectContrast(
  foreground: Rgba,
  background: Rgba,
  minimum: number,
  label: string,
): void {
  const ratio = contrast(foreground, background);
  expect(ratio, `${label} contrast was ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(minimum);
}

function expectTokenPair(
  tokens: Tokens,
  foregroundName: string,
  backgroundName: string,
  minimum: number,
  label: string,
  backdropName = "background",
): void {
  const backdrop = tokenColor(tokens, backdropName);
  const backgroundRaw = tokenColor(tokens, backgroundName);
  const background = backgroundRaw.a < 1 ? blend(backgroundRaw, backdrop) : backgroundRaw;
  const foregroundRaw = tokenColor(tokens, foregroundName);
  const foreground = foregroundRaw.a < 1 ? blend(foregroundRaw, background) : foregroundRaw;
  expectContrast(foreground, background, minimum, label);
}

const rootTokens = parseTokens(extractBlock(css, /:root\s*\{([\s\S]*?)\n\}/));
const darkBlock = parseTokens(extractBlock(css, /\.dark\s*\{([\s\S]*?)\n\}/));
const themes: ReadonlyArray<[string, Tokens]> = [
  ["light", rootTokens],
  ["dark", { ...rootTokens, ...darkBlock }],
];

describe("theme contrast", () => {
  it.each(themes)("%s theme keeps body and muted text above 4.5:1", (_theme, tokens) => {
    for (const surface of ["background", "card", "surface-secondary"]) {
      for (const foreground of ["foreground", "muted-foreground", "subtle-foreground"]) {
        expectTokenPair(
          tokens,
          foreground,
          surface,
          4.5,
          `${foreground} on ${surface}`,
        );
      }
    }
    expectTokenPair(tokens, "sidebar-foreground", "sidebar", 4.5, "sidebar foreground");
    expectTokenPair(tokens, "sidebar-muted", "sidebar", 4.5, "sidebar muted text");
  });

  it.each(themes)("%s theme keeps interactive and brand accents above thresholds", (_theme, tokens) => {
    for (const surface of ["background", "card", "surface-secondary"]) {
      expectTokenPair(tokens, "primary", surface, 4.5, `primary on ${surface}`);
      expectTokenPair(tokens, "brand-teal-ink", surface, 4.5, `brand teal ink on ${surface}`);
      expectTokenPair(tokens, "ring", surface, 3, `focus ring on ${surface}`);
    }

    expectTokenPair(tokens, "primary", "primary-soft", 4.5, "primary on primary-soft");
    expectTokenPair(tokens, "primary-foreground", "primary", 4.5, "primary button");
    expectTokenPair(tokens, "primary-foreground", "primary-hover", 4.5, "primary button hover");

    const card = tokenColor(tokens, "card");
    const tealTint = blend(
      { ...tokenColor(tokens, "brand-teal"), a: _theme === "dark" ? 0.2 : 0.12 },
      card,
    );
    expectContrast(
      tokenColor(tokens, "brand-teal-ink"),
      tealTint,
      4.5,
      `${_theme} brand teal ink on tinted badge surface`,
    );
    expectContrast(
      parseColor("#ffffff"),
      tokenColor(tokens, "brand-teal-strong"),
      4.5,
      `${_theme} white text on brand teal strong`,
    );
  });

  it.each(themes)("%s theme keeps semantic status pairs readable", (_theme, tokens) => {
    for (const status of ["success", "warning", "danger", "info"]) {
      expectTokenPair(
        tokens,
        `${status}-foreground`,
        status,
        4.5,
        `${status} solid foreground`,
      );
      expectTokenPair(tokens, `${status}-strong`, "card", 4.5, `${status} strong on card`);
      expectTokenPair(
        tokens,
        `${status}-strong`,
        "surface-secondary",
        4.5,
        `${status} strong on secondary`,
      );
      expectTokenPair(
        tokens,
        `${status}-strong`,
        `${status}-subtle`,
        4.5,
        `${status} strong on subtle surface`,
        "card",
      );
    }
  });
});
