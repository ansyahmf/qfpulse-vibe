import type { DetailedHTMLProps, HTMLAttributes } from 'react';

export interface ModelViewerAttributes
  extends DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> {
  src?: string;
  alt?: string;
  poster?: string;
  loading?: 'auto' | 'lazy' | 'eager';
  reveal?: 'auto' | 'manual';
  'camera-controls'?: boolean | '';
  'disable-zoom'?: boolean | '';
  'disable-pan'?: boolean | '';
  'disable-tap'?: boolean | '';
  'auto-rotate'?: boolean | '';
  'auto-rotate-delay'?: number | string;
  'rotation-per-second'?: string;
  'camera-orbit'?: string;
  'camera-target'?: string;
  'field-of-view'?: string;
  'min-camera-orbit'?: string;
  'max-camera-orbit'?: string;
  'shadow-intensity'?: number | string;
  'shadow-softness'?: number | string;
  exposure?: number | string;
  'tone-mapping'?: string;
  'environment-image'?: string;
  'interaction-prompt'?: 'auto' | 'none';
  'touch-action'?: 'pan-y' | 'pan-x' | 'none';
  ar?: boolean | '';
}

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'model-viewer': ModelViewerAttributes;
    }
  }
}
