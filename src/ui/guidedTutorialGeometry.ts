export interface GuidedTutorialSize {
  width: number;
  height: number;
}

export interface GuidedTutorialRect extends GuidedTutorialSize {
  left: number;
  top: number;
}

export interface GuidedTutorialGeometry {
  mode: "adjacent" | "bottom-sheet" | "fallback";
  spotlight: GuidedTutorialRect | null;
  mask: GuidedTutorialRect[];
  card: GuidedTutorialRect;
}

export function calculateGuidedTutorialGeometry({
  viewport,
  target,
  card,
}: {
  viewport: GuidedTutorialSize;
  target: GuidedTutorialRect | null;
  card: GuidedTutorialSize;
}): GuidedTutorialGeometry {
  const margin = viewport.width <= 640 ? 12 : 16;
  const cardWidth = Math.min(card.width, Math.max(0, viewport.width - margin * 2));
  const cardHeight = Math.min(card.height, Math.max(0, viewport.height - margin * 2));

  if (!target) {
    return {
      mode: "fallback",
      spotlight: null,
      mask: [{ left: 0, top: 0, width: viewport.width, height: viewport.height }],
      card: {
        left: Math.max(0, (viewport.width - cardWidth) / 2),
        top: Math.max(0, (viewport.height - cardHeight) / 2),
        width: cardWidth,
        height: cardHeight,
      },
    };
  }

  const padding = 8;
  const left = clamp(target.left - padding, 0, viewport.width);
  const top = clamp(target.top - padding, 0, viewport.height);
  const right = clamp(target.left + target.width + padding, 0, viewport.width);
  const bottom = clamp(target.top + target.height + padding, 0, viewport.height);
  const spotlight = { left, top, width: right - left, height: bottom - top };
  const mask = [
    { left: 0, top: 0, width: viewport.width, height: top },
    { left: 0, top, width: left, height: spotlight.height },
    { left: right, top, width: viewport.width - right, height: spotlight.height },
    { left: 0, top: bottom, width: viewport.width, height: viewport.height - bottom },
  ];

  if (viewport.width <= 640) {
    return {
      mode: "bottom-sheet",
      spotlight,
      mask,
      card: {
        left: margin,
        top: Math.max(margin, viewport.height - cardHeight - margin),
        width: cardWidth,
        height: cardHeight,
      },
    };
  }

  const gap = 16;
  const rightCandidate = right + gap;
  const leftCandidate = left - gap - cardWidth;
  const fitsRight = rightCandidate + cardWidth <= viewport.width - margin;
  const fitsLeft = leftCandidate >= margin;
  const fitsBelow = bottom + gap + cardHeight <= viewport.height - margin;
  const fitsAbove = top - gap - cardHeight >= margin;
  const cardLeft = fitsRight
    ? rightCandidate
    : fitsLeft
      ? leftCandidate
      : clamp(
          left + (spotlight.width - cardWidth) / 2,
          margin,
          viewport.width - margin - cardWidth,
        );
  const cardTop = fitsRight || fitsLeft
    ? clamp(top, margin, viewport.height - margin - cardHeight)
    : fitsBelow
      ? bottom + gap
      : fitsAbove
        ? top - gap - cardHeight
        : clamp((viewport.height - cardHeight) / 2, margin, viewport.height - margin - cardHeight);

  return {
    mode: "adjacent",
    spotlight,
    mask,
    card: {
      left: cardLeft,
      top: cardTop,
      width: cardWidth,
      height: cardHeight,
    },
  };
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}
