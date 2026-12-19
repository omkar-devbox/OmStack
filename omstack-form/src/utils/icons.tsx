// External imports
import React from "react";

// Types
interface IconProps {
  size?: number;
  className?: string;
}

// Helpers
/** Returns shared SVG attributes used across all built-in stroke icons. */
const getBaseIconProps = (
  size = 16,
  className?: string,
): React.SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
  className,
});

/**
 * Resolves an icon prop to a renderable React node.
 * Built-in icon names are matched case-insensitively; unrecognized strings are
 * returned as-is so callers can pass emojis or plain text, and non-string nodes
 * are returned untouched.
 */
export function resolveIcon(
  iconProp?: string | React.ReactNode,
): React.ReactNode {
  if (!iconProp) return undefined;
  if (typeof iconProp !== "string") return iconProp;
  const IconComponent = ICON_MAP[iconProp.trim().toLowerCase()];
  if (IconComponent) {
    return React.createElement(IconComponent, { size: 16 });
  }
  return iconProp;
}

// Component
const EyeIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...getBaseIconProps(size, className)}>
    <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const EyeOffIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...getBaseIconProps(size, className)}>
    <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
    <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
    <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
    <line x1="2" y1="2" x2="22" y2="22" />
  </svg>
);

const ClearIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...getBaseIconProps(size, className)}>
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const ChevronDownIcon: React.FC<IconProps> = ({
  size = 16,
  className,
}) => (
  <svg {...getBaseIconProps(size, className)}>
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

const ChevronLeftIcon: React.FC<IconProps> = ({
  size = 16,
  className,
}) => (
  <svg {...getBaseIconProps(size, className)}>
    <polyline points="15 18 9 12 15 6" />
  </svg>
);

const ChevronRightIcon: React.FC<IconProps> = ({
  size = 16,
  className,
}) => (
  <svg {...getBaseIconProps(size, className)}>
    <polyline points="9 18 15 12 9 6" />
  </svg>
);

const CalendarIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...getBaseIconProps(size, className)}>
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

const ClockIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...getBaseIconProps(size, className)}>
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);

const SearchIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...getBaseIconProps(size, className)}>
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);

const CheckIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...getBaseIconProps(size, className)}>
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const LockIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...getBaseIconProps(size, className)}>
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

const StarIcon: React.FC<IconProps & { filled?: boolean }> = ({
  size = 18,
  filled = false,
  className,
}) => (
  <svg {...getBaseIconProps(size, className)} fill={filled ? "currentColor" : "none"}>
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </svg>
);

const UploadIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...getBaseIconProps(size, className)}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);

const MailIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...getBaseIconProps(size, className)}>
    <rect width="20" height="16" x="2" y="4" rx="2" />
    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
  </svg>
);

const UserIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...getBaseIconProps(size, className)}>
    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const PhoneIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...getBaseIconProps(size, className)}>
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
  </svg>
);

const KeyIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...getBaseIconProps(size, className)}>
    <circle cx="7.5" cy="15.5" r="5.5" />
    <path d="m21 2-9.6 9.6" />
    <path d="m15.5 7.5 3 3L22 7l-3-3" />
  </svg>
);

const ShieldIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...getBaseIconProps(size, className)}>
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
  </svg>
);

const BuildingIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...getBaseIconProps(size, className)}>
    <rect width="16" height="20" x="4" y="2" rx="2" ry="2" />
    <path d="M9 22v-4h6v4" />
    <path d="M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01" />
  </svg>
);

const GlobeIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...getBaseIconProps(size, className)}>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
    <path d="M2 12h20" />
  </svg>
);

const AtSignIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...getBaseIconProps(size, className)}>
    <circle cx="12" cy="12" r="4" />
    <path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8" />
  </svg>
);

const InfoIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...getBaseIconProps(size, className)}>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 16v-4" />
    <path d="M12 8h.01" />
  </svg>
);

const AlertCircleIcon: React.FC<IconProps> = ({
  size = 16,
  className,
}) => (
  <svg {...getBaseIconProps(size, className)}>
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="8" x2="12" y2="12" />
    <line x1="12" y1="16" x2="12.01" y2="16" />
  </svg>
);

const FileTextIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...getBaseIconProps(size, className)}>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <line x1="16" y1="13" x2="8" y2="13" />
    <line x1="16" y1="17" x2="8" y2="17" />
  </svg>
);

const BriefcaseIcon: React.FC<IconProps> = ({
  size = 16,
  className,
}) => (
  <svg {...getBaseIconProps(size, className)}>
    <rect width="20" height="14" x="2" y="7" rx="2" ry="2" />
    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
  </svg>
);

const GraduationCapIcon: React.FC<IconProps> = ({
  size = 16,
  className,
}) => (
  <svg {...getBaseIconProps(size, className)}>
    <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
    <path d="M6 12v5c3 3 9 3 12 0v-5" />
  </svg>
);

const MapPinIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...getBaseIconProps(size, className)}>
    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
);

const LinkIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...getBaseIconProps(size, className)}>
    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
  </svg>
);

const HashIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...getBaseIconProps(size, className)}>
    <line x1="4" y1="9" x2="20" y2="9" />
    <line x1="4" y1="15" x2="20" y2="15" />
    <line x1="10" y1="3" x2="8" y2="21" />
    <line x1="16" y1="3" x2="14" y2="21" />
  </svg>
);

// Icon map (includes semantic aliases mapped to the same icon component)
const ICON_MAP: Record<string, React.ComponentType<IconProps>> = {
  mail: MailIcon,
  email: MailIcon,
  lock: LockIcon,
  password: LockIcon,
  eye: EyeIcon,
  eyeoff: EyeOffIcon,
  user: UserIcon,
  username: UserIcon,
  phone: PhoneIcon,
  tel: PhoneIcon,
  search: SearchIcon,
  key: KeyIcon,
  shield: ShieldIcon,
  calendar: CalendarIcon,
  date: CalendarIcon,
  building: BuildingIcon,
  company: BuildingIcon,
  globe: GlobeIcon,
  atsign: AtSignIcon,
  at: AtSignIcon,
  check: CheckIcon,
  x: ClearIcon,
  info: InfoIcon,
  alert: AlertCircleIcon,
  chevron: ChevronDownIcon,
  file: FileTextIcon,
  text: FileTextIcon,
  job: BriefcaseIcon,
  briefcase: BriefcaseIcon,
  graduation: GraduationCapIcon,
  school: GraduationCapIcon,
  location: MapPinIcon,
  mappin: MapPinIcon,
  link: LinkIcon,
  url: LinkIcon,
  hash: HashIcon,
  number: HashIcon,
};

// Export
export {
  EyeIcon,
  EyeOffIcon,
  ClearIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CalendarIcon,
  ClockIcon,
  SearchIcon,
  CheckIcon,
  LockIcon,
  StarIcon,
  UploadIcon,
  MailIcon,
  UserIcon,
  PhoneIcon,
  KeyIcon,
  ShieldIcon,
  BuildingIcon,
  GlobeIcon,
  AtSignIcon,
  InfoIcon,
  AlertCircleIcon,
  FileTextIcon,
  BriefcaseIcon,
  GraduationCapIcon,
  MapPinIcon,
  LinkIcon,
  HashIcon,
};

/** Crisp inline SVG flags so built-in countries render consistently across Windows, macOS, Linux, and mobile. */
export function BuiltinFlagSvg({ code }: { code?: string }) {
  switch (code) {
    case "IN":
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true">
          <rect width="24" height="5.34" fill="#FF9933" />
          <rect y="5.33" width="24" height="5.34" fill="#FFFFFF" />
          <rect y="10.66" width="24" height="5.34" fill="#138808" />
          <circle cx="12" cy="8" r="1.8" fill="none" stroke="#000080" strokeWidth="0.6" />
          <circle cx="12" cy="8" r="0.45" fill="#000080" />
        </svg>
      );
    case "US":
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true">
          <rect width="24" height="16" fill="#FFFFFF" />
          <rect width="24" height="2" y="0" fill="#B22234" />
          <rect width="24" height="2" y="4" fill="#B22234" />
          <rect width="24" height="2" y="8" fill="#B22234" />
          <rect width="24" height="2" y="12" fill="#B22234" />
          <rect width="10" height="8" fill="#3C3B6E" />
        </svg>
      );
    case "GB":
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true">
          <rect width="24" height="16" fill="#012169" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth="3" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.4" />
          <path d="M12 0V16M0 8H24" stroke="#FFFFFF" strokeWidth="4.6" />
          <path d="M12 0V16M0 8H24" stroke="#C8102E" strokeWidth="2.6" />
        </svg>
      );
    case "AE":
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true">
          <rect x="6" width="18" height="5.34" fill="#00732F" />
          <rect x="6" y="5.33" width="18" height="5.34" fill="#FFFFFF" />
          <rect x="6" y="10.66" width="18" height="5.34" fill="#000000" />
          <rect width="6" height="16" fill="#FF0000" />
        </svg>
      );
    case "AU":
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true">
          <rect width="24" height="16" fill="#00008B" />
          <rect width="10" height="8" fill="#012169" />
          <path d="M5 0V8M0 4H10" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M5 0V8M0 4H10" stroke="#C8102E" strokeWidth="1" />
          <circle cx="17.5" cy="11" r="1.2" fill="#FFFFFF" />
          <circle cx="19" cy="5.5" r="0.9" fill="#FFFFFF" />
          <circle cx="15.5" cy="6.5" r="0.8" fill="#FFFFFF" />
        </svg>
      );
    case "JP":
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true">
          <rect width="24" height="16" fill="#FFFFFF" />
          <circle cx="12" cy="8" r="4.2" fill="#BC002D" />
        </svg>
      );
    case "DE":
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true">
          <rect width="24" height="5.34" fill="#000000" />
          <rect y="5.33" width="24" height="5.34" fill="#DD0000" />
          <rect y="10.66" width="24" height="5.34" fill="#FFCE00" />
        </svg>
      );
    case "FR":
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true">
          <rect width="8" height="16" fill="#0055A4" />
          <rect x="8" width="8" height="16" fill="#FFFFFF" />
          <rect x="16" width="8" height="16" fill="#EF4135" />
        </svg>
      );
    case "SG":
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true">
          <rect width="24" height="8" fill="#EF3340" />
          <rect y="8" width="24" height="8" fill="#FFFFFF" />
          <circle cx="6.2" cy="4" r="2.2" fill="#FFFFFF" />
          <circle cx="7" cy="4" r="1.9" fill="#EF3340" />
        </svg>
      );
    case "NP":
      return (
        <svg viewBox="0 0 24 16" aria-hidden="true">
          <rect width="24" height="16" fill="#FFFFFF" />
          <polygon points="4,1 16,7 9,7 17,15 4,15" fill="#DC143C" stroke="#003893" strokeWidth="1.2" />
        </svg>
      );
    default:
      return (
        <span style={{ fontSize: "0.7rem", fontWeight: 600, opacity: 0.75 }}>
          {code || "🌐"}
        </span>
      );
  }
}

