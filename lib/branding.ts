export type Brand = {
  name: string;
  slug: string | null;
  logoUrl: string | null;
  color: string; // #RRGGBB
  onColor: string; // cor de texto legível sobre `color`
  appUrl: string | null;
};

export const DEFAULT_BRAND_COLOR = "#f5a800";

export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export function normalizeHex(value: string | null | undefined) {
  return value && HEX_COLOR.test(value) ? value.toLowerCase() : DEFAULT_BRAND_COLOR;
}

// Luminância relativa (WCAG) para escolher texto escuro/claro sobre a cor da marca.
export function onColorFor(hex: string) {
  const channel = (offset: number) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  return luminance > 0.4 ? "#2b2926" : "#ffffff";
}

export const PLATFORM_BRAND: Brand = {
  name: "Sinapse Charge",
  slug: null,
  logoUrl: null,
  color: DEFAULT_BRAND_COLOR,
  onColor: onColorFor(DEFAULT_BRAND_COLOR),
  appUrl: null,
};

type CompanyBrandInput = {
  name: string;
  slug: string;
  brandName: string | null;
  logoUrl: string | null;
  primaryColor: string;
  appUrl: string | null;
};

export function brandFromCompany(company: CompanyBrandInput | null): Brand {
  if (!company) return PLATFORM_BRAND;
  const color = normalizeHex(company.primaryColor);
  return {
    name: company.brandName?.trim() || company.name,
    slug: company.slug,
    logoUrl: company.logoUrl,
    color,
    onColor: onColorFor(color),
    appUrl: company.appUrl,
  };
}

/** Só aceita http(s). Evita `javascript:` e `data:` em logo/link vindos de formulário. */
export function safeHttpUrl(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}
