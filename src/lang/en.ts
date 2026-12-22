// Shape of all translatable UI strings in the widget.
export interface LangPack {
  panelTitle: string;
  panelAriaLabel: string;
  btnAriaLabel: string;
  closeBtnAriaLabel: string;
  langSelectAriaLabel: string;
  profileActive: string;
  sectionVision: string;
  sectionReading: string;
  sectionNavigation: string;
  profilesTitle: string;
  profilesSubtitle: string;
  resetAll: string;
  textSizeDecrease: string;
  textSizeIncrease: string;
  tileOff: string;
  tileOn: string;
  tileLevel: string;
  saturationLevels: Record<'off' | 'low' | 'high', string>;
  noImageAlt: string;
  decorativeImage: string;
  controls: Record<string, string>;
  profileData: Record<string, { label: string; description: string }>;
}

// English is the complete reference pack and the fallback for missing translations.
export const BASE: LangPack = {
  panelTitle: 'Accessibility',
  panelAriaLabel: 'Accessibility panel',
  btnAriaLabel: 'Accessibility options',
  closeBtnAriaLabel: 'Close panel',
  langSelectAriaLabel: 'Language',
  profileActive: 'Active',
  sectionVision: 'Vision',
  sectionReading: 'Reading',
  sectionNavigation: 'Navigation',
  profilesTitle: 'Profiles',
  profilesSubtitle: 'Profiles (Experimental)',
  resetAll: 'Reset All',
  textSizeDecrease: 'Decrease text size',
  textSizeIncrease: 'Increase text size',
  tileOff: 'Off',
  tileOn: 'On',
  tileLevel: 'Nv',
  saturationLevels: {
    off: 'Off',
    low: 'Low',
    high: 'High',
  },
  noImageAlt: '[Image without description]',
  decorativeImage: '[Decorative image]',
  controls: {
    contrast: 'High Contrast',
    textSize: 'Enlarge Text',
    spacing: 'Spacing',
    readingGuide: 'Reading Guide',
    animations: 'Pause Animations',
    largeCursor: 'Large Cursor',
    monochrome: 'Monochrome',
    darkContrast: 'Dark Contrast',
    saturation: 'Saturation',
    dyslexiaFont: 'Dyslexia Font',
    highlightLinks: 'Highlight Links',
    highlightTitles: 'Highlight Titles',
    superFocus: 'Super Focus',
    hideImages: 'Describe Images',
  },
  profileData: {
    seizure: { label: 'Seizure (Experimental)', description: 'Pauses CSS animations + low saturation' },
    lowVision: { label: 'Low Vision (Experimental)', description: 'High contrast + larger text' },
    adhd: { label: 'ADHD (Experimental)', description: 'Super focus + pause animations' },
    dyslexia: { label: 'Dyslexia (Experimental)', description: 'Dyslexia font + text spacing' },
  },
};
