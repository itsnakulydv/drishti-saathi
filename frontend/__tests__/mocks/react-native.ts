export const Platform = {
  OS: 'android' as 'android' | 'ios' | 'web',
  select<T>(specifics: { android?: T; ios?: T; web?: T; default?: T }): T | undefined {
    return specifics[this.OS] ?? specifics.default;
  },
};

export const AccessibilityInfo = {
  announceForAccessibility: jest.fn(),
};
