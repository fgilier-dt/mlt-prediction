import React from "react";

/** Same artwork as assets/icon.svg, inlined so it renders without any asset loading. */
export function Logo({ size = 56 }: { size?: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width={size} height={size} aria-hidden="true" style={{ flex: "none" }}>
      <defs>
        <linearGradient id="gcp-ui-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6F2DA8" /><stop offset="1" stopColor="#1496FF" /></linearGradient>
        <linearGradient id="gcp-ui-coin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFE27A" /><stop offset="1" stopColor="#F5A800" /></linearGradient>
      </defs>
      <rect width="256" height="256" rx="56" fill="#4F6FD8" />
      <rect width="256" height="256" rx="56" fill="url(#gcp-ui-bg)" />
      <rect x="28" y="208" width="200" height="6" rx="3" fill="#fff" opacity=".45" />
      <rect x="36" y="158" width="34" height="50" rx="7" fill="#fff" />
      <rect x="82" y="128" width="34" height="80" rx="7" fill="#fff" />
      <rect x="128" y="98" width="34" height="110" rx="7" fill="#fff" />
      <rect x="174" y="62" width="34" height="146" rx="7" fill="#fff" fillOpacity=".18" stroke="#fff" strokeWidth="5" strokeDasharray="9 8" />
      <path d="M53 144 L99 112 L145 82 L191 48" fill="none" stroke="#FFE27A" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M176 46 L193 46 L193 63" fill="none" stroke="#FFE27A" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="72" cy="82" r="36" fill="#F5A800" />
      <circle cx="72" cy="82" r="36" fill="url(#gcp-ui-coin)" stroke="#fff" strokeWidth="5" />
      <circle cx="72" cy="82" r="27" fill="none" stroke="#B87900" strokeWidth="3" opacity=".55" />
      <path d="M83 71 C83 62 61 62 61 73 C61 83 83 80 83 91 C83 102 61 102 61 93 M72 57 L72 107" fill="none" stroke="#7A4F00" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
