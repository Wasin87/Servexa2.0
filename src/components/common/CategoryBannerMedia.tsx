import React, { useState } from 'react';
import {
  heroDarkBanner,
  serviceAcElectricalBanner,
  servicePlumbingHomeBanner,
  catApplianceRepairBanner,
  catCarpentryBanner,
  catCctvSecurityBanner,
  catComputerRepairBanner,
  catGeneratorIpsBanner,
  catHomeCleaningBanner,
} from '../../assets/serviceBanners';
import { ServiceCategory } from '../../types';

export const PHOTO_CATEGORY_BANNERS: Record<string, string> = {
  electrical: heroDarkBanner,
  plumbing: servicePlumbingHomeBanner,
  ac_repair: serviceAcElectricalBanner,
  appliance_repair: catApplianceRepairBanner,
  carpentry: catCarpentryBanner,
  cctv_installation: catCctvSecurityBanner,
  computer_repair: catComputerRepairBanner,
  generator_service: catGeneratorIpsBanner,
  home_cleaning: catHomeCleaningBanner,
};

function buildCategorySvgArtwork(catId: string): string {
  const scenes: Record<string, string> = {
    refrigerator: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#0f172a"/>
            <stop offset="100%" stop-color="#0e7490"/>
          </linearGradient>
          <linearGradient id="fridge" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#f8fafc"/>
            <stop offset="100%" stop-color="#cbd5e1"/>
          </linearGradient>
        </defs>
        <rect width="400" height="300" fill="url(#bg)"/>
        <circle cx="320" cy="60" r="90" fill="#38bdf8" opacity="0.16"/>
        <circle cx="70" cy="240" r="70" fill="#FA4D00" opacity="0.18"/>
        <rect x="40" y="235" width="320" height="65" fill="#09090b" opacity="0.35"/>
        <rect x="132" y="34" width="136" height="222" rx="14" fill="url(#fridge)" stroke="#94a3b8" stroke-width="3"/>
        <line x1="132" y1="112" x2="268" y2="112" stroke="#64748b" stroke-width="3"/>
        <rect x="242" y="58" width="8" height="36" rx="4" fill="#475569"/>
        <rect x="242" y="132" width="8" height="62" rx="4" fill="#475569"/>
        <rect x="150" y="54" width="52" height="34" rx="6" fill="#0f172a"/>
        <text x="176" y="76" fill="#38bdf8" font-family="sans-serif" font-size="14" font-weight="bold" text-anchor="middle">-18°C</text>
        <path d="M92 92 L92 128 M76 110 L108 110 M81 99 L103 121 M103 99 L81 121" stroke="#bae6fd" stroke-width="3" stroke-linecap="round"/>
        <path d="M308 138 L308 166 M294 152 L322 152 M298 142 L318 162 M318 142 L298 162" stroke="#bae6fd" stroke-width="2.5" stroke-linecap="round"/>
      </svg>`,
    washing_machine: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#18181b"/>
            <stop offset="100%" stop-color="#1d4ed8"/>
          </linearGradient>
        </defs>
        <rect width="400" height="300" fill="url(#bg)"/>
        <circle cx="330" cy="70" r="85" fill="#60a5fa" opacity="0.16"/>
        <rect x="115" y="32" width="170" height="232" rx="16" fill="#f4f4f5" stroke="#a1a1aa" stroke-width="3"/>
        <rect x="115" y="32" width="170" height="44" rx="14" fill="#e4e4e7"/>
        <circle cx="242" cy="54" r="10" fill="#FA4D00"/>
        <rect x="134" y="47" width="44" height="14" rx="4" fill="#3f3f46"/>
        <circle cx="200" cy="166" r="58" fill="#18181b" stroke="#71717a" stroke-width="7"/>
        <circle cx="200" cy="166" r="44" fill="#0c4a6e"/>
        <path d="M160 170 Q180 152 200 170 T240 170 L240 206 A44 44 0 0 1 160 206 Z" fill="#38bdf8" opacity="0.85"/>
        <circle cx="185" cy="150" r="5" fill="#e0f2fe" opacity="0.8"/>
        <circle cx="212" cy="144" r="4" fill="#e0f2fe" opacity="0.7"/>
      </svg>`,
    locksmith: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#18181b"/>
            <stop offset="100%" stop-color="#451a03"/>
          </linearGradient>
          <linearGradient id="brass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fde68a"/>
            <stop offset="100%" stop-color="#d97706"/>
          </linearGradient>
        </defs>
        <rect width="400" height="300" fill="url(#bg)"/>
        <rect x="75" y="16" width="250" height="284" fill="#27272a" stroke="#3f3f46" stroke-width="3"/>
        <rect x="148" y="42" width="104" height="206" rx="18" fill="#09090b" stroke="#52525b" stroke-width="3"/>
        <rect x="166" y="64" width="68" height="72" rx="10" fill="#18181b" stroke="#3f3f46" stroke-width="2"/>
        <circle cx="182" cy="80" r="4" fill="#FA4D00"/><circle cx="200" cy="80" r="4" fill="#e4e4e7"/><circle cx="218" cy="80" r="4" fill="#e4e4e7"/>
        <circle cx="182" cy="98" r="4" fill="#e4e4e7"/><circle cx="200" cy="98" r="4" fill="#FA4D00"/><circle cx="218" cy="98" r="4" fill="#e4e4e7"/>
        <circle cx="182" cy="116" r="4" fill="#e4e4e7"/><circle cx="200" cy="116" r="4" fill="#e4e4e7"/><circle cx="218" cy="116" r="4" fill="#22c55e"/>
        <rect x="170" y="164" width="96" height="18" rx="9" fill="url(#brass)"/>
        <circle cx="180" cy="173" r="14" fill="url(#brass)"/>
        <circle cx="200" cy="216" r="14" fill="url(#brass)"/>
        <rect x="197" y="210" width="6" height="13" rx="2" fill="#18181b"/>
      </svg>`,
    painting: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fff7ed"/>
            <stop offset="100%" stop-color="#fed7aa"/>
          </linearGradient>
        </defs>
        <rect width="400" height="300" fill="url(#bg)"/>
        <rect x="0" y="0" width="190" height="300" fill="#FA4D00" opacity="0.9"/>
        <rect x="190" y="0" width="70" height="300" fill="#fb923c" opacity="0.45"/>
        <rect x="128" y="64" width="134" height="44" rx="10" fill="#f4f4f5" stroke="#27272a" stroke-width="3"/>
        <rect x="128" y="64" width="134" height="18" rx="8" fill="#FA4D00"/>
        <path d="M262 86 H286 V128 L200 156 V246" fill="none" stroke="#18181b" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="188" y="200" width="24" height="62" rx="10" fill="#18181b"/>
        <circle cx="326" cy="222" r="34" fill="#ffffff" stroke="#e4e4e7" stroke-width="2"/>
        <circle cx="326" cy="222" r="24" fill="#0ea5e9"/>
      </svg>`,
    internet_wifi: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#09090b"/>
            <stop offset="100%" stop-color="#1e293b"/>
          </linearGradient>
        </defs>
        <rect width="400" height="300" fill="url(#bg)"/>
        <path d="M120 120 A110 110 0 0 1 280 120" fill="none" stroke="#FA4D00" stroke-width="6" stroke-linecap="round" opacity="0.45"/>
        <path d="M148 142 A72 72 0 0 1 252 142" fill="none" stroke="#fb923c" stroke-width="6" stroke-linecap="round" opacity="0.75"/>
        <path d="M174 164 A38 38 0 0 1 226 164" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>
        <rect x="134" y="132" width="12" height="72" rx="6" fill="#52525b"/>
        <rect x="254" y="132" width="12" height="72" rx="6" fill="#52525b"/>
        <rect x="104" y="196" width="192" height="44" rx="12" fill="#f4f4f5" stroke="#a1a1aa" stroke-width="2"/>
        <circle cx="142" cy="218" r="5" fill="#22c55e"/>
        <circle cx="164" cy="218" r="5" fill="#FA4D00"/>
        <circle cx="186" cy="218" r="5" fill="#38bdf8"/>
        <rect x="220" y="213" width="52" height="10" rx="5" fill="#d4d4d8"/>
      </svg>`,
    mechanic: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#18181b"/>
            <stop offset="100%" stop-color="#3f3f46"/>
          </linearGradient>
        </defs>
        <rect width="400" height="300" fill="url(#bg)"/>
        <circle cx="200" cy="150" r="88" fill="#09090b" stroke="#52525b" stroke-width="18"/>
        <circle cx="200" cy="150" r="56" fill="#27272a" stroke="#a1a1aa" stroke-width="4"/>
        <circle cx="200" cy="150" r="18" fill="#FA4D00"/>
        <line x1="200" y1="94" x2="200" y2="206" stroke="#d4d4d8" stroke-width="6"/>
        <line x1="144" y1="150" x2="256" y2="150" stroke="#d4d4d8" stroke-width="6"/>
        <path d="M96 226 L304 74" stroke="#FA4D00" stroke-width="14" stroke-linecap="round"/>
        <circle cx="96" cy="226" r="18" fill="#f4f4f5"/>
        <circle cx="304" cy="74" r="18" fill="#f4f4f5"/>
      </svg>`,
    gardening: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#064e3b"/>
            <stop offset="100%" stop-color="#15803d"/>
          </linearGradient>
        </defs>
        <rect width="400" height="300" fill="url(#bg)"/>
        <circle cx="310" cy="64" r="44" fill="#fde047" opacity="0.85"/>
        <rect x="0" y="216" width="400" height="84" fill="#14532d"/>
        <path d="M200 220 C200 130 130 120 110 70 C165 75 198 110 200 160 C202 110 235 75 290 70 C270 120 200 130 200 220 Z" fill="#4ade80"/>
        <rect x="148" y="206" width="104" height="58" rx="8" fill="#c2410c"/>
        <rect x="138" y="196" width="124" height="16" rx="5" fill="#ea580c"/>
      </svg>`,
    masonry: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#292524"/>
            <stop offset="100%" stop-color="#57534e"/>
          </linearGradient>
        </defs>
        <rect width="400" height="300" fill="url(#bg)"/>
        <rect x="44" y="72" width="144" height="46" rx="4" fill="#c2410c"/>
        <rect x="200" y="72" width="144" height="46" rx="4" fill="#ea580c"/>
        <rect x="110" y="128" width="144" height="46" rx="4" fill="#b45309"/>
        <rect x="266" y="128" width="90" height="46" rx="4" fill="#d97706"/>
        <rect x="44" y="184" width="180" height="46" rx="4" fill="#9a3412"/>
        <rect x="236" y="184" width="120" height="46" rx="4" fill="#c2410c"/>
        <polygon points="150,242 230,178 260,214" fill="#e4e4e7"/>
        <line x1="245" y1="196" x2="310" y2="146" stroke="#FA4D00" stroke-width="10" stroke-linecap="round"/>
      </svg>`,
    tv_repair: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
        <rect width="400" height="300" fill="#09090b"/>
        <rect x="52" y="42" width="296" height="176" rx="12" fill="#18181b" stroke="#52525b" stroke-width="5"/>
        <rect x="64" y="54" width="272" height="152" rx="6" fill="#0f172a"/>
        <rect x="88" y="72" width="44" height="116" fill="#FA4D00" opacity="0.85"/>
        <rect x="142" y="72" width="44" height="116" fill="#38bdf8" opacity="0.85"/>
        <rect x="196" y="72" width="44" height="116" fill="#22c55e" opacity="0.85"/>
        <rect x="250" y="72" width="44" height="116" fill="#facc15" opacity="0.85"/>
        <rect x="184" y="218" width="32" height="24" fill="#52525b"/>
        <rect x="142" y="242" width="116" height="10" rx="5" fill="#71717a"/>
      </svg>`,
    mobile_repair: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
        <rect width="400" height="300" fill="#18181b"/>
        <rect x="60" y="40" width="280" height="220" rx="16" fill="#0c4a6e" opacity="0.45"/>
        <rect x="140" y="28" width="120" height="244" rx="22" fill="#09090b" stroke="#a1a1aa" stroke-width="4"/>
        <rect x="152" y="46" width="96" height="206" rx="12" fill="#1e293b"/>
        <rect x="168" y="76" width="64" height="84" rx="8" fill="#0f172a" stroke="#FA4D00" stroke-width="3"/>
        <circle cx="200" cy="118" r="14" fill="#FA4D00" opacity="0.85"/>
        <rect x="168" y="178" width="64" height="44" rx="6" fill="#334155"/>
      </svg>`,
    moving_transport: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
        <rect width="400" height="300" fill="#18181b"/>
        <rect x="0" y="216" width="400" height="84" fill="#27272a"/>
        <rect x="52" y="84" width="196" height="122" rx="10" fill="#FA4D00"/>
        <path d="M248 118 H314 L348 162 V206 H248 Z" fill="#f4f4f5"/>
        <polygon points="262,130 306,130 330,160 262,160" fill="#0f172a"/>
        <circle cx="112" cy="214" r="28" fill="#09090b" stroke="#e4e4e7" stroke-width="6"/>
        <circle cx="302" cy="214" r="28" fill="#09090b" stroke="#e4e4e7" stroke-width="6"/>
      </svg>`,
    other_services: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#18181b"/>
            <stop offset="100%" stop-color="#27272a"/>
          </linearGradient>
        </defs>
        <rect width="400" height="300" fill="url(#bg)"/>
        <rect x="44" y="42" width="312" height="216" rx="18" fill="#09090b" stroke="#3f3f46" stroke-width="3"/>
        <rect x="88" y="88" width="224" height="126" rx="14" fill="#FA4D00"/>
        <rect x="156" y="64" width="88" height="32" rx="8" fill="none" stroke="#f4f4f5" stroke-width="8"/>
        <rect x="88" y="138" width="224" height="16" fill="#18181b"/>
        <rect x="184" y="126" width="32" height="40" rx="6" fill="#f4f4f5"/>
      </svg>`,
  };

  const inner = scenes[catId] || scenes.other_services;
  return `data:image/svg+xml;utf8,${encodeURIComponent(inner.trim())}`;
}

export function resolveCategoryBannerUrl(category: Pick<ServiceCategory, 'id' | 'nameEn' | 'nameBn' | 'tags'>): {
  src: string;
  fallbackSrc: string;
} {
  const id = (category.id || '').trim();
  const fallbackSrc = buildCategorySvgArtwork(id);

  if (PHOTO_CATEGORY_BANNERS[id]) {
    return { src: PHOTO_CATEGORY_BANNERS[id], fallbackSrc };
  }

  const text = `${id} ${category.nameEn || ''} ${category.nameBn || ''} ${(category.tags || []).join(' ')}`.toLowerCase();

  if (text.includes('ac') || text.includes('air cond') || text.includes('cooling') || text.includes('এসি')) {
    return { src: serviceAcElectricalBanner, fallbackSrc };
  }
  if (text.includes('plumb') || text.includes('sanitary') || text.includes('pipe') || text.includes('প্লাম্ব')) {
    return { src: servicePlumbingHomeBanner, fallbackSrc };
  }
  if (text.includes('electr') || text.includes('wiring') || text.includes('breaker') || text.includes('ইলেকট্র')) {
    return { src: heroDarkBanner, fallbackSrc };
  }
  if (text.includes('carpent') || text.includes('wood') || text.includes('furniture') || text.includes('কাঠ')) {
    return { src: catCarpentryBanner, fallbackSrc };
  }
  if (text.includes('cctv') || text.includes('camera') || text.includes('surveillance') || text.includes('সিসিটিভি')) {
    return { src: catCctvSecurityBanner, fallbackSrc };
  }
  if (text.includes('computer') || text.includes('laptop') || text.includes('pc') || text.includes('ল্যাপটপ')) {
    return { src: catComputerRepairBanner, fallbackSrc };
  }
  if (text.includes('generator') || text.includes('ips') || text.includes('inverter') || text.includes('জেনারেটর')) {
    return { src: catGeneratorIpsBanner, fallbackSrc };
  }
  if (text.includes('clean') || text.includes('sanitiz') || text.includes('ক্লিনিং')) {
    return { src: catHomeCleaningBanner, fallbackSrc };
  }
  if (text.includes('appliance') || text.includes('microwave') || text.includes('purifier') || text.includes('অ্যাপ্লায়েন্স')) {
    return { src: catApplianceRepairBanner, fallbackSrc };
  }

  return { src: fallbackSrc, fallbackSrc };
}

interface CategoryBannerMediaProps {
  category: Pick<ServiceCategory, 'id' | 'nameEn' | 'nameBn' | 'tags'>;
  className?: string;
}

export const CategoryBannerMedia: React.FC<CategoryBannerMediaProps> = ({ category, className = '' }) => {
  const { src, fallbackSrc } = resolveCategoryBannerUrl(category);
  const [failed, setFailed] = useState(false);

  return (
    <img
      src={failed ? fallbackSrc : src}
      alt={category.nameEn}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => {
        if (!failed) setFailed(true);
      }}
      className={className}
    />
  );
};
