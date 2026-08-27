export const normalizeDigits = (value: string = ''): string =>
  String(value)
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

export const onlyDigits = (value: string = '', max?: number): string => {
  const digits = normalizeDigits(value).replace(/\D/g, '');
  return typeof max === 'number' ? digits.slice(0, max) : digits;
};
