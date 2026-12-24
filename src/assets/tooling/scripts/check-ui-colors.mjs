/**
 * UI Colors: resolves the value of a role, reads it as a color and measures the
 * contrast between two.
 */

const MAX_REFERENCE_DEPTH = 8;
const NAMED_COLORS = { white: [1, 1, 1], black: [0, 0, 0] };
const CHANNEL_TRIPLE = /^[\d.]+(?:deg)?\s+[\d.]+%\s+[\d.]+%$/;

function resolveRole(roles, theme, role) {
  const value = readRoleValue(roles, theme, role);
  const color =
    value === undefined
      ? null
      : parseColor(expandReferences(roles, theme, value));

  return color;
}

function readRoleValue(roles, theme, role) {
  const darkValue = theme === "dark" ? roles.dark.get(role) : undefined;
  const roleValue = darkValue ?? roles.light.get(role);
  return roleValue;
}

function expandReferences(roles, theme, value, depth = 0) {
  if (depth > MAX_REFERENCE_DEPTH || !value.includes("var(")) {
    return value;
  }

  const expandedValue = value.replace(
    /var\(\s*--([\w-]+)\s*(?:,\s*([^()]*))?\)/g,
    (reference, name, fallback) =>
      readRoleValue(roles, theme, name.replace(/^color-/, "")) ??
      fallback ??
      "unresolved",
  );

  const resolvedValue = expandReferences(
    roles,
    theme,
    expandedValue,
    depth + 1,
  );

  return resolvedValue;
}

/**
 * Returns linear-light sRGB channels, or `null` for a value this script does
 * not compute: a gradient, `color-mix()`, a relative color, or a translucent
 * color, whose result depends on what sits behind it.
 */
function parseColor(value) {
  const colorText = value.trim().toLowerCase();

  if (Object.hasOwn(NAMED_COLORS, colorText)) {
    const namedColor = NAMED_COLORS[colorText];
    return namedColor;
  }

  if (colorText.startsWith("#")) {
    const hexColor = parseHex(colorText.slice(1));
    return hexColor;
  }

  if (CHANNEL_TRIPLE.test(colorText)) {
    const tripleColor = parseFunction("hsl", colorText);
    return tripleColor;
  }

  const call = colorText.match(/^(oklch|hsla?|rgba?)\(([^()]*)\)$/);
  const color =
    call === null ? null : parseFunction(call[1].replace(/a$/, ""), call[2]);

  return color;

  function parseHex(digits) {
    const isShort = digits.length === 3 || digits.length === 4;
    const fullDigits = isShort
      ? [...digits].map((digit) => digit + digit).join("")
      : digits;

    const isOpaque = fullDigits.length === 6 || fullDigits.endsWith("ff");

    if (!/^(?:[\da-f]{6}|[\da-f]{8})$/.test(fullDigits) || !isOpaque) {
      const notOpaque = null;
      return notOpaque;
    }

    const channels = [0, 2, 4].map(
      (start) => parseInt(fullDigits.slice(start, start + 2), 16) / 255,
    );

    const linearChannels = channels.map(toLinear);
    return linearChannels;
  }

  function parseFunction(space, argumentText) {
    const [channelText, alphaText = "1"] = argumentText.split("/");
    const parts = channelText.trim().split(/[\s,]+/);
    const alpha = parts.length === 4 ? parts.pop() : alphaText.trim();
    const numbers = parts.map((part) =>
      part === "none" ? 0 : parseFloat(part),
    );

    const isOpaque = alpha === "100%" || Number(alpha) === 1;
    const isComplete = numbers.length === 3 && numbers.every(Number.isFinite);

    if (
      !isOpaque ||
      !isComplete ||
      /[a-z]/.test(parts.join("").replace(/deg|none/g, ""))
    ) {
      const notComputable = null;
      return notComputable;
    }

    const convert = { oklch: convertOklch, hsl: convertHsl, rgb: convertRgb }[
      space
    ];

    const color = convert(numbers, parts);
    return color;
  }

  function convertRgb(numbers, parts) {
    const channels = numbers.map((number, position) =>
      parts[position].endsWith("%") ? number / 100 : number / 255,
    );

    const linearChannels = channels.map(toLinear);
    return linearChannels;
  }

  function convertHsl([hue, saturationPercent, lightnessPercent]) {
    const saturation = saturationPercent / 100;
    const lightness = lightnessPercent / 100;
    const amplitude = saturation * Math.min(lightness, 1 - lightness);
    const readChannel = (offset) => {
      const position = (offset + hue / 30) % 12;
      const channel =
        lightness -
        amplitude * Math.max(-1, Math.min(position - 3, 9 - position, 1));

      return channel;
    };

    const linearChannels = [0, 8, 4].map(readChannel).map(toLinear);
    return linearChannels;
  }

  // why: the matrices are Björn Ottosson's OKLab to linear sRGB, the ones the
  // CSS Color specification uses. Channels outside the gamut are clipped.
  function convertOklch(numbers, parts) {
    const lightness = parts[0].endsWith("%") ? numbers[0] / 100 : numbers[0];
    const chroma = parts[1].endsWith("%")
      ? (numbers[1] / 100) * 0.4
      : numbers[1];

    const hue = (numbers[2] * Math.PI) / 180;
    const greenRed = chroma * Math.cos(hue);
    const blueYellow = chroma * Math.sin(hue);

    const long =
      (lightness + 0.3963377774 * greenRed + 0.2158037573 * blueYellow) ** 3;

    const medium =
      (lightness - 0.1055613458 * greenRed - 0.0638541728 * blueYellow) ** 3;

    const short =
      (lightness - 0.0894841775 * greenRed - 1.291485548 * blueYellow) ** 3;

    const channels = [
      4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
      -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
      -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
    ];

    const clippedChannels = channels.map((channel) =>
      Math.min(1, Math.max(0, channel)),
    );

    return clippedChannels;
  }

  function toLinear(channel) {
    const linearChannel =
      channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;

    return linearChannel;
  }
}

function computeContrast(firstColor, secondColor) {
  const luminances = [firstColor, secondColor].map(
    ([red, green, blue]) => 0.2126 * red + 0.7152 * green + 0.0722 * blue,
  );

  const contrast =
    (Math.max(...luminances) + 0.05) / (Math.min(...luminances) + 0.05);

  return contrast;
}

export const UiColors = {
  resolveRole,
  expandReferences,
  parseColor,
  computeContrast,
};
