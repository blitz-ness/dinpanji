/**
 * On the web the pet is drawn with the browser's own SVG elements, which keeps
 * react-native-svg out of the web bundle. Only the props the pet uses are
 * supported: `rotation` with `origin` becomes a `transform`.
 */
import { createElement, type ReactNode } from 'react';

type Props = Record<string, unknown> & { children?: ReactNode };

function toDom(props: Props): Props {
  const { rotation, origin, ...rest } = props;
  if (typeof rotation === 'number') {
    const [x, y] = String(origin ?? '0, 0')
      .split(',')
      .map((v) => Number(v.trim()));
    rest.transform = `rotate(${rotation} ${x ?? 0} ${y ?? 0})`;
  }
  return rest;
}

const element = (tag: string) =>
  function SvgElement(props: Props) {
    return createElement(tag, toDom(props));
  };

export function Svg({ width, height, viewBox, preserveAspectRatio, children }: Props) {
  return createElement('svg', { width, height, viewBox, preserveAspectRatio, 'aria-hidden': true, focusable: false }, children);
}
export const Circle = element('circle');
export const Defs = element('defs');
export const LinearGradient = element('linearGradient');
export const Stop = element('stop');
export const Ellipse = element('ellipse');
export const G = element('g');
export const Line = element('line');
export const Path = element('path');
export const Rect = element('rect');
export const Text = element('text');
