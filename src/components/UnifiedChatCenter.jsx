import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  Send,
  Search,
  ArrowLeft,
  MessageSquare,
  FileText,
  Video,
  Check,
  CheckCheck,
  Clock,
  ExternalLink,
  Sparkles,
  Paperclip,
  Smile,
  User,
  Phone,
  MessageCircle,
  Mail,
  Tag,
  DollarSign,
  AlertCircle,
  AlertTriangle,
  Copy,
  CornerDownRight,
  Reply,
  ShieldCheck,
  ChevronRight,
  ChevronLeft,
  Filter,
  Volume2,
  VolumeX,
  Calendar,
  Bell,
  Zap,
  Bot,
  RefreshCw,
  Camera,
  Image as ImageIcon,
  Download,
  X,
  Maximize2,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Info,
  Plus,
  Flame,
  ChevronDown,
  ChevronUp,
  History,
  Layers
} from 'lucide-react';
import {
  leadStatusOptions,
  quickReplyTemplates,
  interactionTypeOptions,
  REAL_GOOD_VIBES_PAGE_ID,
  REAL_TAASEEGUN_PAGE_ID,
  REAL_ROOMS_PAINTING_PAGE_ID,
  REAL_TEXTURE_BEAR_PAGE_ID
} from '../data/mockData';
import { playNotificationSound } from '../utils/sound';
import {
  analyzeMessageIntent,
  generateAIDraftReply,
  generateChatSummary,
  analyzeClosingScore,
  detectFollowUpStatus
} from '../utils/aiAssistant';
import {
  fetchLiveFacebookConversations,
  fetchOlderConversationMessages,
  sendFacebookMessengerReply,
  sendFacebookAttachment,
  replyToFacebookComment,
  replyToFacebookCommentWithAttachment,
  sendFacebookPrivateReply,
  normalizeAttachment,
  sortLeadsByLatest,
  formatConversationTime,
  getLeadTimestamp,
  saveReplyQuoteCache,
  getReplyQuoteCache,
  sendFacebookMessageReaction,
  sendFacebookCommentReaction
} from '../utils/facebookLiveSync';
import { supabase } from '../utils/supabaseClient';
import PortfolioCatalogModal from './PortfolioCatalogModal';
import SavedRepliesModal from './SavedRepliesModal';

export const PRESET_AVATARS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=150&auto=format&fit=crop&q=80'
];

export const CUSTOMER_ROLE_OPTIONS = [
  { value: '', label: '-- ระบุประเภทลูกค้า --', badge: '', icon: '', color: '#64748b', bg: '#f1f5f9', border: '#e2e8f0' },
  { value: 'ผู้รับเหมา', label: '🔨 ผู้รับเหมา', badge: 'ผู้รับเหมา', icon: '🔨', color: '#b45309', bg: '#fef3c7', border: '#fde68a' },
  { value: 'Turnkey', label: '🔑 Turnkey', badge: 'Turnkey', icon: '🔑', color: '#1d4ed8', bg: '#dbeafe', border: '#bfdbfe' },
  { value: 'ผู้ออกแบบ', label: '🎨 ผู้ออกแบบ', badge: 'ผู้ออกแบบ', icon: '🎨', color: '#7c3aed', bg: '#ede9fe', border: '#ddd6fe' },
  { value: 'Owner', label: '👑 Owner (เจ้าของ)', badge: 'Owner', icon: '👑', color: '#047857', bg: '#d1fae5', border: '#a7f3d0' }
];

export function getLeadAvatarUrl(lead) {
  if (!lead) return null;
  // 1. Manually set or uploaded avatar
  if (lead.avatar && typeof lead.avatar === 'string' && lead.avatar.trim()) {
    return lead.avatar.trim();
  }
  // 2. Real profile picture from Facebook if provided by API
  if (lead.profilePic && typeof lead.profilePic === 'string' && lead.profilePic.trim()) {
    return lead.profilePic.trim();
  }
  if (lead.profile_pic && typeof lead.profile_pic === 'string' && lead.profile_pic.trim()) {
    return lead.profile_pic.trim();
  }
  return null;
}

export function getInitials(name) {
  if (!name) return 'ลูก';
  const parts = name.trim().split(' ');
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function getAvatarBg(name) {
  const colors = [
    { bg: '#eff6ff', text: '#2563eb', border: '#bfdbfe' },
    { bg: '#f5f3ff', text: '#7c3aed', border: '#ddd6fe' },
    { bg: '#ecfdf5', text: '#059669', border: '#a7f3d0' },
    { bg: '#fff7ed', text: '#ea580c', border: '#fed7aa' },
    { bg: '#fdf2f8', text: '#db2777', border: '#fbcfe8' },
    { bg: '#fefce8', text: '#ca8a04', border: '#fef08a' }
  ];
  if (!name) return colors[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash += name.charCodeAt(i);
  return colors[hash % colors.length];
}

export const CustomerAvatar = React.memo(function CustomerAvatar({
  lead,
  size = 40,
  border,
  style = {},
  showStatusBadge = false,
  isReplied = true
}) {
  const [imgError, setImgError] = useState(false);
  const avatarUrl = getLeadAvatarUrl(lead);
  const av = getAvatarBg(lead?.name);
  const initials = getInitials(lead?.name);

  useEffect(() => {
    setImgError(false);
  }, [avatarUrl]);

  const effectiveBorder = border !== undefined
    ? border
    : (!isReplied ? '2px solid #f87171' : `1px solid ${av.border}`);

  return (
    <div style={{ position: 'relative', width: `${size}px`, height: `${size}px`, flexShrink: 0, ...style }}>
      {avatarUrl && !imgError ? (
        <img
          src={avatarUrl}
          alt={lead?.name || 'ลูกค้า'}
          loading="lazy"
          onError={() => setImgError(true)}
          style={{
            width: `${size}px`,
            height: `${size}px`,
            borderRadius: '50%',
            objectFit: 'cover',
            border: effectiveBorder,
            backgroundColor: av.bg,
            display: 'block'
          }}
        />
      ) : (
        <div style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: '50%',
          backgroundColor: av.bg,
          color: av.text,
          border: effectiveBorder,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: '800',
          fontSize: size > 48 ? '1.2rem' : (size >= 38 ? '0.82rem' : '0.72rem'),
          userSelect: 'none'
        }}>
          {initials}
        </div>
      )}

      {/* Instant Signal: Red dot if Unreplied, Green check if Replied */}
      {showStatusBadge && (
        !isReplied ? (
          <span
            style={{
              position: 'absolute',
              top: '-2px',
              right: '-2px',
              width: '13px',
              height: '13px',
              borderRadius: '50%',
              backgroundColor: '#ef4444',
              border: '2px solid #ffffff',
              boxShadow: '0 0 0 1px #dc2626',
              zIndex: 2
            }}
            title="รอแอดมินตอบกลับ (ยังไม่ตอบ)"
          />
        ) : (
          <span
            style={{
              position: 'absolute',
              bottom: '-2px',
              right: '-2px',
              width: '15px',
              height: '15px',
              borderRadius: '50%',
              backgroundColor: '#16a34a',
              color: '#ffffff',
              border: '2px solid #ffffff',
              boxShadow: '0 1px 3px rgba(0,0,0,0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.6rem',
              fontWeight: '900',
              zIndex: 2
            }}
            title="แอดมินตอบลูกค้าแล้ว"
          >
            ✓
          </span>
        )
      )}
    </div>
  );
});

export function getPageTheme(channelId) {
  if (channelId === REAL_TAASEEGUN_PAGE_ID) {
    return {
      name: 'บริษัท ทาสีกัน จำกัด',
      shortName: 'ทาสีกัน',
      icon: '🏠',
      logo: '/images/page-logos/taaseegun.jpg',
      primary: '#d97706',
      darkText: '#92400e',
      bg: '#fffdf5',
      bgHover: '#fef9c3',
      bgSelected: '#fef08a',
      borderLeft: '#d97706',
      borderSelected: '#b45309',
      cardBorder: '#fef08a',
      badgeBg: '#fef3c7',
      badgeText: '#92400e',
      badgeBorder: '#fde68a'
    };
  }
  if (channelId === REAL_ROOMS_PAINTING_PAGE_ID) {
    return {
      name: 'RoomsPainting',
      shortName: 'RoomsPainting',
      icon: '🏢',
      logo: '/images/page-logos/roomspainting.png',
      primary: '#7c3aed',
      darkText: '#5b21b6',
      bg: '#faf5ff',
      bgHover: '#f3e8ff',
      bgSelected: '#ede9fe',
      borderLeft: '#7c3aed',
      borderSelected: '#6d28d9',
      cardBorder: '#e9d5ff',
      badgeBg: '#ede9fe',
      badgeText: '#6d28d9',
      badgeBorder: '#ddd6fe'
    };
  }
  if (channelId === REAL_TEXTURE_BEAR_PAGE_ID) {
    return {
      name: 'ช่างหมี เทกเจอร์',
      shortName: 'ช่างหมี',
      icon: '🐻',
      logo: '/images/page-logos/texturebear.png',
      primary: '#ea580c',
      darkText: '#9a3412',
      bg: '#fff8f3',
      bgHover: '#ffedd5',
      bgSelected: '#fed7aa',
      borderLeft: '#ea580c',
      borderSelected: '#c2410c',
      cardBorder: '#fed7aa',
      badgeBg: '#ffedd5',
      badgeText: '#c2410c',
      badgeBorder: '#fed7aa'
    };
  }
  // Default: Good Vibes
  return {
    name: 'Good Vibes',
    shortName: 'Good Vibes',
    icon: '🎨',
    logo: '/images/page-logos/goodvibes.jpg',
    primary: '#1d4ed8',
    darkText: '#1e40af',
    bg: '#f0f7ff',
    bgHover: '#e0f2fe',
    bgSelected: '#dbeafe',
    borderLeft: '#2563eb',
    borderSelected: '#1d4ed8',
    cardBorder: '#bfdbfe',
    badgeBg: '#eff6ff',
    badgeText: '#1d4ed8',
    badgeBorder: '#bfdbfe'
  };
}

export const PAGE_FILTER_TABS = [
  {
    id: 'all',
    name: 'ทุกเพจ (ทุกแบรนด์)',
    shortName: 'ทุกเพจ',
    isAll: true,
    color: '#0f172a',
    accentBg: '#f1f5f9'
  },
  {
    id: REAL_GOOD_VIBES_PAGE_ID,
    name: 'รับพ่นสี Texture By Good Vibes',
    shortName: 'Good Vibes',
    logo: '/images/page-logos/goodvibes.jpg',
    color: '#1877f2',
    accentBg: '#dbeafe'
  },
  {
    id: REAL_TAASEEGUN_PAGE_ID,
    name: 'บริษัท ทาสีกัน จำกัด - ช่างเสือ ทาสี',
    shortName: 'ทาสีกัน',
    logo: '/images/page-logos/taaseegun.jpg',
    color: '#d97706',
    accentBg: '#fef3c7'
  },
  {
    id: REAL_ROOMS_PAINTING_PAGE_ID,
    name: 'ทาสีคอนโด RoomsPainting',
    shortName: 'Rooms',
    fullName: 'RoomsPainting',
    logo: '/images/page-logos/roomspainting.png',
    color: '#7c3aed',
    accentBg: '#ede9fe'
  },
  {
    id: REAL_TEXTURE_BEAR_PAGE_ID,
    name: 'รับทำสีเทกเจอร์ by ช่างหมี',
    shortName: 'ช่างหมี',
    logo: '/images/page-logos/texturebear.png',
    color: '#ea580c',
    accentBg: '#ffedd5'
  }
];

// Helper to highlight searched query term in messages or snippets
export function highlightSearchTerm(text, query, isAdmin = false) {
  if (!query || !query.trim() || !text || typeof text !== 'string') return text;
  const q = query.trim();
  const lowerText = text.toLowerCase();
  const lowerQ = q.toLowerCase();
  if (!lowerText.includes(lowerQ)) return text;

  const parts = [];
  let lastIdx = 0;
  let currIdx = lowerText.indexOf(lowerQ, lastIdx);

  while (currIdx !== -1) {
    if (currIdx > lastIdx) {
      parts.push(text.slice(lastIdx, currIdx));
    }
    parts.push(
      <mark
        key={currIdx}
        style={{
          backgroundColor: '#fef08a',
          color: '#854d0e',
          padding: '1px 3px',
          borderRadius: '3px',
          fontWeight: '800'
        }}
      >
        {text.slice(currIdx, currIdx + q.length)}
      </mark>
    );
    lastIdx = currIdx + q.length;
    currIdx = lowerText.indexOf(lowerQ, lastIdx);
  }

  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }

  return parts;
}

// Helper to render message text with clickable hyperlinks and search highlight
export function renderMessageTextWithLinks(text, query, isAdmin = false) {
  if (!text || typeof text !== 'string') return text;

  // Regex matching URLs starting with http://, https://, www., or known domains/TLDs
  const urlRegex = /(https?:\/\/[^\s<]+|www\.[^\s<]+|(?:[a-zA-Z0-9-]+\.)+(?:com|co\.th|in\.th|org|net|me|io|app|dev|ly|gl|be|watch|page)(?:\/[^\s<]*)?)/gi;

  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = urlRegex.exec(text)) !== null) {
    const matchIndex = match.index;
    let rawUrl = match[0];

    // Push preceding text with search highlight
    if (matchIndex > lastIndex) {
      parts.push(highlightSearchTerm(text.slice(lastIndex, matchIndex), query, isAdmin));
    }

    // Strip trailing punctuation if accidentally captured
    let trailingPunct = '';
    const punctMatch = rawUrl.match(/[.,;:!?)\]"'»”’]+$/);
    if (punctMatch) {
      trailingPunct = punctMatch[0];
      rawUrl = rawUrl.slice(0, -trailingPunct.length);
    }

    const href = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;

    parts.push(
      <a
        key={`chat-link-${matchIndex}`}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        title={`คลิกเพื่อเปิดลิงก์: ${href}`}
        className={isAdmin ? 'chat-msg-link-admin' : 'chat-msg-link'}
        style={{
          color: isAdmin ? '#93c5fd' : '#2563eb',
          textDecoration: 'underline',
          textUnderlineOffset: '3px',
          wordBreak: 'break-all',
          fontWeight: '500',
          cursor: 'pointer',
          display: 'inline'
        }}
      >
        {highlightSearchTerm(rawUrl, query, isAdmin)}
        <ExternalLink
          size={12}
          style={{
            display: 'inline',
            verticalAlign: '-1px',
            marginLeft: '3px',
            opacity: 0.85
          }}
        />
      </a>
    );

    if (trailingPunct) {
      parts.push(highlightSearchTerm(trailingPunct, query, isAdmin));
    }

    lastIndex = matchIndex + match[0].length;
  }

  // Push remaining trailing text
  if (lastIndex < text.length) {
    parts.push(highlightSearchTerm(text.slice(lastIndex), query, isAdmin));
  }

  return parts.length > 0 ? parts : highlightSearchTerm(text, query, isAdmin);
}

// Helper: Robust parser for dates in any format (ISO, epoch, Thai string, lead date)
export function parseAnyDate(val) {
  if (!val) return null;
  if (val instanceof Date && !isNaN(val.getTime())) return val;
  if (typeof val === 'number' && val > 0) {
    const d = new Date(val);
    if (!isNaN(d.getTime())) return d;
  }
  if (typeof val === 'string') {
    const str = val.trim();
    if (!str) return null;
    if (/^\d{10,13}$/.test(str)) {
      const d = new Date(Number(str));
      if (!isNaN(d.getTime())) return d;
    }
    let d = new Date(str);
    if (!isNaN(d.getTime())) return d;
    d = new Date(str.replace(' ', 'T'));
    if (!isNaN(d.getTime())) return d;

    // Support Thai date strings e.g. "02 พ.ย. 2569 22:21" or "2 พ.ย. 69" or "9 ตุลาคม 2569"
    const thaiMonths = {
      'ม.ค.': 0, 'มกราคม': 0, 'มกรา': 0,
      'ก.พ.': 1, 'กุมภาพันธ์': 1, 'กุมภา': 1,
      'มี.ค.': 2, 'มีนาคม': 2, 'มีนา': 2,
      'เม.ย.': 3, 'เมษายน': 3, 'เมษา': 3,
      'พ.ค.': 4, 'พฤษภาคม': 4, 'พฤษภา': 4,
      'มิ.ย.': 5, 'มิถุนายน': 5, 'มิถุนา': 5,
      'ก.ค.': 6, 'กรกฎาคม': 6, 'กรกฎา': 6,
      'ส.ค.': 7, 'สิงหาคม': 7, 'สิงหา': 7,
      'ก.ย.': 8, 'กันยายน': 8, 'กันยา': 8,
      'ต.ค.': 9, 'ตุลาคม': 9, 'ตุลา': 9,
      'พ.ย.': 10, 'พฤศจิกายน': 10, 'พฤศจิกา': 10,
      'ธ.ค.': 11, 'ธันวาคม': 11, 'ธันวา': 11
    };
    for (const [mName, mIdx] of Object.entries(thaiMonths)) {
      if (str.includes(mName)) {
        const dayMatch = str.match(/^(\d{1,2})\s+/) || str.match(/\b(\d{1,2})\s+/);
        const yearMatch = str.match(/\b(25\d{2}|20\d{2})\b/) || str.match(/\s+(\d{2})\s*/);
        const timeMatch = str.match(/(\d{1,2}):(\d{2})/);
        const day = dayMatch ? parseInt(dayMatch[1], 10) : 1;
        let year = new Date().getFullYear();
        if (yearMatch) {
          let y = parseInt(yearMatch[1], 10);
          if (y > 2400) y -= 543;
          else if (y < 100) y = (y > 50 ? 2500 + y - 543 : 2000 + y);
          year = y;
        }
        let hour = 12, min = 0;
        if (timeMatch) {
          hour = parseInt(timeMatch[1], 10);
          min = parseInt(timeMatch[2], 10);
        }
        const res = new Date(year, mIdx, day, hour, min);
        if (!isNaN(res.getTime())) return res;
      }
    }
  }
  return null;
}

// Helper: Format message date into rich Thai format for hover tooltip and display
export function getMessageThaiDateInfo(msg, lead = null) {
  if (!msg) return null;

  let msgDate = parseAnyDate(msg.created_time) ||
                parseAnyDate(msg.created_at) ||
                parseAnyDate(msg.createdAt) ||
                parseAnyDate(msg.timestamp) ||
                parseAnyDate(msg.date);

  // Fallback to lead context if msg lacks timestamp
  if (!msgDate && lead) {
    msgDate = parseAnyDate(lead.date) ||
              parseAnyDate(lead.timestamp) ||
              parseAnyDate(lead.lastActivity) ||
              parseAnyDate(lead.last_activity) ||
              parseAnyDate(lead.updatedTime) ||
              parseAnyDate(lead.updated_time) ||
              parseAnyDate(lead.updated_at) ||
              parseAnyDate(lead.created_at);
  }

  // If no date found, fallback using msg.time if available
  if (!msgDate) {
    if (msg.time) {
      return {
        dateObj: null,
        dayKey: 'unknown',
        timeStr: msg.time,
        displayTime: msg.time,
        badgeText: msg.time,
        fullTooltip: `เวลา ${msg.time}`,
        dividerText: 'ประวัติการสนทนา'
      };
    }
    return null;
  }

  const pad = (n) => String(n).padStart(2, '0');
  const now = new Date();

  const timeStr = msg.time || `${pad(msgDate.getHours())}:${pad(msgDate.getMinutes())}`;
  const dayKey = `${msgDate.getFullYear()}-${pad(msgDate.getMonth() + 1)}-${pad(msgDate.getDate())}`;
  const todayKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = `${yesterday.getFullYear()}-${pad(yesterday.getMonth() + 1)}-${pad(yesterday.getDate())}`;

  const thaiFullDays = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
  const thaiShortDays = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
  const thaiFullMonths = [
    'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
  ];
  const thaiShortMonths = [
    'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
    'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
  ];

  const thaiYear = msgDate.getFullYear() + 543;
  const shortThaiYear = thaiYear % 100;
  const dayOfWeek = msgDate.getDay();
  const dateNum = msgDate.getDate();
  const monthNum = msgDate.getMonth();

  const diffMs = now.getTime() - msgDate.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  let relativeAgo = '';
  if (diffDays >= 1) {
    relativeAgo = `(${diffDays} วันที่แล้ว)`;
  } else if (diffMs > 0) {
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    if (diffHours >= 1) {
      relativeAgo = `(${diffHours} ชั่วโมงที่แล้ว)`;
    } else {
      const diffMins = Math.max(1, Math.floor(diffMs / (1000 * 60)));
      relativeAgo = `(${diffMins} นาทีก่อน)`;
    }
  }

  let badgeText = '';
  let displayTime = '';
  let fullTooltip = '';
  let dividerText = '';

  const isThisYear = msgDate.getFullYear() === now.getFullYear();

  if (dayKey === todayKey) {
    displayTime = `วันนี้ ${timeStr}`;
    badgeText = `วันนี้ • ${timeStr}`;
    fullTooltip = `วันนี้ (${thaiShortDays[dayOfWeek]} ${dateNum} ${thaiShortMonths[monthNum]} ${thaiYear}) เวลา ${timeStr} น. ${relativeAgo}`.trim();
    dividerText = `วันนี้ • ${dateNum} ${thaiFullMonths[monthNum]} ${thaiYear}`;
  } else if (dayKey === yesterdayKey) {
    displayTime = `เมื่อวาน ${timeStr}`;
    badgeText = `เมื่อวาน • ${timeStr}`;
    fullTooltip = `เมื่อวานนี้ (${thaiShortDays[dayOfWeek]} ${dateNum} ${thaiShortMonths[monthNum]} ${thaiYear}) เวลา ${timeStr} น.`.trim();
    dividerText = `เมื่อวาน • ${dateNum} ${thaiFullMonths[monthNum]} ${thaiYear}`;
  } else {
    // Other days
    if (isThisYear) {
      displayTime = `${thaiShortDays[dayOfWeek]} ${dateNum} ${thaiShortMonths[monthNum]} • ${timeStr}`;
      badgeText = `${thaiShortDays[dayOfWeek]} ${dateNum} ${thaiShortMonths[monthNum]} • ${timeStr}`;
    } else {
      displayTime = `${dateNum} ${thaiShortMonths[monthNum]} ${shortThaiYear} • ${timeStr}`;
      badgeText = `${dateNum} ${thaiShortMonths[monthNum]} ${shortThaiYear} • ${timeStr}`;
    }
    fullTooltip = `วัน${thaiFullDays[dayOfWeek]}ที่ ${dateNum} ${thaiFullMonths[monthNum]} ${thaiYear} เวลา ${timeStr} น. ${relativeAgo}`.trim();
    dividerText = `วัน${thaiFullDays[dayOfWeek]}ที่ ${dateNum} ${thaiFullMonths[monthNum]} ${thaiYear}`;
  }

  return {
    dateObj: msgDate,
    dayKey,
    timeStr,
    displayTime,
    badgeText,
    fullTooltip,
    dividerText
  };
}

export default function UnifiedChatCenter({
  leads,
  setLeads,
  facebookPages,
  selectedLeadId,
  setSelectedLeadId,
  currentUser
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('all'); // 'all', 'inbox', 'video_comment', 'post_comment', 'due_followup'
  const [filterChannel, setFilterChannel] = useState('all');
  const [replyText, setReplyText] = useState('');
  const [replyMode, setReplyMode] = useState('inbox'); // 'inbox' (Private) or 'comment' (Public reply)
  const [activeAdminName, setActiveAdminName] = useState(currentUser?.name || 'แอดมินนนท์');
  const [isSoundEnabled, setIsSoundEnabled] = useState(true);
  const [isAutoPilotEnabled, setIsAutoPilotEnabled] = useState(false);
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [toastNotification, setToastNotification] = useState(null);
  const [isSyncingFb, setIsSyncingFb] = useState(false);
  const [isAutoSyncEnabled, setIsAutoSyncEnabled] = useState(true);
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window !== 'undefined') return window.innerWidth < 900;
    return false;
  });
  const [mobileTab, setMobileTab] = useState('list'); // 'list' | 'chat' | 'profile'

  // Attachments State (Viewing & Sending Photos/Files - Supports Multiple Photos)
  const [selectedAttachments, setSelectedAttachments] = useState([]); // Array of { id, file, name, size, type, previewUrl }
  const [isSendingAttachment, setIsSendingAttachment] = useState(false);
  const [sendingProgress, setSendingProgress] = useState(null); // { current, total }
  // Image Lightbox Viewer with multi-image navigation, keyboard shortcuts, zoom & thumbnails
  const [lightboxData, setLightboxData] = useState(null); // { allImages, msgImages, images, currentIndex, activeMsgId }
  const [lightboxZoom, setLightboxZoom] = useState(1);
  const [lightboxRotation, setLightboxRotation] = useState(0);
  const [lightboxScope, setLightboxScope] = useState('all'); // 'all' | 'message'
  const lightboxThumbnailsRef = useRef(null);
  const lightboxTouchStartX = useRef(null);
  const lightboxTouchStartY = useRef(null);

  // Backward-compatible alias for selectedImageModal
  const selectedImageModal = useMemo(() => {
    if (!lightboxData || !lightboxData.images || lightboxData.images.length === 0) return null;
    return lightboxData.images[lightboxData.currentIndex] || null;
  }, [lightboxData]);

  const setSelectedImageModal = useCallback((img) => {
    if (!img) {
      setLightboxData(null);
      setLightboxZoom(1);
      setLightboxRotation(0);
    } else {
      setLightboxData({
        images: [img],
        currentIndex: 0,
        allImages: [img],
        msgImages: [img]
      });
      setLightboxZoom(1);
      setLightboxRotation(0);
    }
  }, []);
  const fileInputRef = useRef(null);
  const imageInputRef = useRef(null);

  // Customer Avatar Customization State & Ref
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const [customAvatarUrlInput, setCustomAvatarUrlInput] = useState('');
  const avatarFileInputRef = useRef(null);
  const chatInputRef = useRef(null);

  // AI TL;DR Summary & Follow-Up UI States
  const [isAiSummaryExpanded, setIsAiSummaryExpanded] = useState(false);
  const [dismissedFollowUps, setDismissedFollowUps] = useState({});
  const [dismissed24hBanners, setDismissed24hBanners] = useState({});

  // Message Reply & Quoting State
  const [replyingToMessage, setReplyingToMessage] = useState(null); // { id, mid, sender, name, text, attachments, time }
  const [activeReactionPickerMid, setActiveReactionPickerMid] = useState(null);
  const isSyncingFbRef = useRef(false);
  const replyTextRef = useRef('');
  replyTextRef.current = replyText;

  // Dedicated Multi-Photo Selector (accept="image/*" multiple)
  const handleImageSelect = (e) => {
    const rawFiles = Array.from(e.target.files || []);
    if (rawFiles.length === 0) return;

    const validFiles = [];
    const oversizedNames = [];

    for (const file of rawFiles) {
      if (file.size > 25 * 1024 * 1024) {
        oversizedNames.push(file.name);
      } else {
        validFiles.push(file);
      }
    }

    if (oversizedNames.length > 0) {
      alert(`มีไฟล์ขนาดเกิน 25MB จำนวน ${oversizedNames.length} ไฟล์ ซึ่งไม่สามารถส่งผ่าน Facebook ได้:\n${oversizedNames.slice(0, 3).join(', ')}...`);
    }

    if (validFiles.length > 0) {
      const newAttachments = validFiles.map((file, idx) => ({
        id: `att-img-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        file,
        name: file.name,
        size: file.size,
        type: 'image',
        previewUrl: URL.createObjectURL(file)
      }));

      setSelectedAttachments(prev => [...prev, ...newAttachments]);
      setToastNotification(`📷 เพิ่มรูปภาพแล้ว ${validFiles.length} รูป (รวมทั้งหมด ${selectedAttachments.length + validFiles.length} รูปพร้อมส่ง)`);
      setTimeout(() => setToastNotification(null), 3500);
    }

    if (imageInputRef.current) imageInputRef.current.value = '';
  };

  // Dedicated Multi-Document/File Selector (PDF, DOC, ZIP)
  const handleFileSelect = (e) => {
    const rawFiles = Array.from(e.target.files || []);
    if (rawFiles.length === 0) return;

    const validFiles = [];
    for (const file of rawFiles) {
      if (file.size > 25 * 1024 * 1024) {
        alert(`ไฟล์ "${file.name}" มีขนาดเกิน 25MB ครับ`);
      } else {
        validFiles.push(file);
      }
    }

    if (validFiles.length > 0) {
      const newAttachments = validFiles.map((file, idx) => {
        const isImg = file.type.startsWith('image/');
        const isVid = file.type.startsWith('video/');
        const objUrl = URL.createObjectURL(file);
        return {
          id: `att-file-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          file,
          name: file.name,
          size: file.size,
          type: isImg ? 'image' : (isVid ? 'video' : 'file'),
          previewUrl: isImg ? objUrl : null,
          url: objUrl
        };
      });

      setSelectedAttachments(prev => [...prev, ...newAttachments]);
      setToastNotification(`📎 เพิ่มไฟล์แนบแล้ว ${validFiles.length} ไฟล์`);
      setTimeout(() => setToastNotification(null), 3500);
    }

    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Support Pasting Images directly from Clipboard (Cmd+V / Ctrl+V) - Supports Multiple
  const handlePaste = (e) => {
    const items = e.clipboardData?.items;
    if (!items || items.length === 0) return;

    const pastedAttachments = [];
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) {
          const timeCode = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }).replace(/:/g, '');
          pastedAttachments.push({
            id: `att-paste-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
            file,
            name: `รูปภาพ_${timeCode}_${i + 1}.png`,
            size: file.size,
            type: 'image',
            previewUrl: URL.createObjectURL(file)
          });
        }
      }
    }

    if (pastedAttachments.length > 0) {
      e.preventDefault();
      setSelectedAttachments(prev => [...prev, ...pastedAttachments]);
      setToastNotification(`📸 วางรูปภาพจาก Clipboard แล้ว ${pastedAttachments.length} รูป พร้อมส่ง!`);
      setTimeout(() => setToastNotification(null), 3500);
    }
  };

  // Support Drag and Drop files onto chat - Supports Multiple
  const handleDrop = (e) => {
    e.preventDefault();
    const rawFiles = Array.from(e.dataTransfer?.files || []);
    if (rawFiles.length === 0) return;

    const validAttachments = [];
    for (let i = 0; i < rawFiles.length; i++) {
      const file = rawFiles[i];
      if (file.size <= 25 * 1024 * 1024) {
        const isImg = file.type.startsWith('image/');
        const isVid = file.type.startsWith('video/');
        validAttachments.push({
          id: `att-drop-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          file,
          name: file.name,
          size: file.size,
          type: isImg ? 'image' : (isVid ? 'video' : 'file'),
          previewUrl: isImg ? URL.createObjectURL(file) : null
        });
      }
    }

    if (validAttachments.length > 0) {
      setSelectedAttachments(prev => [...prev, ...validAttachments]);
      setToastNotification(`📥 ลากวางไฟล์สำเร็จ ${validAttachments.length} ไฟล์!`);
      setTimeout(() => setToastNotification(null), 3500);
    }
  };

  // Remove single attachment by ID
  const handleRemoveSingleAttachment = (idToRemove) => {
    setSelectedAttachments(prev => {
      const target = prev.find(a => a.id === idToRemove);
      if (target?.previewUrl && target.file) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter(a => a.id !== idToRemove);
    });
  };

  // Remove all attachments
  const handleClearAllAttachments = () => {
    selectedAttachments.forEach(att => {
      if (att.previewUrl && att.file) {
        URL.revokeObjectURL(att.previewUrl);
      }
    });
    setSelectedAttachments([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (imageInputRef.current) imageInputRef.current.value = '';
  };

  // Portfolio & Texture Catalog Modal State
  const [isPortfolioCatalogOpen, setIsPortfolioCatalogOpen] = useState(false);

  // Saved Replies Modal State (การตอบกลับที่บันทึกไว้ พร้อมรูปภาพ)
  const [isSavedRepliesOpen, setIsSavedRepliesOpen] = useState(false);

  // Toggle Right CRM Info Pane (ให้พื้นที่แชทกว้างขึ้น สบายตา)
  const [isRightPaneOpen, setIsRightPaneOpen] = useState(true);

  // Handle Selection of Saved Reply (ข้อความตอบกลับที่บันทึกไว้ พร้อมรูปภาพ)
  const handleSelectSavedReply = async (reply) => {
    try {
      setReplyText(reply.text);

      if (reply.imageUrl) {
        setToastNotification(`กำลังแนบรูปภาพ "${reply.title}"...`);
        try {
          const res = await fetch(reply.imageUrl);
          const blob = await res.blob();
          const cleanName = `${reply.title.replace(/[\/\\?%*:|"<>]/g, '_')}.jpg`;
          const file = new File([blob], cleanName, { type: blob.type || 'image/jpeg' });
          const newAtt = {
            id: `att-reply-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            file,
            name: cleanName,
            size: file.size,
            type: 'image',
            previewUrl: URL.createObjectURL(file)
          };
          setSelectedAttachments(prev => [...prev, newAtt]);
        } catch (fetchErr) {
          console.warn('Direct fetch failed, falling back to direct URL attachment:', fetchErr);
          const newAtt = {
            id: `att-reply-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            file: null,
            name: `${reply.title}.jpg`,
            size: 150000,
            type: 'image',
            previewUrl: reply.imageUrl
          };
          setSelectedAttachments(prev => [...prev, newAtt]);
        }
        setToastNotification(`💬 นำการตอบกลับ "${reply.title}" พร้อมรูปภาพใส่ในช่องแชทแล้ว กดส่งได้เลย!`);
      } else {
        setToastNotification(`💬 นำการตอบกลับ "${reply.title}" ใส่ในช่องแชทแล้ว`);
      }
      setTimeout(() => setToastNotification(null), 3500);
    } catch (err) {
      console.error('Error applying saved reply:', err);
    }
  };

  // Fast One-Click Send from Portfolio Catalog (Single)
  const handleSelectCatalogPhoto = async (item) => {
    await handleSelectMultipleCatalogPhotos([item]);
  };

  // Multi-Photo Send from Portfolio Catalog
  const handleSelectMultipleCatalogPhotos = async (catalogItems) => {
    if (!catalogItems || catalogItems.length === 0) return;
    try {
      setToastNotification(`กำลังเตรียมรูปตัวอย่างผลงาน ${catalogItems.length} รูป...`);
      const newAtts = [];

      for (const item of catalogItems) {
        try {
          const res = await fetch(item.imageUrl);
          const blob = await res.blob();
          const cleanName = `${item.title.replace(/[\/\\?%*:|"<>]/g, '_')}.jpg`;
          const file = new File([blob], cleanName, { type: blob.type || 'image/jpeg' });
          newAtts.push({
            id: `att-cat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            file,
            name: cleanName,
            size: file.size,
            type: 'image',
            previewUrl: URL.createObjectURL(file)
          });
        } catch (fetchErr) {
          console.warn('Direct fetch failed, falling back to direct URL attachment:', fetchErr);
          newAtts.push({
            id: `att-cat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            file: null,
            name: `${item.title}.jpg`,
            size: 150000,
            type: 'image',
            previewUrl: item.imageUrl
          });
        }
      }

      setSelectedAttachments(prev => [...prev, ...newAtts]);

      if (catalogItems.length === 1) {
        const item = catalogItems[0];
        setReplyText(`🎨 ตัวอย่างผลงาน: ${item.title}\n💰 ราคาประเมิน: ${item.priceEstimate}\n📌 รายละเอียด: ${item.description}`);
      } else {
        const titlesText = catalogItems.map((c, i) => `${i + 1}. ${c.title} (${c.priceEstimate})`).join('\n');
        setReplyText(`🎨 ส่งตัวอย่างผลงานและเฉดสีที่ลูกค้าน่าจะสนใจครับ:\n${titlesText}\n\nสะดวกให้ทางเราเข้าวัดหน้างานจริงประเมินพื้นที่ช่วงไหนแจ้งได้เลยนะครับ 😊`);
      }

      setToastNotification(`🎨 แนบรูปตัวอย่าง ${catalogItems.length} รูปเรียบร้อย กดส่งข้อความได้เลยครับ!`);
      setTimeout(() => setToastNotification(null), 4000);
    } catch (err) {
      console.error('Error attaching catalog photos:', err);
    }
  };

  const handleInsertCatalogDescription = (text) => {
    setReplyText(prev => prev ? `${prev}\n\n${text}` : text);
    setToastNotification('📝 นำข้อความรายละเอียดใส่ลงในช่องแชทเรียบร้อย');
    setTimeout(() => setToastNotification(null), 2500);
  };

  const handleRemoveAttachment = () => {
    handleClearAllAttachments();
  };

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 900);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Sync real live conversations via secure serverless proxy for all connected pages
  const handleSyncRealFacebook = async (silent = false) => {
    // Prevent overlapping sync requests
    if (isSyncingFbRef.current) return;
    isSyncingFbRef.current = true;

    // 4 Real pages to sync securely via serverless proxy /api/facebook
    const pagesToSync = [
      { id: REAL_GOOD_VIBES_PAGE_ID, name: 'รับพ่นสี Texture ฉาบเทคเจอร์ ราคาถูก By Good Vibes' },
      { id: REAL_TAASEEGUN_PAGE_ID, name: 'บริษัท ทาสีกัน จำกัด - ช่างเสือ ทาสี' },
      { id: REAL_ROOMS_PAINTING_PAGE_ID, name: 'ทาสีคอนโด ทาสีภายใน - RoomsPainting' },
      { id: REAL_TEXTURE_BEAR_PAGE_ID, name: 'รับทำสีเทกเจอร์ texture สีตกแต่งพิเศษ by ช่างหมี' }
    ];

    if (!silent) setIsSyncingFb(true);
    try {
      const syncPromises = pagesToSync.map(async (page) => {
        try {
          const pageLeads = await fetchLiveFacebookConversations(page.id, page.activePageToken, page.name);
          return { pageName: page.name, leads: pageLeads, error: null };
        } catch (err) {
          console.warn(`Sync error for ${page.name}:`, err);
          return { pageName: page.name, leads: [], error: err.message };
        }
      });

      const results = await Promise.all(syncPromises);
      let allNewLeads = [];
      let pageSummaries = [];

      for (const res of results) {
        if (res.leads.length > 0) {
          allNewLeads.push(...res.leads);
          const shortName = res.pageName.includes('Good Vibes')
            ? 'Good Vibes'
            : res.pageName.includes('ทาสีกัน')
              ? 'ทาสีกัน'
              : res.pageName.includes('RoomsPainting')
                ? 'RoomsPainting'
                : res.pageName.includes('ช่างหมี')
                  ? 'ช่างหมี'
                  : res.pageName;
          pageSummaries.push(`${shortName}: ${res.leads.length} แชท`);
        }
      }

      const failedPages = results.filter(r => r.error);
      if (failedPages.length > 0) {
        console.error('Facebook sync failed:', failedPages);
        if (!silent) {
          alert(
            `⚠️ ดึงแชทจาก Facebook ไม่สำเร็จ ${failedPages.length}/${results.length} เพจ\n\n` +
            failedPages.map(r => `• ${r.pageName}: ${r.error}`).join('\n') +
            `\n\nถ้าขึ้นว่า token ผิด/หมดอายุ ให้สร้าง Page Access Token ใหม่ แล้วอัปเดตค่า FB_TOKEN_* ใน Vercel → Settings → Environment Variables จากนั้น Redeploy`
          );
        }
      }

      if (allNewLeads.length === 0) {
        if (!silent && failedPages.length === 0) alert('เชื่อมต่อสำเร็จ แต่ยังไม่มีบทสนทนาใหม่ใน Inbox ของเพจที่เชื่อมต่อครับ');
      } else {
        let hasNewUpdates = false;
        let newLeadsCount = 0;

        setLeads(prev => {
          const incomingMap = new Map(allNewLeads.map(l => [l.id, l]));

          // Update existing conversations with latest messages from Facebook
          const updatedExisting = prev.map(oldLead => {
            const incoming = incomingMap.get(oldLead.id);
            if (!incoming) return oldLead;
            incomingMap.delete(oldLead.id);

            const oldMsgCount = oldLead.messages?.length || 0;
            const newMsgCount = incoming.messages?.length || 0;
            if (newMsgCount > oldMsgCount) {
              hasNewUpdates = true;
            }

            return {
              ...oldLead,
              inquiry: incoming.inquiry || oldLead.inquiry,
              date: incoming.date || oldLead.date,
              timestamp: incoming.timestamp || oldLead.timestamp || (incoming.updatedTime ? new Date(incoming.updatedTime).getTime() : Date.now()),
              updatedTime: incoming.updatedTime || oldLead.updatedTime,
              lastActivity: incoming.lastActivity || incoming.timestamp || oldLead.lastActivity || oldLead.timestamp,
              unreadCount: incoming.unreadCount ?? oldLead.unreadCount,
              status: (incoming.unreadCount && incoming.unreadCount > 0) ? 'ทักใหม่ (New)' : oldLead.status,
              customerPsid: incoming.customerPsid || oldLead.customerPsid,
              activePageToken: incoming.activePageToken || oldLead.activePageToken,
              messages: (() => {
                const oldMessages = oldLead.messages || [];
                const incomingMessages = incoming.messages || [];
                if (incomingMessages.length === 0) return oldMessages;

                const merged = incomingMessages.map(incMsg => {
                  const matchingOld = oldMessages.find(old =>
                    old.id === incMsg.id ||
                    (old.sender === incMsg.sender && old.text === incMsg.text && (old.time === incMsg.time || Math.abs((old.timestamp || 0) - (incMsg.timestamp || 0)) < 180000))
                  );

                  const cachedQuote = getReplyQuoteCache(incMsg.id) || getReplyQuoteCache(`${oldLead.id}_${incMsg.text}`);
                  const preservedReplyTo = incMsg.replyTo || matchingOld?.replyTo || cachedQuote || null;

                  if (preservedReplyTo && incMsg.id) {
                    saveReplyQuoteCache(incMsg.id, preservedReplyTo);
                  }

                  return {
                    ...incMsg,
                    replyTo: preservedReplyTo,
                    adminName: incMsg.adminName || matchingOld?.adminName
                  };
                });

                // Preserve earlier historical messages that were loaded into oldMessages but not in incoming
                const incomingIds = new Set(merged.map(m => m.id));
                const earliestMergedTimestamp = merged.length > 0 ? (merged[0].timestamp || 0) : Infinity;

                const olderMessagesInState = oldMessages.filter(old =>
                  !incomingIds.has(old.id) &&
                  !merged.some(m => m.text === old.text && m.sender === old.sender && Math.abs((old.timestamp || 0) - (m.timestamp || 0)) < 180000) &&
                  (old.timestamp || 0) <= earliestMergedTimestamp &&
                  !(typeof old.id === 'string' && (old.id.startsWith('msg-') || old.id.startsWith('placeholder-')))
                );

                // Keep recent optimistic messages not yet fetched by Graph API
                const recentOptimistic = oldMessages.filter(old =>
                  typeof old.id === 'string' &&
                  old.id.startsWith('msg-') &&
                  !old.id.startsWith('msg-t_') &&
                  !old.id.startsWith('placeholder-') &&
                  old.sender === 'admin' &&
                  (Date.now() - (old.timestamp || 0)) < 15 * 60 * 1000 &&
                  !merged.some(m => m.text === old.text && m.sender === 'admin')
                );

                const combined = [...olderMessagesInState, ...merged, ...recentOptimistic];
                const seen = new Set();
                const deduplicated = combined.filter(m => {
                  if (!m || !m.id) return false;
                  if (seen.has(m.id)) return false;
                  seen.add(m.id);
                  if (combined.length > 1 && typeof m.id === 'string' && (m.id.startsWith('msg-t_') || m.id.startsWith('placeholder-'))) {
                    return false;
                  }
                  return true;
                });

                return deduplicated.sort((a, b) => {
                  const tA = a.timestamp || (a.created_time ? new Date(a.created_time).getTime() : 0);
                  const tB = b.timestamp || (b.created_time ? new Date(b.created_time).getTime() : 0);
                  return tA - tB;
                });
              })(),
              olderMessagesUrl: incoming.olderMessagesUrl !== undefined ? incoming.olderMessagesUrl : oldLead.olderMessagesUrl,
              hasMoreOlderMessages: incoming.hasMoreOlderMessages !== undefined ? incoming.hasMoreOlderMessages : oldLead.hasMoreOlderMessages
            };
          });

          // Brand new leads that were not in state yet
          const completelyNew = Array.from(incomingMap.values());
          newLeadsCount = completelyNew.length;
          if (newLeadsCount > 0) hasNewUpdates = true;

          const merged = [...completelyNew, ...updatedExisting];
          return sortLeadsByLatest(merged);
        });

        if (isSoundEnabled && (hasNewUpdates || !silent)) {
          playNotificationSound();
        }

        if (!silent || hasNewUpdates) {
          if (newLeadsCount > 0 && allNewLeads.length > 0) {
            setSelectedLeadId(allNewLeads[0].id);
          }
          setToastNotification(hasNewUpdates
            ? `🔔 มีข้อความใหม่เข้ามา! (${pageSummaries.join(', ')})`
            : `🎉 ซิงค์แชทสดสำเร็จ! รวม ${allNewLeads.length} แชทจริงจาก Facebook (${pageSummaries.join(', ')})`);
          setTimeout(() => setToastNotification(null), 5000);
        }
      }
    } catch (err) {
      if (!silent) alert(`ไม่สามารถดึงข้อมูลจาก Facebook API ได้: ${err.message}`);
    } finally {
      isSyncingFbRef.current = false;
      if (!silent) setIsSyncingFb(false);
    }
  };

  const [isRealtimeWebhookActive, setIsRealtimeWebhookActive] = useState(false);

  // Background Auto-sync effect:
  // - Supabase Realtime delivers incoming messages in <1s.
  // - Background polling is an occasional fallback (90s if realtime active, otherwise 45s).
  // - Pauses when tab is hidden or when user is actively typing reply.
  useEffect(() => {
    if (!isAutoSyncEnabled) return;
    const pollInterval = isRealtimeWebhookActive ? 90000 : 45000;
    const interval = setInterval(() => {
      if (document.hidden) return;
      if (replyTextRef.current && replyTextRef.current.trim() !== '') return;
      handleSyncRealFacebook(true);
    }, pollInterval);
    return () => clearInterval(interval);
  }, [isAutoSyncEnabled, isRealtimeWebhookActive]);

  // Sync on returning to the tab if user was away
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && isAutoSyncEnabled) {
        handleSyncRealFacebook(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isAutoSyncEnabled]);

  // Initial background sync on mount (after 1.5 seconds)
  useEffect(() => {
    const timer = setTimeout(() => {
      handleSyncRealFacebook(true);
    }, 1500);
    return () => clearTimeout(timer);
  }, []);

  // Subscribe to Instant 1-Second Real-Time Webhook Messages via Supabase Realtime
  useEffect(() => {
    const channel = supabase
      .channel('live-facebook-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'live_facebook_messages' },
        (payload) => {
          const newRow = payload.new;
          if (!newRow) return;

          console.log('⚡ [1-Second Realtime Event Received]:', newRow);
          setIsRealtimeWebhookActive(true);

          const timeStr = new Date(newRow.created_at || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          const dateStr = new Date(newRow.created_at || Date.now()).toISOString().slice(0, 10);

          // Parse attachments if delivered via Webhook
          const rawAtts = Array.isArray(newRow.attachments) ? newRow.attachments : [];
          const parsedAtts = rawAtts.map(att => normalizeAttachment(att)).filter(Boolean);

          let displayText = newRow.message_text;
          if (!displayText || displayText.startsWith('(') || displayText.includes('ส่งไฟล์แนบ')) {
            if (parsedAtts.length > 0) {
              if (parsedAtts.some(a => a.isSticker)) displayText = '🏷️ สติกเกอร์';
              else if (parsedAtts.some(a => a.type === 'image')) displayText = '🖼️ รูปภาพ';
              else if (parsedAtts.some(a => a.type === 'video')) displayText = '🎥 วิดีโอ';
              else displayText = '📎 ไฟล์แนบ';
            }
          }

          // Extract reply_to from webhook event if customer quoted a message
          const rawReplyTo = newRow.raw_event?.message?.reply_to || newRow.raw_event?.reply_to || newRow.reply_to;
          let webhookReplyTo = null;
          if (rawReplyTo) {
            const targetMid = rawReplyTo.mid || rawReplyTo.id;
            webhookReplyTo = {
              id: targetMid,
              mid: targetMid,
              text: rawReplyTo.message || rawReplyTo.text || '',
              sender: 'admin',
              name: 'คุณ (แอดมิน)'
            };
          }

          const newIncomingMessage = {
            id: newRow.message_mid || `msg-${Date.now()}`,
            sender: 'lead',
            text: displayText,
            attachments: parsedAtts,
            time: timeStr,
            created_time: newRow.created_at || new Date().toISOString(),
            timestamp: newRow.created_at ? new Date(newRow.created_at).getTime() : Date.now(),
            replyTo: webhookReplyTo
          };

          const isCommentEvent = !!newRow.raw_event?.isComment;
          const matchedPageName = newRow.raw_event?.pageName ||
            (newRow.page_id === REAL_GOOD_VIBES_PAGE_ID ? 'Good Vibes' :
              newRow.page_id === REAL_TAASEEGUN_PAGE_ID ? 'ทาสีกัน' :
                newRow.page_id === REAL_ROOMS_PAINTING_PAGE_ID ? 'RoomsPainting' :
                  newRow.page_id === REAL_TEXTURE_BEAR_PAGE_ID ? 'ช่างหมี เทกเจอร์' : 'เพจ Facebook');

          let isFound = false;

          setLeads((prev) => {
            const updated = prev.map((lead) => {
              const isMatch = (lead.customerPsid && lead.customerPsid === newRow.sender_psid) ||
                (lead.commentId && newRow.raw_event?.commentId && lead.commentId === newRow.raw_event.commentId) ||
                (lead.id && lead.id.includes(newRow.sender_psid)) ||
                (lead.name && newRow.sender_name && lead.name === newRow.sender_name);

              if (isMatch) {
                isFound = true;
                const existingMsgs = lead.messages || [];

                // Resolve quoted message details from conversation history
                if (newIncomingMessage.replyTo) {
                  const refMsg = existingMsgs.find(m => m.id === newIncomingMessage.replyTo.id || m.id === newIncomingMessage.replyTo.mid);
                  if (refMsg) {
                    newIncomingMessage.replyTo.text = refMsg.text || newIncomingMessage.replyTo.text;
                    newIncomingMessage.replyTo.sender = refMsg.sender;
                    newIncomingMessage.replyTo.name = refMsg.sender === 'admin' ? (refMsg.adminName || 'คุณ (แอดมิน)') : lead.name;
                    newIncomingMessage.replyTo.attachments = refMsg.attachments;
                  }
                  if (newIncomingMessage.id) {
                    saveReplyQuoteCache(newIncomingMessage.id, newIncomingMessage.replyTo);
                  }
                }

                if (existingMsgs.some(m => m.id === newIncomingMessage.id || (m.text === newIncomingMessage.text && m.time === newIncomingMessage.time))) {
                  return lead;
                }
                const now = Date.now();
                return {
                  ...lead,
                  inquiry: displayText,
                  date: `${dateStr} ${timeStr}`,
                  timestamp: now,
                  lastActivity: now,
                  updatedTime: new Date(now).toISOString(),
                  status: 'ทักใหม่ (New)',
                  customerPsid: newRow.sender_psid,
                  commentId: newRow.raw_event?.commentId || lead.commentId,
                  postId: newRow.raw_event?.postId || lead.postId,
                  sourceType: isCommentEvent ? 'post_comment' : lead.sourceType,
                  sourceTitle: isCommentEvent ? (newRow.raw_event?.postTitle || 'คอมเมนต์ใต้โพสต์') : lead.sourceTitle,
                  messages: [...existingMsgs, newIncomingMessage]
                };
              }
              return lead;
            });

            if (!isFound) {
              const now = Date.now();
              const brandNewLead = {
                id: isCommentEvent ? `fb-comment-${newRow.raw_event?.commentId || now}` : `fb-live-${newRow.sender_psid}`,
                name: newRow.sender_name || (isCommentEvent ? 'ลูกค้าใต้โพสต์' : `ลูกค้าใหม่ Facebook #${newRow.sender_psid.slice(-4)}`),
                platform: 'facebook',
                channel: newRow.page_id,
                channelName: matchedPageName,
                sourceType: isCommentEvent ? 'post_comment' : 'inbox',
                sourceTitle: isCommentEvent ? (newRow.raw_event?.postTitle || 'คอมเมนต์ใต้โพสต์') : 'Messenger Inbox (Live 1s)',
                sourceLink: isCommentEvent
                  ? `https://www.facebook.com/${newRow.raw_event?.postId || newRow.page_id}`
                  : `https://www.facebook.com/${newRow.page_id}/inbox/`,
                contact: isCommentEvent ? 'คอมเมนต์ใต้โพสต์ Facebook' : 'Facebook Messenger',
                inquiry: newRow.message_text,
                dealValue: 0,
                status: 'ทักใหม่ (New)',
                date: `${dateStr} ${timeStr}`,
                timestamp: now,
                lastActivity: now,
                updatedTime: new Date(now).toISOString(),
                followUpDate: null,
                admin: 'แอดมินเพจ',
                notes: isCommentEvent
                  ? `คอมเมนต์สดใต้โพสต์ (${newRow.raw_event?.commentId || ''}) เพจ ${matchedPageName}`
                  : `ทักสดผ่าน Webhook จากเพจ ${matchedPageName}`,
                isLiveFacebookLead: true,
                unreadCount: 1,
                tag: isCommentEvent ? '📝 คอมเมนต์ใต้โพสต์' : '⚡ ลูกค้าใหม่สดๆ 1 วิ',
                customerPsid: newRow.sender_psid,
                commentId: newRow.raw_event?.commentId || null,
                postId: newRow.raw_event?.postId || null,
                messages: [newIncomingMessage]
              };
              return sortLeadsByLatest([brandNewLead, ...updated]);
            }

            return sortLeadsByLatest(updated);
          });

          if (isSoundEnabled) {
            playNotificationSound();
          }

          setToastNotification(isCommentEvent
            ? `💬 [คอมเมนต์สดใต้โพสต์] จาก "${newRow.sender_name}" (${matchedPageName}): "${newRow.message_text}"`
            : `⚡ [สด 1 วินาที] ข้อความใหม่จาก "${newRow.sender_name || 'ลูกค้า'}" (${matchedPageName}): "${newRow.message_text}"`);
          setTimeout(() => setToastNotification(null), 6000);
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setIsRealtimeWebhookActive(true);
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isSoundEnabled]);

  const chatMessagesContainerRef = useRef(null);

  // Default active lead selection
  const activeLead = leads.find(l => l.id === selectedLeadId) || leads[0];
  const activeTheme = getPageTheme(activeLead?.channel);

  const [showScrollBottomBtn, setShowScrollBottomBtn] = useState(false);
  const [isLoadingOlderMessages, setIsLoadingOlderMessages] = useState(false);
  const isNearBottomRef = useRef(true);
  const prevLeadIdRef = useRef(activeLead?.id);
  const prevMsgCountRef = useRef(activeLead?.messages?.length || 0);

  // Track user scroll position in chat container
  const handleChatScroll = useCallback(() => {
    const el = chatMessagesContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const isNearBottom = distanceFromBottom < 100;
    isNearBottomRef.current = isNearBottom;
    setShowScrollBottomBtn(!isNearBottom);
  }, []);

  // Smooth scroll to bottom function for button or new sends
  const scrollToBottom = useCallback((behavior = 'smooth') => {
    if (chatMessagesContainerRef.current) {
      chatMessagesContainerRef.current.scrollTo({
        top: chatMessagesContainerRef.current.scrollHeight,
        behavior: behavior
      });
      isNearBottomRef.current = true;
      setShowScrollBottomBtn(false);
    }
  }, []);

  // Smart auto-scroll effect: does not interrupt reading when scrolled up 20-30 lines
  useEffect(() => {
    const el = chatMessagesContainerRef.current;
    if (!el) return;

    const leadChanged = activeLead?.id !== prevLeadIdRef.current;
    const currentMsgCount = activeLead?.messages?.length || 0;
    const prevMsgCount = prevMsgCountRef.current;
    const hasNewMessages = currentMsgCount > prevMsgCount;

    const latestMsg = activeLead?.messages?.[currentMsgCount - 1];
    const justSentByAdmin = latestMsg?.sender === 'admin' && hasNewMessages;

    if (leadChanged) {
      // Switched lead -> always jump immediately to bottom
      el.scrollTop = el.scrollHeight;
      isNearBottomRef.current = true;
      setShowScrollBottomBtn(false);
      prevLeadIdRef.current = activeLead?.id;
      prevMsgCountRef.current = currentMsgCount;
    } else if (justSentByAdmin) {
      // Admin sent message -> scroll to bottom smoothly
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      isNearBottomRef.current = true;
      setShowScrollBottomBtn(false);
      prevMsgCountRef.current = currentMsgCount;
    } else if (hasNewMessages) {
      // Incoming message from customer or sync
      if (isNearBottomRef.current) {
        // User was already at bottom, scroll down to show new message
        el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      }
      // If user was scrolled up reading earlier messages, DO NOT snap to bottom!
      prevMsgCountRef.current = currentMsgCount;
    } else {
      prevMsgCountRef.current = currentMsgCount;
    }
  }, [activeLead?.messages, activeLead?.id]);

  // Load older messages on demand
  const handleLoadOlderMessages = async () => {
    if (!activeLead?.olderMessagesUrl || isLoadingOlderMessages) return;
    setIsLoadingOlderMessages(true);
    const el = chatMessagesContainerRef.current;
    const previousScrollHeight = el ? el.scrollHeight : 0;
    const previousScrollTop = el ? el.scrollTop : 0;

    try {
      const olderData = await fetchOlderConversationMessages(
        activeLead.olderMessagesUrl,
        activeLead.channel,
        activeLead.channelName,
        activeLead.name,
        activeLead.convId,
        activeLead.activePageToken || ''
      );

      if (olderData && olderData.messages && olderData.messages.length > 0) {
        setLeads(prev => prev.map(l => {
          if (l.id !== activeLead.id) return l;
          const currentMsgs = l.messages || [];
          const currentIds = new Set(currentMsgs.map(m => m.id));
          const newOlder = olderData.messages.filter(m => !currentIds.has(m.id));
          return {
            ...l,
            messages: [...newOlder, ...currentMsgs],
            olderMessagesUrl: olderData.nextOlderUrl,
            hasMoreOlderMessages: !!olderData.nextOlderUrl
          };
        }));

        // Preserve scroll position so viewport doesn't jump
        requestAnimationFrame(() => {
          if (chatMessagesContainerRef.current) {
            const newScrollHeight = chatMessagesContainerRef.current.scrollHeight;
            chatMessagesContainerRef.current.scrollTop = (newScrollHeight - previousScrollHeight) + previousScrollTop;
          }
        });
      } else {
        // No more older messages
        setLeads(prev => prev.map(l => l.id === activeLead.id ? { ...l, olderMessagesUrl: null, hasMoreOlderMessages: false } : l));
      }
    } catch (err) {
      console.warn('Failed to load older messages:', err);
    } finally {
      setIsLoadingOlderMessages(false);
    }
  };

  // Reset quoting/reply state & lightbox when switching active conversations
  useEffect(() => {
    setReplyingToMessage(null);
    setLightboxData(null);
    setLightboxZoom(1);
    setLightboxRotation(0);
  }, [activeLead?.id]);

  // Extract all normal images across the current conversation in chronological order
  const getConversationImages = useCallback(() => {
    if (!activeLead?.messages) return [];
    const result = [];
    activeLead.messages.forEach((msg, mIdx) => {
      const isAdmin = msg.sender === 'admin';
      const sender = isAdmin ? (msg.adminName || 'คุณ (แอดมิน)') : (activeLead.name || 'ลูกค้า');
      const normalImgs = (msg.attachments || []).filter(a => a.type === 'image' && !a.isSticker && (a.url || a.previewUrl));
      normalImgs.forEach((att, attIdx) => {
        result.push({
          id: att.id || `img-${mIdx}-${attIdx}`,
          url: att.url || att.previewUrl,
          previewUrl: att.previewUrl || att.url,
          name: att.name || (normalImgs.length > 1 ? `รูปภาพที่ ${attIdx + 1}` : 'รูปภาพ'),
          date: msg.time || '',
          sender: sender,
          isAdmin: isAdmin,
          msgId: msg.id || `msg-${mIdx}`,
          messageTotal: normalImgs.length,
          messageImgIndex: attIdx
        });
      });
    });
    return result;
  }, [activeLead?.messages, activeLead?.name]);

  // Open Fullscreen Lightbox for an image
  const handleOpenImageLightbox = useCallback((clickedAtt, msg, clickedIndex = 0) => {
    const allImgs = getConversationImages();
    const isAdmin = msg?.sender === 'admin';
    const sender = isAdmin ? (msg?.adminName || 'คุณ (แอดมิน)') : (activeLead?.name || 'ลูกค้า');

    // Extract images specifically from this message
    const msgImgs = (msg?.attachments || [])
      .filter(a => a.type === 'image' && !a.isSticker && (a.url || a.previewUrl))
      .map((att, idx) => ({
        id: att.id || `msg-img-${msg?.id || 'm'}-${idx}`,
        url: att.url || att.previewUrl,
        previewUrl: att.previewUrl || att.url,
        name: att.name || (msg?.attachments?.length > 1 ? `รูปภาพที่ ${idx + 1}` : 'รูปภาพ'),
        date: msg?.time || '',
        sender: sender,
        isAdmin: isAdmin,
        msgId: msg?.id || '',
        messageTotal: msg?.attachments?.length || 1,
        messageImgIndex: idx
      }));

    const targetUrl = clickedAtt.url || clickedAtt.previewUrl;

    // Find index in all conversation images
    let targetIndexInAll = allImgs.findIndex(img =>
      (clickedAtt.id && img.id === clickedAtt.id) ||
      img.url === targetUrl ||
      img.previewUrl === targetUrl
    );
    if (targetIndexInAll === -1) {
      targetIndexInAll = 0;
    }

    setLightboxScope('all');
    setLightboxZoom(1);
    setLightboxRotation(0);
    setLightboxData({
      allImages: allImgs.length > 0 ? allImgs : msgImgs,
      msgImages: msgImgs,
      images: allImgs.length > 0 ? allImgs : msgImgs,
      currentIndex: targetIndexInAll,
      activeMsgId: msg?.id
    });
  }, [getConversationImages, activeLead?.name]);

  // Previous image in Lightbox (loops around)
  const handlePrevLightboxImage = useCallback(() => {
    setLightboxData(prev => {
      if (!prev || !prev.images || prev.images.length <= 1) return prev;
      const newIdx = (prev.currentIndex - 1 + prev.images.length) % prev.images.length;
      return { ...prev, currentIndex: newIdx };
    });
    setLightboxZoom(1);
    setLightboxRotation(0);
  }, []);

  // Next image in Lightbox (loops around)
  const handleNextLightboxImage = useCallback(() => {
    setLightboxData(prev => {
      if (!prev || !prev.images || prev.images.length <= 1) return prev;
      const newIdx = (prev.currentIndex + 1) % prev.images.length;
      return { ...prev, currentIndex: newIdx };
    });
    setLightboxZoom(1);
    setLightboxRotation(0);
  }, []);

  // Jump to specific index in Lightbox
  const handleSelectLightboxIndex = useCallback((index) => {
    setLightboxData(prev => {
      if (!prev || !prev.images || index < 0 || index >= prev.images.length) return prev;
      return { ...prev, currentIndex: index };
    });
    setLightboxZoom(1);
    setLightboxRotation(0);
  }, []);

  // Switch between All Images and Message Images
  const handleToggleLightboxScope = useCallback((newScope) => {
    if (!lightboxData) return;
    setLightboxScope(newScope);
    setLightboxZoom(1);
    setLightboxRotation(0);

    const targetList = newScope === 'message' && lightboxData.msgImages?.length > 0
      ? lightboxData.msgImages
      : lightboxData.allImages;

    const currentActiveImg = lightboxData.images[lightboxData.currentIndex];
    let newIdx = 0;
    if (currentActiveImg) {
      const found = targetList.findIndex(img =>
        img.id === currentActiveImg.id ||
        img.url === currentActiveImg.url ||
        img.previewUrl === currentActiveImg.url
      );
      if (found !== -1) newIdx = found;
    }

    setLightboxData(prev => ({
      ...prev,
      images: targetList,
      currentIndex: newIdx
    }));
  }, [lightboxData]);

  // Keyboard navigation & controls for Lightbox
  useEffect(() => {
    if (!lightboxData) return;
    const handleKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if (e.key === 'Escape') {
        setLightboxData(null);
        setLightboxZoom(1);
        setLightboxRotation(0);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrevLightboxImage();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNextLightboxImage();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        setLightboxZoom(z => Math.min(z + 0.5, 3));
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        setLightboxZoom(z => Math.max(z - 0.5, 1));
      } else if (e.key === '0') {
        e.preventDefault();
        setLightboxZoom(1);
        setLightboxRotation(0);
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        setLightboxRotation(r => (r + 90) % 360);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxData, handlePrevLightboxImage, handleNextLightboxImage]);

  // Auto-scroll active thumbnail into view
  useEffect(() => {
    if (lightboxData && lightboxThumbnailsRef.current) {
      const activeThumb = lightboxThumbnailsRef.current.querySelector('[data-active="true"]');
      if (activeThumb) {
        activeThumb.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    }
  }, [lightboxData?.currentIndex, lightboxData?.images]);

  // Touch Swipe for Mobile & Tablet
  const handleLightboxTouchStart = (e) => {
    if (e.touches && e.touches[0]) {
      lightboxTouchStartX.current = e.touches[0].clientX;
      lightboxTouchStartY.current = e.touches[0].clientY;
    }
  };

  const handleLightboxTouchEnd = (e) => {
    if (lightboxTouchStartX.current === null) return;
    if (e.changedTouches && e.changedTouches[0]) {
      const diffX = e.changedTouches[0].clientX - lightboxTouchStartX.current;
      const diffY = e.changedTouches[0].clientY - lightboxTouchStartY.current;
      if (Math.abs(diffX) > 35 && Math.abs(diffX) > Math.abs(diffY)) {
        if (diffX > 0) {
          handlePrevLightboxImage();
        } else {
          handleNextLightboxImage();
        }
      }
    }
    lightboxTouchStartX.current = null;
    lightboxTouchStartY.current = null;
  };

  // Auto-expand chat input textarea to show 4-5 lines comfortably and adjust smoothly
  useEffect(() => {
    if (chatInputRef.current) {
      chatInputRef.current.style.height = 'auto';
      const targetMin = isMobile ? 80 : 105;
      const scrollH = chatInputRef.current.scrollHeight;
      const newHeight = Math.max(targetMin, Math.min(scrollH, 220));
      chatInputRef.current.style.height = `${newHeight}px`;
    }
  }, [replyText, isMobile]);

  // Check if a lead has follow-up due
  const isFollowUpDue = (followUpDate) => {
    if (!followUpDate) return false;
    const target = new Date(followUpDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return target <= today;
  };

  // Helper to determine if a conversation has been replied to (our team/admin answered last)
  const isLeadReplied = (lead) => {
    if (!lead) return false;

    const msgs = lead.messages;
    if (Array.isArray(msgs) && msgs.length > 0) {
      // Filter out synthetic fallback snippet placeholders if thread has real messages
      const validMsgs = msgs.filter(m => {
        if (!m) return false;
        const mid = String(m.id || '');
        if (msgs.length > 1 && (mid.startsWith('msg-t_') || mid.startsWith('placeholder-') || mid === `msg-${lead.convId}` || mid === `msg-${lead.id}`)) {
          return false;
        }
        return true;
      });

      if (validMsgs.length > 0) {
        // Sort chronologically by timestamp
        const sorted = [...validMsgs].sort((a, b) => {
          const tA = a.timestamp || (a.created_time ? new Date(a.created_time).getTime() : 0);
          const tB = b.timestamp || (b.created_time ? new Date(b.created_time).getTime() : 0);
          return tA - tB;
        });

        // Find latest admin message timestamp and latest customer message timestamp
        let lastAdminTime = 0;
        let lastCustomerTime = 0;

        for (const m of sorted) {
          const t = m.timestamp || (m.created_time ? new Date(m.created_time).getTime() : 0);
          const isAdmin = m.sender === 'admin' || m.sender_type === 'admin' || m.sender_type === 'page' || m.is_echo;
          if (isAdmin) {
            if (t > lastAdminTime) lastAdminTime = t;
          } else {
            if (t > lastCustomerTime) lastCustomerTime = t;
          }
        }

        // If admin message exists and is at or after the customer message => answered
        if (lastAdminTime > 0 && lastAdminTime >= lastCustomerTime) {
          return true;
        }

        // If customer sent a newer message after the admin's reply => waiting for reply
        if (lastCustomerTime > lastAdminTime) {
          return false;
        }

        const lastMsg = sorted[sorted.length - 1];
        if (lastMsg) {
          return lastMsg.sender === 'admin' || lastMsg.sender_type === 'admin' || lastMsg.sender_type === 'page';
        }
      }
    }

    // Check if status was explicitly progressed beyond 'ทักใหม่'
    const status = (lead.status || '').trim();
    if (
      status.includes('ติดต่อ') ||
      status.includes('ตอบแล้ว') ||
      status.includes('เสนอราคา') ||
      status.includes('นัด') ||
      status.includes('มัดจำ') ||
      status.includes('ปิดการขาย') ||
      status.includes('สำเร็จ') ||
      status.includes('ส่งงาน')
    ) {
      return true;
    }

    // If no message thread yet, inquiry was initiated by customer => unreplied
    return false;
  };

  // Helper: Only consider activity within the last 7 days (cut out old conversations from long ago)
  const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
  const isLeadWithinLast7Days = (lead) => {
    if (!lead) return false;
    const ts = getLeadTimestamp(lead);
    if (!ts || isNaN(ts)) return false;
    const diff = Date.now() - ts;
    return diff >= -86400000 && diff <= SEVEN_DAYS_MS;
  };

  // Filter conversations and sort so the TRULY latest activity is on top across all pages
  const filteredConversations = useMemo(() => {
    return sortLeadsByLatest(
      leads.filter(lead => {
        const q = (searchQuery || '').trim().toLowerCase();

        let matchesSearch = true;
        if (q) {
          const matchesName = (lead.name || '').toLowerCase().includes(q);
          const matchesInquiry = (lead.inquiry || '').toLowerCase().includes(q);
          const matchesSourceTitle = (lead.sourceTitle || '').toLowerCase().includes(q);
          const matchesNotes = (lead.notes || '').toLowerCase().includes(q);
          const matchesContact = (lead.contact || '').toLowerCase().includes(q) || (lead.phone || '').toLowerCase().includes(q) || (lead.lineId || '').toLowerCase().includes(q);
          const matchesStatus = (lead.status || '').toLowerCase().includes(q);
          const matchesChannelName = (lead.channelName || '').toLowerCase().includes(q);
          const matchesCustomerRole = (lead.customerRole || '').toLowerCase().includes(q);

          // Search through all messages in thread (customer + admin messages, reply quotes, file attachments)
          const matchesMessages = Array.isArray(lead.messages) && lead.messages.some(m => {
            if (!m) return false;
            if (typeof m.text === 'string' && m.text.toLowerCase().includes(q)) return true;
            if (typeof m.adminName === 'string' && m.adminName.toLowerCase().includes(q)) return true;
            if (typeof m.replyTo?.text === 'string' && m.replyTo.text.toLowerCase().includes(q)) return true;
            if (Array.isArray(m.attachments) && m.attachments.some(att =>
              (typeof att?.name === 'string' && att.name.toLowerCase().includes(q)) ||
              (typeof att?.type === 'string' && att.type.toLowerCase().includes(q))
            )) return true;
            return false;
          });

          matchesSearch = matchesName || matchesInquiry || matchesSourceTitle || matchesNotes || matchesContact || matchesStatus || matchesChannelName || matchesCustomerRole || matchesMessages;
        }

        let matchesType = true;
        if (filterType === 'due_followup') {
          matchesType = isLeadWithinLast7Days(lead) && (isFollowUpDue(lead.followUpDate) || detectFollowUpStatus(lead).needsFollowUp);
        } else if (filterType === 'unreplied') {
          matchesType = isLeadWithinLast7Days(lead) && !isLeadReplied(lead);
        } else if (filterType === 'replied') {
          matchesType = isLeadWithinLast7Days(lead) && isLeadReplied(lead);
        } else if (filterType !== 'all') {
          matchesType = lead.sourceType === filterType;
        }

        const matchesChannel = filterChannel === 'all' || (filterChannel === 'all-fb' ? lead.platform === 'facebook' : lead.channel === filterChannel);

        return matchesSearch && matchesType && matchesChannel;
      })
    );
  }, [leads, searchQuery, filterType, filterChannel]);

  // Intent analysis of current active lead
  const currentIntent = activeLead ? analyzeMessageIntent(
    activeLead.messages && activeLead.messages.length > 0
      ? activeLead.messages[activeLead.messages.length - 1].text
      : activeLead.inquiry
  ) : null;

  // AI Intelligence: TL;DR Summary, Deal Closing Score (0-100%), and Smart Follow-Up
  const activeChatSummary = useMemo(() => activeLead ? generateChatSummary(activeLead) : '', [activeLead]);
  const activeClosingScore = useMemo(() => activeLead ? analyzeClosingScore(activeLead) : null, [activeLead]);
  const activeFollowUp = useMemo(() => activeLead ? detectFollowUpStatus(activeLead) : null, [activeLead]);

  // 24-Hour Standard Messaging Window Status (Facebook Platform Policy)
  const messengerWindowStatus = useMemo(() => {
    if (!activeLead) return { isOutside24h: false, label: "" };

    // Post comments have their own public reply / 1-time private reply flow
    if (activeLead.sourceType === "post_comment") {
      return { isComment: true, isOutside24h: false };
    }

    const messages = activeLead.messages || [];
    const lastCustomerMsg = [...messages].reverse().find(m => m.sender === "lead" || m.sender === "customer");

    if (!lastCustomerMsg) {
      return {
        isOutside24h: true,
        hoursAgoText: "ไม่พบข้อความจากลูกค้า",
        remainingText: "0 ชม.",
        isExpired: true
      };
    }

    const rawTime = lastCustomerMsg.created_time || lastCustomerMsg.timestamp;
    const timestamp = rawTime ? new Date(rawTime).getTime() : NaN;
    if (isNaN(timestamp)) {
      return { isOutside24h: false, hoursAgoText: "", remainingText: "24 ชม.", isExpired: false };
    }

    const elapsedMs = Date.now() - timestamp;
    const elapsedHours = elapsedMs / (1000 * 60 * 60);
    const isOutside = elapsedHours > 24;
    const remainingHours = Math.max(0, 24 - elapsedHours);

    const hoursAgoText = elapsedHours < 1
      ? `${Math.max(1, Math.round(elapsedHours * 60))} นาที`
      : elapsedHours < 24
        ? `${elapsedHours.toFixed(1)} ชม.`
        : `${Math.floor(elapsedHours / 24)} วัน ${(elapsedHours % 24).toFixed(0)} ชม.`;

    const remainingText = remainingHours < 1
      ? `${Math.max(1, Math.round(remainingHours * 60))} นาที`
      : `${remainingHours.toFixed(1)} ชม.`;

    return {
      isOutside24h: isOutside,
      hoursAgoText,
      remainingText,
      lastCustomerMsgTime: lastCustomerMsg.time || lastCustomerMsg.created_time,
      isExpired: isOutside
    };
  }, [activeLead]);

  // Extract specific thread ID or item ID for Meta Business Suite deep link
  const selectedItemId = useMemo(() => {
    if (!activeLead) return null;

    // 1. Post Comment: use commentId if available
    if (activeLead.sourceType === "post_comment" && activeLead.commentId) {
      return activeLead.commentId;
    }

    // 2. Messenger Chat: find thread ID (e.g. "t_23999228093057841")
    const rawConv = activeLead.convId || (activeLead.id && String(activeLead.id).startsWith("fb-live-") ? String(activeLead.id).replace("fb-live-", "") : null);
    if (rawConv) {
      return rawConv.startsWith("t_") ? rawConv : "t_" + rawConv;
    }

    // 3. Fallback to Customer PSID
    if (activeLead.customerPsid) {
      return activeLead.customerPsid;
    }

    return null;
  }, [activeLead]);

  // Direct deep-link URLs to Meta Business Suite Inbox for this specific customer
  const metaBusinessSuiteUrl = useMemo(() => {
    if (!activeLead?.channel) return "https://business.facebook.com/latest/inbox/all";
    const pageId = activeLead.channel;

    if (activeLead.sourceType === "post_comment") {
      if (activeLead.commentId) {
        return "https://business.facebook.com/latest/inbox/fb_comments?asset_id=" + pageId + "&mailbox_id=" + pageId + "&selected_item_id=" + encodeURIComponent(activeLead.commentId);
      }
      return "https://business.facebook.com/latest/inbox/fb_comments?asset_id=" + pageId + "&mailbox_id=" + pageId;
    }

    if (selectedItemId) {
      return "https://business.facebook.com/latest/inbox/messenger?asset_id=" + pageId + "&mailbox_id=" + pageId + "&selected_item_id=" + encodeURIComponent(selectedItemId);
    }

    return "https://business.facebook.com/latest/inbox/messenger?asset_id=" + pageId + "&mailbox_id=" + pageId;
  }, [activeLead?.channel, activeLead?.sourceType, activeLead?.commentId, selectedItemId]);

  // Direct Facebook Page Inbox link as reliable fallback
  const facebookPageInboxUrl = useMemo(() => {
    if (!activeLead?.channel) return null;
    const pageId = activeLead.channel;
    if (selectedItemId) {
      return "https://www.facebook.com/" + pageId + "/inbox/?selected_item_id=" + encodeURIComponent(selectedItemId);
    }
    return "https://www.facebook.com/" + pageId + "/inbox/";
  }, [activeLead?.channel, selectedItemId]);

  const handleOpenMetaBusinessSuite = useCallback((customUrl) => {
    const targetUrl = customUrl || metaBusinessSuiteUrl;
    if (replyText.trim()) {
      try {
        navigator.clipboard.writeText(replyText.trim());
        setToastNotification(`📋 คัดลอกข้อความของ "${activeLead?.name || "ลูกค้า"}" แล้ว! วาง (Ctrl+V) ใน Meta ได้เลย`);
        setTimeout(() => setToastNotification(null), 6000);
      } catch (err) {
        console.warn("Clipboard error:", err);
      }
    } else {
      setToastNotification(`🔗 กำลังเปิดหน้าแชทของ "${activeLead?.name || "ลูกค้า"}" ใน Meta Business Suite...`);
      setTimeout(() => setToastNotification(null), 4000);
    }
    window.open(targetUrl, "_blank", "noopener,noreferrer");
  }, [replyText, metaBusinessSuiteUrl, activeLead?.name]);

  const handleApplyFollowUpTemplate = (templateText) => {
    setReplyText(templateText);
    if (chatInputRef.current) {
      chatInputRef.current.focus();
    }
  };

  const handleDismissFollowUp = (leadId) => {
    setDismissedFollowUps(prev => ({ ...prev, [leadId]: true }));
  };

  const handleDismiss24hBanner = (leadId) => {
    if (!leadId) return;
    setDismissed24hBanners(prev => ({ ...prev, [leadId]: true }));
  };

  // Reply & Quoting Action Handlers
  const handleStartReply = (msg) => {
    if (!msg) return;
    setReplyingToMessage({
      id: msg.id,
      mid: msg.mid || msg.id,
      sender: msg.sender,
      name: msg.sender === 'admin' ? (msg.adminName || 'คุณ (แอดมิน)') : activeLead.name,
      text: msg.text || (msg.attachments?.length > 0 ? (msg.attachments[0].type === 'image' ? '🖼️ รูปภาพ' : '📎 ไฟล์แนบ') : 'ข้อความ'),
      attachments: msg.attachments || [],
      time: msg.time
    });
    if (chatInputRef.current) {
      chatInputRef.current.focus();
    }
  };

  const handleCancelReply = () => {
    setReplyingToMessage(null);
  };

  // Helper to extract admin reaction from a message
  const getAdminReaction = (msg) => {
    if (!msg) return null;
    const list = Array.isArray(msg.reactions)
      ? msg.reactions
      : (msg.reaction ? (typeof msg.reaction === 'string' ? [{ emoji: msg.reaction, by: 'admin' }] : [msg.reaction]) : []);
    return list.find(r => r.by === 'admin') || null;
  };

  // Helper to aggregate reaction groups for display (e.g. { emoji: '❤️', count: 1, byAdmin: true, users: [...] })
  const getReactionGroups = (msg) => {
    if (!msg) return [];
    const list = Array.isArray(msg.reactions)
      ? msg.reactions
      : (msg.reaction ? (typeof msg.reaction === 'string' ? [{ emoji: msg.reaction, by: 'admin' }] : [msg.reaction]) : []);

    const map = new Map();
    list.forEach(r => {
      const em = r.emoji;
      if (!em) return;
      if (!map.has(em)) {
        map.set(em, { emoji: em, count: 0, byAdmin: false, users: [] });
      }
      const item = map.get(em);
      item.count += 1;
      if (r.by === 'admin') item.byAdmin = true;
      if (r.userName) item.users.push(r.userName);
    });
    return Array.from(map.values());
  };

  // Toggle reaction (Heart ❤️, Like 👍, or any emoji) on customer/admin messages
  const handleToggleReaction = async (msg, emoji = '❤️') => {
    if (!activeLead || !msg) return;
    setActiveReactionPickerMid(null);

    const currentReactions = Array.isArray(msg.reactions)
      ? [...msg.reactions]
      : (msg.reaction ? (typeof msg.reaction === 'string' ? [{ emoji: msg.reaction, by: 'admin' }] : [msg.reaction]) : []);

    const adminIdx = currentReactions.findIndex(r => r.by === 'admin');
    let newReactions = [];
    let isRemoving = false;

    if (adminIdx !== -1) {
      if (currentReactions[adminIdx].emoji === emoji) {
        // Toggle off if already selected
        newReactions = currentReactions.filter((_, i) => i !== adminIdx);
        isRemoving = true;
      } else {
        // Switch to new reaction
        newReactions = currentReactions.map((r, i) => i === adminIdx ? { ...r, emoji, timestamp: Date.now() } : r);
      }
    } else {
      // Add new reaction
      newReactions = [
        ...currentReactions,
        {
          emoji,
          by: 'admin',
          userName: currentUser?.name || 'แอดมินเพจ',
          timestamp: Date.now()
        }
      ];
    }

    // 1. Optimistic UI update in leads state
    const updatedMessages = (activeLead.messages || []).map(m => {
      if (m.id === msg.id || (m.timestamp === msg.timestamp && m.text === msg.text)) {
        return {
          ...m,
          reactions: newReactions,
          reaction: newReactions.length > 0 ? newReactions[0].emoji : null
        };
      }
      return m;
    });

    const updatedLead = {
      ...activeLead,
      messages: updatedMessages
    };

    setLeads(prev => prev.map(l => l.id === activeLead.id ? updatedLead : l));

    // 2. Asynchronously sync to Facebook Graph API in background
    try {
      const pageId = activeLead.channel;
      const recipientPsid = activeLead.customerPsid || (activeLead.id?.startsWith('fb-live-') ? activeLead.id.replace('fb-live-', '') : null);
      const pageToken = activeLead.activePageToken || null;

      if (pageId) {
        if (msg.isComment || activeLead.sourceType === 'post_comment') {
          const commentId = msg.commentId || msg.id;
          if (commentId && !commentId.startsWith('msg-') && !commentId.startsWith('placeholder-')) {
            sendFacebookCommentReaction(pageId, commentId, emoji, isRemoving, pageToken).catch(err => {
              console.warn('Comment reaction background sync notice:', err);
            });
          }
        } else if (recipientPsid && msg.id && !msg.id.startsWith('msg-') && !msg.id.startsWith('placeholder-')) {
          sendFacebookMessageReaction(pageId, recipientPsid, msg.id, emoji, isRemoving, pageToken).catch(err => {
            console.warn('Messenger reaction background sync notice:', err);
          });
        }
      }
    } catch (err) {
      console.warn('Facebook reaction API error (ignored):', err);
    }
  };

  // Helper to determine if an admin message has been read by the customer
  const isCustomerMessageRead = (msg, msgIdx, allMessages, lead) => {
    if (!msg || msg.sender !== 'admin') return false;

    // 1. Explicit read flags
    if (msg.isRead === true || msg.read === true || msg.status === 'read' || msg.seen === true) {
      return true;
    }

    const msgTime = msg.timestamp || (msg.created_time ? new Date(msg.created_time).getTime() : 0);

    // 2. Facebook Webhook watermark on lead
    const watermark = lead?.readWatermark || lead?.customerReadWatermark || lead?.read_watermark;
    if (watermark && msgTime > 0 && msgTime <= watermark) {
      return true;
    }

    // 3. Customer Reply Heuristic:
    // Any admin message followed by any customer message in the conversation has been read
    if (Array.isArray(allMessages) && allMessages.length > 0) {
      const hasLaterCustomerMsg = allMessages.slice(msgIdx + 1).some(m => {
        return m.sender === 'lead' || m.sender === 'customer' || m.isCustomer === true;
      });
      if (hasLaterCustomerMsg) return true;
    }

    return false;
  };

  const handleScrollToMessage = (targetMsgId) => {
    if (!targetMsgId) return;
    const el = document.getElementById(`msg-bubble-${targetMsgId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.style.transition = 'transform 0.25s ease, box-shadow 0.25s ease';
      el.style.transform = 'scale(1.03)';
      el.style.boxShadow = '0 0 0 3px #3b82f6';
      setTimeout(() => {
        el.style.transform = 'scale(1.0)';
        el.style.boxShadow = 'none';
      }, 1400);
    }
  };

  // Handle Send Message & Attachments (Supports Multiple Photos/Files)
  const handleSendMessage = async (e) => {
    e?.preventDefault();
    if ((!replyText.trim() && selectedAttachments.length === 0) || !activeLead) return;

    // Check 24-Hour Messenger Policy Window
    if (activeLead?.isLiveFacebookLead && activeLead.sourceType !== "post_comment" && messengerWindowStatus.isOutside24h && replyMode === "inbox") {
      const confirmSend = window.confirm(
        `⚠️ แจ้งเตือนข้อจำกัดของ Facebook:\n\nลูกค้า "${activeLead.name}" ไม่ได้ส่งข้อความมาเกิน 24 ชั่วโมงแล้ว (ล่าสุดเมื่อ ${messengerWindowStatus.hoursAgoText}ที่แล้ว)\n\nตามนโยบายความปลอดภัย Meta ระบบภายนอกจะไม่สามารถส่งข้อความถึงลูกค้าได้และจะถูกปฏิเสธ\n\n- กด "ตกลง (OK)" เพื่อลองส่งต่อไป\n- กด "ยกเลิก (Cancel)" เพื่อเปิดตอบใน Meta Business Suite โดยตรง (ระบบคัดลอกข้อความที่คุณพิมพ์ไว้ให้อัตโนมัติ)`
      );
      if (!confirmSend) {
        handleOpenMetaBusinessSuite();
        return;
      }
    }

    const messageTextToSend = replyText.trim();
    const attachmentsToSend = [...selectedAttachments];

    // Build optimistic attachments array for immediate UI render
    const optimisticAttachments = attachmentsToSend.map((att, idx) => ({
      id: `att-admin-${Date.now()}-${idx}`,
      type: att.type,
      name: att.name,
      size: att.size,
      url: att.previewUrl || (att.file ? URL.createObjectURL(att.file) : null),
      previewUrl: att.previewUrl || (att.file ? URL.createObjectURL(att.file) : null)
    }));

    let displayMsgText = messageTextToSend;
    if (!displayMsgText && optimisticAttachments.length > 0) {
      displayMsgText = optimisticAttachments.length === 1
        ? (optimisticAttachments[0].type === 'image' ? '🖼️ รูปภาพ' : '📎 ไฟล์แนบ')
        : `🖼️ รูปภาพแนบ (${optimisticAttachments.length} รูป)`;
    }

    const replyContext = replyingToMessage ? {
      id: replyingToMessage.id,
      mid: replyingToMessage.mid || replyingToMessage.id,
      sender: replyingToMessage.sender,
      name: replyingToMessage.name,
      text: replyingToMessage.text,
      attachments: replyingToMessage.attachments || []
    } : null;

    const newMessage = {
      id: `msg-${Date.now()}`,
      sender: 'admin',
      text: displayMsgText,
      attachments: optimisticAttachments,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      adminName: activeAdminName,
      isCommentReply: replyMode === 'comment',
      replyTo: replyContext,
      created_time: new Date().toISOString(),
      timestamp: Date.now()
    };

    // Save reply quote to cache immediately
    if (replyContext) {
      saveReplyQuoteCache(newMessage.id, replyContext);
      saveReplyQuoteCache(`${activeLead.id}_${newMessage.text}`, replyContext);
    }

    const now = Date.now();
    const pad = (n) => String(n).padStart(2, '0');
    const d = new Date(now);
    const localDateStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;

    const updatedLeads = leads.map(lead => {
      if (lead.id === activeLead.id) {
        const existingMessages = lead.messages || [];
        const nextStatus = lead.status.includes('New') || lead.status.includes('ทักใหม่')
          ? 'ติดต่อกลับแล้ว (Contacted)'
          : lead.status;

        return {
          ...lead,
          status: nextStatus,
          inquiry: displayMsgText || lead.inquiry,
          date: localDateStr,
          timestamp: now,
          lastActivity: now,
          updatedTime: new Date(now).toISOString(),
          messages: [...existingMessages, newMessage]
        };
      }
      return lead;
    });

    setLeads(sortLeadsByLatest(updatedLeads));
    setReplyText('');
    setReplyingToMessage(null);
    handleClearAllAttachments();

    // Deliver message via secure backend serverless proxy /api/facebook
    const pageId = activeLead.channel;
    const pageToken = activeLead.activePageToken || '';

    if (pageId || pageToken) {
      setIsSendingAttachment(true);
      try {
        if (activeLead.sourceType === 'post_comment' && activeLead.commentId) {
          if (attachmentsToSend.length > 0 && attachmentsToSend[0]?.file) {
            // Reply under comment with 1st photo
            await replyToFacebookCommentWithAttachment(pageToken, activeLead.commentId, attachmentsToSend[0].file, messageTextToSend, pageId);
            setToastNotification(`✅ ตอบกลับพร้อมแนบรูปภาพใต้คอมเมนต์ของ "${activeLead.name}" สำเร็จ!`);
          } else {
            if (replyMode === 'comment') {
              // 1. Reply publicly under the Facebook Post Comment
              await replyToFacebookComment(pageToken, activeLead.commentId, messageTextToSend, pageId);
              setToastNotification(`✅ ตอบกลับใต้คอมเมนต์ของ "${activeLead.name}" หน้าเพจสำเร็จแล้ว!`);
            } else {
              // 2. Reply privately into customer's Messenger Inbox from the comment
              await sendFacebookPrivateReply(pageToken, activeLead.commentId, messageTextToSend, pageId);
              setToastNotification(`✅ ส่งข้อความส่วนตัวเข้า Inbox ของ "${activeLead.name}" สำเร็จ!`);
            }
          }
        } else if (replyMode === 'inbox') {
          if (!activeLead.customerPsid) {
            throw new Error('ไม่พบ Facebook Customer ID (PSID) ของลูกค้ารายนี้');
          }
          // 3. Regular Messenger Inbox reply - Send all photos sequentially
          const filesToSend = attachmentsToSend.filter(a => a.file);
          if (filesToSend.length > 0) {
            const isAllImages = filesToSend.every(f => f.file?.type?.startsWith('image/'));
            for (let i = 0; i < filesToSend.length; i++) {
              setSendingProgress({ current: i + 1, total: filesToSend.length });
              const itemTypeLabel = filesToSend[i].file?.type?.startsWith('image/')
                ? 'รูปภาพ'
                : (filesToSend[i].file?.type === 'application/pdf' ? 'ไฟล์ PDF' : 'ไฟล์เอกสาร');
              setToastNotification(`🚀 กำลังส่ง${itemTypeLabel} (${i + 1}/${filesToSend.length}) เข้า Facebook Messenger...`);
              await sendFacebookAttachment(pageToken, activeLead.customerPsid, filesToSend[i].file, pageId);
            }
            // If admin also entered text, send text message as well
            if (messageTextToSend) {
              const sendRes = await sendFacebookMessengerReply(pageToken, activeLead.customerPsid, messageTextToSend, replyContext?.mid || replyContext?.id, pageId);
              if (sendRes?.message_id && replyContext) {
                saveReplyQuoteCache(sendRes.message_id, replyContext);
              }
            }
            const successLabel = isAllImages
              ? `รูปภาพ ${filesToSend.length} รูป`
              : `ไฟล์แนบ ${filesToSend.length} รายการ`;
            setToastNotification(`✅ ส่ง${successLabel}ตรงเข้า Facebook Messenger ของ "${activeLead.name}" สำเร็จเรียบร้อย!`);
          } else {
            const sendRes = await sendFacebookMessengerReply(pageToken, activeLead.customerPsid, messageTextToSend, replyContext?.mid || replyContext?.id, pageId);
            if (sendRes?.message_id && replyContext) {
              saveReplyQuoteCache(sendRes.message_id, replyContext);
            }
            setToastNotification(`✅ ส่งข้อความตรงเข้า Facebook Messenger ของ "${activeLead.name}" สำเร็จ!`);
          }
        }
        setTimeout(() => setToastNotification(null), 5000);
      } catch (sendErr) {
        console.warn('Facebook reply warning:', sendErr);
        const errMsg = sendErr.message || 'ส่งผ่าน API ไม่สำเร็จ';
        setToastNotification(`⚠️ ส่งไม่ถึงลูกค้า: ${errMsg}`);
        setTimeout(() => setToastNotification(null), 8000);

        // Mark message as failed in UI so admin is aware
        setLeads(prev => prev.map(l => {
          if (l.id === activeLead.id) {
            const updated = (l.messages || []).map(m => {
              if (m.id === newMessage.id) {
                return { ...m, failed: true, error: errMsg };
              }
              return m;
            });
            return { ...l, messages: updated };
          }
          return l;
        }));
      } finally {
        setIsSendingAttachment(false);
        setSendingProgress(null);
      }
    }

    // Schedule background sync 3 seconds after sending to immediately pull any incoming response
    setTimeout(() => {
      handleSyncRealFacebook(true);
    }, 3000);
  };

  // AI Smart Draft Reply Generator
  const handleGenerateAiDraft = () => {
    if (!activeLead) return;
    setIsAiGenerating(true);
    setTimeout(() => {
      const draft = generateAIDraftReply(activeLead);
      setReplyText(draft);
      setIsAiGenerating(false);
    }, 400);
  };

  // Quick Reply Template inserter
  const handleApplyQuickReply = (text) => {
    setReplyText(prev => prev ? `${prev} ${text}` : text);
  };

  // Set Follow-up Date Helper
  const handleSetFollowUpDays = (days) => {
    if (!activeLead) return;
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + days);
    const dateStr = targetDate.toISOString().slice(0, 10);
    handleUpdateLeadField('followUpDate', dateStr);
    setToastNotification(`ตั้งเตือนติดตามผลกับ "${activeLead.name}" วันที่ ${dateStr} เรียบร้อยแล้ว`);
    setTimeout(() => setToastNotification(null), 3000);
  };

  // Update Lead Field
  const handleUpdateLeadField = (field, value) => {
    if (!activeLead) return;
    setLeads(prev => prev.map(l => l.id === activeLead.id ? { ...l, [field]: value } : l));
  };

  // Toggle / manual mark as replied or unreplied
  const handleToggleMarkReplied = (targetLead, markAsReplied) => {
    if (!targetLead) return;
    const now = Date.now();
    const newStatus = markAsReplied
      ? (targetLead.status && (targetLead.status.includes('ทักใหม่') || targetLead.status.includes('New')) ? 'ติดต่อกลับแล้ว (Contacted)' : targetLead.status)
      : 'ทักใหม่ (New)';

    setLeads(prev => prev.map(l => {
      if (l.id === targetLead.id) {
        const cleanedMsgs = (l.messages || []).filter(m => {
          if (!m) return false;
          const mid = String(m.id || '');
          if (l.messages.length > 1 && (mid.startsWith('msg-t_') || mid.startsWith('placeholder-'))) {
            return false;
          }
          return true;
        });

        return {
          ...l,
          status: newStatus,
          unreadCount: markAsReplied ? 0 : 1,
          messages: cleanedMsgs,
          lastActivity: now
        };
      }
      return l;
    }));

    setToastNotification(markAsReplied
      ? `✅ ทำเครื่องหมายว่าตอบลูกค้า "${targetLead.name}" เรียบร้อยแล้ว`
      : `⚠️ เปลี่ยนสถานะของ "${targetLead.name}" เป็นรอตอบ`);
    setTimeout(() => setToastNotification(null), 3000);
  };

  // Client-side customer avatar photo upload with lightweight compression
  const handleAvatarFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file || !activeLead) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 320;
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > maxDim) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          }
        } else {
          if (height > maxDim) {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        handleUpdateLeadField('avatar', dataUrl);
        setToastNotification(`📷 อัปเดตรูปโปรไฟล์ของ "${activeLead.name}" เรียบร้อยแล้ว`);
        setTimeout(() => setToastNotification(null), 3000);
        setIsAvatarModalOpen(false);
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Simulate incoming live customer message / comment (DEMO LIVE TEST)
  const handleSimulateIncomingMessage = () => {
    const mockInbounds = [
      {
        name: 'คุณพัชรินทร์ (เจ้าของแบรนด์ Beauty)',
        platform: 'facebook',
        channel: 'fb-page-1',
        channelName: 'FB: เพจหลัก Tech & Lifestyle',
        sourceType: 'inbox',
        sourceTitle: 'Messenger แชทสด',
        contact: '087-999-1234 / Line: patcha_brand',
        inquiry: 'สวัสดีค่ะ สนใจลงโฆษณาคลิป YouTube เดือนหน้า มีแพ็กเกจรวมโพสต์เพจด้วยไหมคะ ขอเรทการ์ดด่วนค่ะ',
        tag: 'Sponsorship / Media',
        dealValue: 50000
      },
      {
        name: 'คุณธนกร',
        platform: 'facebook',
        channel: 'fb-page-2',
        channelName: 'FB: เพจรีวิว Gadget Review',
        sourceType: 'video_comment',
        sourceTitle: 'คลิป Reels: แกะกล่องเคสกันกระแทกไทเทเนียม',
        contact: 'FB Profile: Thanakorn K.',
        inquiry: 'คอมเมนต์ใต้ Reels: ตัวในคลิปราคาเท่าไหร่ครับ มีของพร้อมส่งไหม ขอพิกัดสั่งซื้อหน่อยครับ',
        tag: 'Product Inquiry',
        dealValue: 1490
      }
    ];

    const pick = mockInbounds[Math.floor(Math.random() * mockInbounds.length)];
    const newId = `lead-sim-${Date.now()}`;
    const newLead = {
      ...pick,
      id: newId,
      status: 'ทักใหม่ (New)',
      date: new Date().toISOString().replace('T', ' ').substring(0, 16),
      admin: 'ยังไม่ได้มอบหมาย',
      notes: 'ลูกค้าทักเข้ามาสดๆ ผ่านระบบ Realtime',
      messages: [
        {
          id: `msg-${Date.now()}`,
          sender: 'customer',
          text: pick.inquiry,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isComment: pick.sourceType === 'video_comment',
          created_time: new Date().toISOString(),
          timestamp: Date.now()
        }
      ]
    };

    // Play chime sound if enabled
    if (isSoundEnabled) {
      playNotificationSound();
    }

    setToastNotification(`🔔 มีข้อความใหม่จาก ${newLead.name} (${newLead.channelName})`);
    setTimeout(() => setToastNotification(null), 4000);

    // If auto-pilot enabled, reply automatically after 1 second!
    if (isAutoPilotEnabled) {
      setTimeout(() => {
        const autoReply = generateAIDraftReply(newLead);
        newLead.messages.push({
          id: `msg-auto-${Date.now()}`,
          sender: 'admin',
          text: autoReply,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          adminName: '🤖 AI Auto-Pilot',
          isCommentReply: newLead.sourceType === 'video_comment',
          created_time: new Date().toISOString(),
          timestamp: Date.now()
        });
        newLead.status = 'ติดต่อกลับแล้ว (Contacted)';
        newLead.notes += ' | AI Auto-Pilot ตอบกลับเรียบร้อยแล้ว';
        setLeads(prev => [newLead, ...prev]);
        setSelectedLeadId(newId);
        if (isSoundEnabled) playNotificationSound();
      }, 1000);
    } else {
      setLeads(prev => [newLead, ...prev]);
      setSelectedLeadId(newId);
    }
  };

  // Helper for source type badge
  const renderSourceTypeBadge = (sourceType) => {
    if (sourceType === 'inbox') {
      return (
        <span style={{ fontSize: '0.72rem', color: '#1877f2', display: 'flex', alignItems: 'center', gap: '3px' }}>
          <MessageSquare size={12} /> Inbox แชท
        </span>
      );
    }
    if (sourceType === 'video_comment') {
      return (
        <span style={{ fontSize: '0.72rem', color: '#d97706', display: 'flex', alignItems: 'center', gap: '3px' }}>
          <Video size={12} /> คอมเมนต์ใต้คลิป
        </span>
      );
    }
    return (
      <span style={{ fontSize: '0.72rem', color: '#7c3aed', display: 'flex', alignItems: 'center', gap: '3px' }}>
        <FileText size={12} /> คอมเมนต์หน้าเพจ
      </span>
    );
  };

  // Smart Follow-Up count (due date reached or customer silent > 18h, within last 7 days)
  const dueFollowUpsCount = useMemo(() => {
    return leads.filter(l => {
      const matchesChannel = filterChannel === 'all' || (filterChannel === 'all-fb' ? l.platform === 'facebook' : l.channel === filterChannel);
      return matchesChannel && isLeadWithinLast7Days(l) && (isFollowUpDue(l.followUpDate) || detectFollowUpStatus(l).needsFollowUp);
    }).length;
  }, [leads, filterChannel]);

  // Counts of unreplied vs replied conversations within the last 7 days (excluding old inactive conversations)
  const unrepliedCount = useMemo(() => {
    return leads.filter(l => {
      const matchesChannel = filterChannel === 'all' || (filterChannel === 'all-fb' ? l.platform === 'facebook' : l.channel === filterChannel);
      return matchesChannel && isLeadWithinLast7Days(l) && !isLeadReplied(l);
    }).length;
  }, [leads, filterChannel]);

  const repliedCount = useMemo(() => {
    return leads.filter(l => {
      const matchesChannel = filterChannel === 'all' || (filterChannel === 'all-fb' ? l.platform === 'facebook' : l.channel === filterChannel);
      return matchesChannel && isLeadWithinLast7Days(l) && isLeadReplied(l);
    }).length;
  }, [leads, filterChannel]);

  // Counts of conversations per page (channel) for the logo buttons (7 days window for unreplied)
  const pageStats = useMemo(() => {
    const stats = {
      all: {
        total: leads.length,
        unreplied: leads.filter(l => isLeadWithinLast7Days(l) && !isLeadReplied(l)).length
      }
    };
    [REAL_GOOD_VIBES_PAGE_ID, REAL_TAASEEGUN_PAGE_ID, REAL_ROOMS_PAINTING_PAGE_ID, REAL_TEXTURE_BEAR_PAGE_ID].forEach(pid => {
      const pageLeads = leads.filter(l => l.channel === pid || l.page_id === pid);
      stats[pid] = {
        total: pageLeads.length,
        unreplied: pageLeads.filter(l => isLeadWithinLast7Days(l) && !isLeadReplied(l)).length
      };
    });
    return stats;
  }, [leads]);

  return (
    <div className="animate-fade-in chat-center-root" style={{ position: 'relative' }}>
      {/* Toast Notification Alert */}
      {toastNotification && (
        <div style={{
          position: 'fixed',
          top: '20px',
          right: '24px',
          zIndex: 1000,
          backgroundColor: '#0f172a',
          color: '#ffffff',
          padding: '12px 20px',
          borderRadius: '12px',
          boxShadow: 'var(--shadow-xl)',
          fontWeight: '600',
          fontSize: '0.88rem',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          border: '1px solid #334155'
        }}>
          <Bell size={18} color="#f59e0b" />
          <span>{typeof toastNotification === 'object' && toastNotification !== null ? `${toastNotification.title || ''} ${toastNotification.message || ''}` : toastNotification}</span>
        </div>
      )}

      {/* Sleek, Slim Top Status Bar for Live Chat Center */}
      <div
        className={isMobile && mobileTab !== 'list' ? 'mobile-hide' : ''}
        style={{
          display: (isMobile && mobileTab !== 'list') ? 'none' : 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
          padding: '5px 12px',
          marginBottom: '8px',
          flexWrap: 'wrap',
          gap: '8px',
          flexShrink: 0,
          boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{
            fontWeight: '700',
            fontSize: '0.78rem',
            color: '#15803d',
            backgroundColor: '#f0fdf4',
            padding: '3px 8px',
            borderRadius: '999px',
            border: '1px solid #bbf7d0',
            display: 'flex',
            alignItems: 'center',
            gap: '5px'
          }}>
            <span className="live-dot"></span> ออนไลน์สด
          </div>

          {/* Sound Toggle */}
          <button
            onClick={() => {
              setIsSoundEnabled(!isSoundEnabled);
              if (!isSoundEnabled) playNotificationSound();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              padding: '3px 9px',
              borderRadius: '999px',
              backgroundColor: isSoundEnabled ? '#eff6ff' : '#f8fafc',
              color: isSoundEnabled ? '#1d4ed8' : '#64748b',
              fontSize: '0.74rem',
              fontWeight: '600',
              border: isSoundEnabled ? '1px solid #bfdbfe' : '1px solid #cbd5e1',
              cursor: 'pointer'
            }}
            title="เปิด/ปิดเสียงแจ้งเตือนเมื่อมีลูกค้าทักเข้ามา"
          >
            {isSoundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
            <span>{isSoundEnabled ? 'เปิดเสียง' : 'ปิดเสียง'}</span>
          </button>

          {/* AI Auto-Pilot Mode Toggle */}
          <button
            onClick={() => setIsAutoPilotEnabled(!isAutoPilotEnabled)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              padding: '3px 9px',
              borderRadius: '999px',
              backgroundColor: isAutoPilotEnabled ? '#ecfdf5' : '#f8fafc',
              color: isAutoPilotEnabled ? '#059669' : '#64748b',
              fontSize: '0.74rem',
              fontWeight: '600',
              border: isAutoPilotEnabled ? '1px solid #a7f3d0' : '1px solid #cbd5e1',
              cursor: 'pointer'
            }}
            title="เมื่อเปิดใช้งาน AI จะตอบข้อความแรกให้ลูกค้าทันทีใน 1 วินาที"
          >
            <Bot size={13} />
            <span>AI ตอบสด: {isAutoPilotEnabled ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        {/* Live Sync Real Facebook & Auto Sync */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            onClick={() => handleSyncRealFacebook(false)}
            disabled={isSyncingFb}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              padding: '4px 11px',
              borderRadius: '999px',
              backgroundColor: '#1877f2',
              color: '#ffffff',
              fontSize: '0.75rem',
              fontWeight: '700',
              border: 'none',
              boxShadow: '0 1px 3px rgba(24, 119, 242, 0.25)',
              cursor: isSyncingFb ? 'not-allowed' : 'pointer',
              opacity: isSyncingFb ? 0.75 : 1
            }}
            title="ดึงข้อความจริงล่าสุดจาก Inbox ทุกเพจ Facebook ที่เชื่อมต่อไว้"
          >
            <RefreshCw size={13} className={isSyncingFb ? "animate-spin" : ""} />
            <span>{isSyncingFb ? 'กำลังดึง...' : 'ดึงแชทสด 4 เพจ'}</span>
          </button>

          {/* Auto-Sync Toggle Button */}
          <button
            onClick={() => {
              const nextState = !isAutoSyncEnabled;
              setIsAutoSyncEnabled(nextState);
              if (nextState) {
                setToastNotification('🟢 เปิดระบบ Auto-Sync: ซิงค์แชทใหม่อัตโนมัติในพื้นหลัง');
                setTimeout(() => setToastNotification(null), 4000);
              } else {
                setToastNotification('⚪ ปิดระบบ Auto-Sync เรียบร้อย');
                setTimeout(() => setToastNotification(null), 3000);
              }
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              padding: '4px 9px',
              borderRadius: '999px',
              backgroundColor: isAutoSyncEnabled ? '#ecfdf5' : '#f8fafc',
              color: isAutoSyncEnabled ? '#059669' : '#64748b',
              fontSize: '0.73rem',
              fontWeight: '600',
              border: isAutoSyncEnabled ? '1px solid #86efac' : '1px solid #cbd5e1',
              cursor: 'pointer'
            }}
            title="เปิด/ปิดการเช็กแชทใหม่อัตโนมัติในพื้นหลัง"
          >
            <span style={{
              width: '7px',
              height: '7px',
              borderRadius: '50%',
              backgroundColor: isAutoSyncEnabled ? '#10b981' : '#94a3b8',
              display: 'inline-block'
            }} />
            <span>Auto-Sync</span>
          </button>
        </div>
      </div>

      {/* Main 3-Column Chat Grid */}
      <div
        className="chat-grid-container"
        style={{
          display: isMobile ? 'flex' : 'grid',
          gridTemplateColumns: isMobile ? 'none' : (isRightPaneOpen ? '320px 1fr 280px' : '320px 1fr'),
          flexDirection: isMobile ? 'column' : 'initial',
          flex: 1,
          minHeight: 0,
          height: '100%',
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          overflow: 'hidden',
          boxShadow: 'var(--shadow-md)'
        }}
      >
        {/* ============================================================== */}
        {/* 1. LEFT PANE: CONVERSATION LIST                                 */}
        {/* ============================================================== */}
        <div
          className={`chat-pane-left ${isMobile && mobileTab !== 'list' ? 'mobile-hide' : 'mobile-show'}`}
          style={{
            borderRight: isMobile ? 'none' : '1px solid #e2e8f0',
            display: (isMobile && mobileTab !== 'list') ? 'none' : 'flex',
            flexDirection: 'column',
            backgroundColor: '#f8fafc',
            height: '100%',
            width: isMobile ? '100%' : 'auto',
            minHeight: 0,
            overflow: 'hidden'
          }}
        >
          {/* Header & Filters */}
          <div style={{ padding: '12px 14px', borderBottom: '1px solid #e2e8f0', backgroundColor: '#ffffff', flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <h3 style={{ fontSize: '0.98rem', fontWeight: '800', color: '#0f172a' }}>
                รวมแชทและคอมเมนต์
              </h3>
              <span style={{
                fontSize: '0.74rem',
                backgroundColor: '#eff6ff',
                color: '#1d4ed8',
                fontWeight: '700',
                padding: '2px 8px',
                borderRadius: '999px'
              }}>
                {filteredConversations.length} รายการ
              </span>
            </div>

            {/* Page Filter Tabs with Real Official Facebook Page Logos */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(5, 1fr)',
              gap: '4px',
              marginBottom: '10px',
              padding: '6px 4px',
              backgroundColor: '#f8fafc',
              borderRadius: '12px',
              border: '1px solid #e2e8f0'
            }}>
              {PAGE_FILTER_TABS.map(tab => {
                const isSelected = filterChannel === tab.id;
                const stats = pageStats[tab.id] || { total: 0, unreplied: 0 };
                const unreplied = stats.unreplied;

                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterChannel(tab.id)}
                    title={`${tab.name} (${stats.total} รายการ${unreplied > 0 ? `, รอตอบ ${unreplied}` : ''})`}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '4px',
                      padding: '5px 2px',
                      background: isSelected ? '#ffffff' : 'transparent',
                      border: isSelected ? `1.5px solid ${tab.color}` : '1.5px solid transparent',
                      borderRadius: '10px',
                      cursor: 'pointer',
                      outline: 'none',
                      boxShadow: isSelected ? '0 2px 6px rgba(0,0,0,0.06)' : 'none',
                      transition: 'all 0.15s ease',
                      position: 'relative',
                      minWidth: 0
                    }}
                    onMouseOver={(e) => {
                      if (!isSelected) {
                        e.currentTarget.style.backgroundColor = '#f1f5f9';
                      }
                    }}
                    onMouseOut={(e) => {
                      if (!isSelected) {
                        e.currentTarget.style.backgroundColor = 'transparent';
                      }
                    }}
                  >
                    {/* Logo Avatar or All-Pages Icon */}
                    <div style={{ position: 'relative', width: '32px', height: '32px', flexShrink: 0 }}>
                      {tab.isAll ? (
                        <div style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '50%',
                          backgroundColor: isSelected ? '#0f172a' : '#cbd5e1',
                          color: isSelected ? '#ffffff' : '#475569',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          boxShadow: isSelected ? '0 1px 3px rgba(0,0,0,0.2)' : 'none',
                          transition: 'all 0.15s ease'
                        }}>
                          <Layers size={16} />
                        </div>
                      ) : (
                        <img
                          src={tab.logo}
                          alt={tab.shortName}
                          style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '50%',
                            objectFit: 'cover',
                            border: isSelected ? `2px solid ${tab.color}` : '1px solid #cbd5e1',
                            boxShadow: isSelected ? `0 0 0 2px ${tab.accentBg}` : 'none',
                            filter: isSelected ? 'none' : 'grayscale(12%)',
                            transition: 'all 0.15s ease',
                            backgroundColor: '#ffffff',
                            display: 'block'
                          }}
                          onError={(e) => {
                            if (!e.target.src.includes('graph.facebook.com')) {
                              e.target.src = `https://graph.facebook.com/${tab.id}/picture?type=normal`;
                            }
                          }}
                        />
                      )}

                      {/* Unreplied Notification Badge */}
                      {unreplied > 0 && (
                        <span style={{
                          position: 'absolute',
                          top: '-3px',
                          right: '-4px',
                          backgroundColor: '#ef4444',
                          color: '#ffffff',
                          fontSize: '0.58rem',
                          fontWeight: '800',
                          minWidth: '14px',
                          height: '14px',
                          borderRadius: '999px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '0 2px',
                          border: '1.5px solid #ffffff',
                          boxShadow: '0 1px 3px rgba(239, 68, 68, 0.4)'
                        }}>
                          {unreplied > 99 ? '99+' : unreplied}
                        </span>
                      )}
                    </div>

                    {/* Short Text Label */}
                    <span style={{
                      fontSize: '0.64rem',
                      fontWeight: isSelected ? '800' : '600',
                      color: isSelected ? tab.color : '#64748b',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      maxWidth: '100%',
                      textAlign: 'center',
                      lineHeight: '1.1'
                    }}>
                      {tab.shortName}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search Input */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              backgroundColor: '#f1f5f9',
              borderRadius: '8px',
              padding: '6px 10px',
              marginBottom: '8px',
              border: searchQuery ? '1px solid #93c5fd' : '1px solid transparent',
              transition: 'all 0.15s ease'
            }}>
              <Search size={14} color={searchQuery ? '#2563eb' : '#94a3b8'} style={{ marginRight: '6px', flexShrink: 0 }} />
              <input
                type="text"
                placeholder="ค้นหาชื่อ, ข้อความ, คลิป..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  border: 'none',
                  backgroundColor: 'transparent',
                  fontSize: '0.8rem',
                  width: '100%',
                  color: '#1e293b',
                  outline: 'none'
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  style={{
                    border: 'none',
                    background: 'none',
                    padding: '2px',
                    cursor: 'pointer',
                    color: '#64748b',
                    display: 'flex',
                    alignItems: 'center',
                    borderRadius: '4px'
                  }}
                  title="ล้างคำค้นหา"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Filter Pills */}
            <div style={{ display: 'flex', gap: '4px', overflowX: 'auto', paddingBottom: '4px', scrollbarWidth: 'none' }}>
              <button
                onClick={() => setFilterType('all')}
                style={{
                  padding: '3px 8px',
                  borderRadius: '6px',
                  fontSize: '0.72rem',
                  fontWeight: filterType === 'all' ? '700' : '500',
                  backgroundColor: filterType === 'all' ? '#0f172a' : '#ffffff',
                  color: filterType === 'all' ? '#ffffff' : '#64748b',
                  border: '1px solid #cbd5e1',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer'
                }}
              >
                ทั้งหมด
              </button>
              <button
                onClick={() => setFilterType('unreplied')}
                style={{
                  padding: '3px 8px',
                  borderRadius: '6px',
                  fontSize: '0.72rem',
                  fontWeight: filterType === 'unreplied' ? '800' : '600',
                  backgroundColor: filterType === 'unreplied' ? '#dc2626' : (unrepliedCount > 0 ? '#fef2f2' : '#ffffff'),
                  color: filterType === 'unreplied' ? '#ffffff' : (unrepliedCount > 0 ? '#dc2626' : '#64748b'),
                  border: filterType === 'unreplied' ? '1px solid #dc2626' : '1px solid #fecaca',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
                title="กรองดูเฉพาะข้อความที่ยังไม่ได้ตอบลูกค้า (7 วันล่าสุด)"
              >
                <span style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  backgroundColor: filterType === 'unreplied' ? '#ffffff' : '#ef4444'
                }} />
                รอตอบ ({unrepliedCount})
              </button>
              <button
                onClick={() => setFilterType('replied')}
                style={{
                  padding: '3px 8px',
                  borderRadius: '6px',
                  fontSize: '0.72rem',
                  fontWeight: filterType === 'replied' ? '800' : '500',
                  backgroundColor: filterType === 'replied' ? '#16a34a' : '#ffffff',
                  color: filterType === 'replied' ? '#ffffff' : '#16a34a',
                  border: filterType === 'replied' ? '1px solid #16a34a' : '1px solid #bbf7d0',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '3px'
                }}
                title="กรองดูแชทที่ตอบกลับแล้ว (7 วันล่าสุด)"
              >
                <Check size={11} strokeWidth={3} /> ตอบแล้ว ({repliedCount})
              </button>
              <button
                onClick={() => setFilterType('due_followup')}
                style={{
                  padding: '3px 8px',
                  borderRadius: '6px',
                  fontSize: '0.72rem',
                  fontWeight: filterType === 'due_followup' ? '700' : '500',
                  backgroundColor: filterType === 'due_followup' ? '#ea580c' : '#ffffff',
                  color: filterType === 'due_followup' ? '#ffffff' : '#ea580c',
                  border: filterType === 'due_followup' ? '1px solid #ea580c' : '1px solid #fed7aa',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '3px'
                }}
                title="กรองแชทที่ถึงเวลาต้องติดตาม หรือลูกค้าเงียบไปเกิน 18 ชม. (7 วันล่าสุด)"
              >
                ⏰ ต้องตาม ({dueFollowUpsCount})
              </button>
              <button
                onClick={() => setFilterType('video_comment')}
                style={{
                  padding: '3px 8px',
                  borderRadius: '6px',
                  fontSize: '0.72rem',
                  fontWeight: filterType === 'video_comment' ? '700' : '500',
                  backgroundColor: filterType === 'video_comment' ? '#f59e0b' : '#ffffff',
                  color: filterType === 'video_comment' ? '#ffffff' : '#b45309',
                  border: '1px solid #fde68a',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer'
                }}
              >
                🎬 ใต้คลิป
              </button>
              <button
                onClick={() => setFilterType('inbox')}
                style={{
                  padding: '3px 8px',
                  borderRadius: '6px',
                  fontSize: '0.72rem',
                  fontWeight: filterType === 'inbox' ? '700' : '500',
                  backgroundColor: filterType === 'inbox' ? '#1877f2' : '#ffffff',
                  color: filterType === 'inbox' ? '#ffffff' : '#1d4ed8',
                  border: '1px solid #bfdbfe',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer'
                }}
              >
                📥 Inbox
              </button>
            </div>
          </div>

          {/* Scrollable Conversation List */}
          <div
            className="scrollable-pane"
            style={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              overscrollBehavior: 'contain'
            }}
          >
            {filteredConversations.length === 0 ? (
              <div style={{ padding: '30px 16px', textAlign: 'center', color: '#94a3b8', fontSize: '0.82rem' }}>
                <div style={{ marginBottom: '8px', color: '#64748b' }}>
                  {isSyncingFb ? '🔄 กำลังดึงแชทสดจาก Facebook ทุกเพจ...' : 'ไม่พบบทสนทนาที่ตรงกัน'}
                </div>
                {filterChannel !== 'all' && (
                  <button
                    onClick={() => setFilterChannel('all')}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '6px',
                      backgroundColor: '#eff6ff',
                      color: '#1d4ed8',
                      fontSize: '0.74rem',
                      fontWeight: '700',
                      border: '1px solid #bfdbfe',
                      cursor: 'pointer'
                    }}
                  >
                    กดดูแชททุกเพจ
                  </button>
                )}
              </div>
            ) : (
              filteredConversations.map(lead => {
                const isSelected = lead.id === activeLead?.id;
                const isReplied = isLeadReplied(lead);
                const isRecent = isLeadWithinLast7Days(lead);
                const isUnrepliedAlert = !isReplied && isRecent;
                const hasDueFollowUp = isRecent && isFollowUpDue(lead.followUpDate);
                const followUpInfo = detectFollowUpStatus(lead);
                const closingInfo = analyzeClosingScore(lead);
                const isFollowUpNeeded = isRecent && (hasDueFollowUp || followUpInfo?.needsFollowUp);
                const validThreadMsgs = Array.isArray(lead.messages)
                  ? lead.messages.filter(m => {
                      if (!m) return false;
                      const mid = String(m.id || '');
                      if (lead.messages.length > 1 && (mid.startsWith('msg-t_') || mid.startsWith('placeholder-') || mid === `msg-${lead.convId}` || mid === `msg-${lead.id}`)) {
                        return false;
                      }
                      return true;
                    }).sort((a, b) => {
                      const tA = a.timestamp || (a.created_time ? new Date(a.created_time).getTime() : 0);
                      const tB = b.timestamp || (b.created_time ? new Date(b.created_time).getTime() : 0);
                      return tA - tB;
                    })
                  : [];
                const lastMsgObj = validThreadMsgs.length > 0
                  ? validThreadMsgs[validThreadMsgs.length - 1]
                  : (lead.messages && lead.messages.length > 0 ? lead.messages[lead.messages.length - 1] : null);
                let lastMsg = lastMsgObj ? lastMsgObj.text : lead.inquiry;
                if (lastMsgObj && lastMsgObj.attachments?.length > 0 && (!lastMsg || lastMsg.startsWith('(') || lastMsg.includes('ไฟล์แนบ') || lastMsg.includes('รูปภาพ'))) {
                  const firstAtt = lastMsgObj.attachments[0];
                  lastMsg = firstAtt.isSticker ? '🏷️ [สติกเกอร์]' : (firstAtt.type === 'image' ? '🖼️ [ส่งรูปภาพ]' : (firstAtt.type === 'video' ? '🎥 [ส่งวิดีโอ]' : '📎 [ส่งไฟล์แนบ]'));
                } else if (!lastMsg && lead.inquiry) {
                  lastMsg = lead.inquiry;
                }
                if (typeof lastMsg === 'string' && (lastMsg === '(ไฟล์แนบ / สติกเกอร์)' || lastMsg === '(ส่งไฟล์แนบ/รูปภาพ)')) {
                  lastMsg = '🖼️ [ส่งรูปภาพ / สติกเกอร์]';
                }
                const theme = getPageTheme(lead.channel);
                const q = (searchQuery || '').trim().toLowerCase();
                const matchedMsgObj = (q && Array.isArray(lead.messages))
                  ? lead.messages.slice().reverse().find(m => m && typeof m.text === 'string' && m.text.toLowerCase().includes(q))
                  : null;

                return (
                  <div
                    key={lead.id}
                    onClick={() => {
                      setSelectedLeadId(lead.id);
                      if (isMobile) setMobileTab('chat');
                    }}
                    style={{
                      padding: '10px 12px',
                      margin: '4px 6px',
                      borderRadius: '12px',
                      cursor: 'pointer',
                      backgroundColor: isSelected ? '#eff6ff' : (isUnrepliedAlert ? '#ffffff' : '#fafafa'),
                      borderLeft: isSelected
                        ? '4px solid #1877f2'
                        : (isFollowUpNeeded
                          ? '4px solid #ea580c'
                          : (isUnrepliedAlert
                            ? '4px solid #ef4444'
                            : (isReplied ? '4px solid #10b981' : '4px solid #cbd5e1')
                          )),
                      borderTop: isUnrepliedAlert && !isSelected ? '1px solid #fee2e2' : '1px solid #f1f5f9',
                      borderRight: isUnrepliedAlert && !isSelected ? '1px solid #fee2e2' : '1px solid #f1f5f9',
                      borderBottom: isUnrepliedAlert && !isSelected ? '1px solid #fee2e2' : '1px solid #f1f5f9',
                      boxShadow: isSelected
                        ? '0 2px 8px rgba(24, 119, 242, 0.15)'
                        : (isUnrepliedAlert
                          ? '0 2px 6px rgba(239, 68, 68, 0.06)'
                          : '0 1px 2px rgba(0,0,0,0.02)'),
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      transition: 'all 0.15s ease'
                    }}
                    onMouseOver={(e) => {
                      if (!isSelected) {
                        e.currentTarget.style.backgroundColor = isUnrepliedAlert ? '#fef2f2' : '#f1f5f9';
                        e.currentTarget.style.transform = 'translateY(-1px)';
                      }
                    }}
                    onMouseOut={(e) => {
                      if (!isSelected) {
                        e.currentTarget.style.backgroundColor = isUnrepliedAlert ? '#ffffff' : '#fafafa';
                        e.currentTarget.style.transform = 'translateY(0)';
                      }
                    }}
                  >
                    {/* Customer Photo Avatar with Reply Status Badge */}
                    <CustomerAvatar
                      lead={lead}
                      size={40}
                      showStatusBadge={true}
                      isReplied={isReplied || !isRecent}
                    />

                    {/* Card Content */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2px' }}>
                        <div style={{
                          fontWeight: !isReplied || isSelected ? '800' : '700',
                          fontSize: '0.87rem',
                          color: isSelected ? '#1d4ed8' : (!isReplied ? '#0f172a' : '#334155'),
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}>
                          {highlightSearchTerm(lead.name, searchQuery)}
                        </div>
                        <span style={{
                          fontSize: '0.70rem',
                          color: !isReplied ? '#dc2626' : '#64748b',
                          fontWeight: !isReplied ? '700' : '500',
                          whiteSpace: 'nowrap'
                        }}>
                          {formatConversationTime(lead)}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '3px', flexWrap: 'wrap' }}>
                        <span style={{
                          fontSize: '0.65rem',
                          padding: '1px 6px',
                          borderRadius: '4px',
                          backgroundColor: theme.badgeBg,
                          color: theme.badgeText,
                          fontWeight: '800',
                          border: `1px solid ${theme.badgeBorder}`,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px'
                        }}>
                          {theme.logo ? (
                            <img
                              src={theme.logo}
                              alt=""
                              style={{ width: '13px', height: '13px', borderRadius: '50%', objectFit: 'cover' }}
                              onError={(e) => { e.target.style.display = 'none'; }}
                            />
                          ) : theme.icon} {theme.shortName}
                        </span>

                        {/* Customer Role Badge (ผู้รับเหมา, Turnkey, ผู้ออกแบบ, Owner) */}
                        {lead.customerRole && (
                          <span style={{
                            fontSize: '0.62rem',
                            padding: '1px 5px',
                            borderRadius: '4px',
                            backgroundColor: lead.customerRole === 'ผู้รับเหมา' ? '#fef3c7' : (lead.customerRole === 'Turnkey' ? '#dbeafe' : (lead.customerRole === 'ผู้ออกแบบ' ? '#ede9fe' : '#d1fae5')),
                            color: lead.customerRole === 'ผู้รับเหมา' ? '#b45309' : (lead.customerRole === 'Turnkey' ? '#1d4ed8' : (lead.customerRole === 'ผู้ออกแบบ' ? '#7c3aed' : '#047857')),
                            fontWeight: '800',
                            border: `1px solid ${lead.customerRole === 'ผู้รับเหมา' ? '#fde68a' : (lead.customerRole === 'Turnkey' ? '#bfdbfe' : (lead.customerRole === 'ผู้ออกแบบ' ? '#ddd6fe' : '#a7f3d0'))}`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '2px',
                            whiteSpace: 'nowrap'
                          }}>
                            {lead.customerRole === 'ผู้รับเหมา' && '🔨'}
                            {lead.customerRole === 'Turnkey' && '🔑'}
                            {lead.customerRole === 'ผู้ออกแบบ' && '🎨'}
                            {lead.customerRole === 'Owner' && '👑'}
                            {lead.customerRole}
                          </span>
                        )}

                        {/* 24-Hour Messenger Window Badge */}
                        {lead.isLiveFacebookLead && lead.sourceType !== 'post_comment' && (() => {
                          const msgs = lead.messages || [];
                          const lastCust = [...msgs].reverse().find(m => m.sender === 'lead' || m.sender === 'customer');
                          if (!lastCust) return null;
                          const rawT = lastCust.created_time || lastCust.timestamp;
                          const t = rawT ? new Date(rawT).getTime() : NaN;
                          if (isNaN(t)) return null;
                          const isOver24h = (Date.now() - t) > 24 * 60 * 60 * 1000;
                          return isOver24h ? (
                            <span
                              title="ลูกค้าไม่ได้ทักมาเกิน 24 ชม. แล้ว ต้องตอบผ่าน Meta Business Suite"
                              style={{
                                fontSize: '0.60rem',
                                padding: '1px 5px',
                                borderRadius: '4px',
                                backgroundColor: '#fef3c7',
                                color: '#b45309',
                                fontWeight: '700',
                                border: '1px solid #fde68a',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '2px',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              ⏱️ เกิน 24 ชม.
                            </span>
                          ) : (
                            <span
                              title="อยู่ในกรอบเวลา 24 ชม. ตอบกลับผ่านระบบได้ทันที"
                              style={{
                                fontSize: '0.60rem',
                                padding: '1px 5px',
                                borderRadius: '4px',
                                backgroundColor: '#dcfce7',
                                color: '#15803d',
                                fontWeight: '700',
                                border: '1px solid #bbf7d0',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '2px',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              🟢 ใน 24 ชม.
                            </span>
                          );
                        })()}

                        {/* PROMINENT REPLY STATUS BADGE (Clickable Quick Toggle) */}
                        {!isReplied ? (
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleMarkReplied(lead, true);
                            }}
                            title="คลิกเพื่อทำเครื่องหมายว่าตอบแล้วทันที"
                            style={{
                              fontSize: '0.65rem',
                              padding: '1px 7px',
                              borderRadius: '999px',
                              backgroundColor: '#fef2f2',
                              color: '#dc2626',
                              fontWeight: '800',
                              border: '1px solid #fecaca',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              boxShadow: '0 1px 2px rgba(220, 38, 38, 0.06)',
                              cursor: 'pointer'
                            }}
                          >
                            <span style={{
                              width: '5px',
                              height: '5px',
                              borderRadius: '50%',
                              backgroundColor: '#ef4444'
                            }} />
                            รอตอบ
                          </span>
                        ) : (
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleMarkReplied(lead, false);
                            }}
                            title="ตอบแล้ว (คลิกหากต้องการเปลี่ยนกลับเป็นรอตอบ)"
                            style={{
                              fontSize: '0.65rem',
                              padding: '1px 7px',
                              borderRadius: '999px',
                              backgroundColor: '#f0fdf4',
                              color: '#16a34a',
                              fontWeight: '700',
                              border: '1px solid #bbf7d0',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                              cursor: 'pointer'
                            }}
                          >
                            <Check size={11} strokeWidth={3} /> ตอบแล้ว
                          </span>
                        )}

                        {/* FOLLOW-UP STATUS BADGE */}
                        {followUpInfo.needsFollowUp ? (
                          <span style={{
                            backgroundColor: followUpInfo.urgency === 'high' ? '#fef2f2' : '#fff7ed',
                            color: followUpInfo.urgency === 'high' ? '#dc2626' : '#c2410c',
                            fontSize: '0.65rem',
                            fontWeight: '800',
                            padding: '1px 6px',
                            borderRadius: '999px',
                            border: followUpInfo.urgency === 'high' ? '1px solid #fca5a5' : '1px solid #fed7aa',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '2px'
                          }}>
                            ⏰ เงียบ {followUpInfo.badgeText}
                          </span>
                        ) : hasDueFollowUp ? (
                          <span style={{
                            backgroundColor: '#fef2f2',
                            color: '#dc2626',
                            fontSize: '0.65rem',
                            fontWeight: '800',
                            padding: '1px 6px',
                            borderRadius: '999px',
                            border: '1px solid #fca5a5'
                          }}>
                            ⏰ ตามวันนี้
                          </span>
                        ) : null}

                        {/* CLOSING PROBABILITY BADGE */}
                        {closingInfo && (
                          <span style={{
                            fontSize: '0.65rem',
                            padding: '1px 6px',
                            borderRadius: '999px',
                            backgroundColor: closingInfo.score >= 75 ? '#fef2f2' : (closingInfo.score >= 45 ? '#fffbeb' : '#f0fdf4'),
                            color: closingInfo.color,
                            fontWeight: '800',
                            border: `1px solid ${closingInfo.color}40`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '2px',
                            marginLeft: 'auto'
                          }}
                          title={`โอกาสปิดการขาย ${closingInfo.score}% (${closingInfo.label})`}
                          >
                            {closingInfo.score >= 75 ? <Flame size={10} color="#ef4444" fill="#ef4444" /> : '⚡'}
                            {closingInfo.score}%
                          </span>
                        )}
                      </div>

                      {matchedMsgObj && q && !lead.name?.toLowerCase().includes(q) ? (
                        <div style={{
                          fontSize: '0.74rem',
                          color: '#1e40af',
                          backgroundColor: '#eff6ff',
                          padding: '3px 7px',
                          borderRadius: '6px',
                          border: '1px solid #bfdbfe',
                          lineHeight: '1.3',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}>
                          <span style={{ fontWeight: '800', marginRight: '4px', color: '#1d4ed8' }}>
                            🔍 พบในแชท ({matchedMsgObj.sender === 'admin' ? 'แอดมิน' : 'ลูกค้า'}):
                          </span>
                          {highlightSearchTerm(matchedMsgObj.text, searchQuery)}
                        </div>
                      ) : (
                        <div style={{
                          fontSize: '0.76rem',
                          color: !isReplied ? '#0f172a' : '#64748b',
                          fontWeight: !isReplied ? '700' : '400',
                          lineHeight: '1.3',
                          maxHeight: '32px',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          wordBreak: 'break-word'
                        }}>
                          {isReplied ? (
                            <span style={{ color: '#059669', fontWeight: '700', marginRight: '3px' }}>
                              ↩️ ตอบแล้ว:
                            </span>
                          ) : (
                            <span style={{ color: '#dc2626', fontWeight: '800', marginRight: '3px' }}>
                              💬 ลูกค้า:
                            </span>
                          )}
                          {highlightSearchTerm(lastMsg, searchQuery)}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* ============================================================== */}
        {/* 2. MIDDLE PANE: LIVE CHAT & REPLY STREAM                        */}
        {/* ============================================================== */}
        <div
          className={`chat-pane-center ${isMobile && mobileTab !== 'chat' ? 'mobile-hide' : 'mobile-show'}`}
          style={{
            display: (isMobile && mobileTab !== 'chat') ? 'none' : 'flex',
            flexDirection: 'column',
            backgroundColor: '#ffffff',
            height: '100%',
            width: isMobile ? '100%' : 'auto',
            minHeight: 0,
            overflow: 'hidden'
          }}
        >
          {activeLead ? (
            <>
              {/* Active Chat Header */}
              <div style={{
                padding: '10px 14px',
                borderBottom: `2px solid ${activeTheme.cardBorder}`,
                borderTop: `3px solid ${activeTheme.primary}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: activeTheme.bg,
                flexShrink: 0,
                gap: '8px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                  {isMobile && (
                    <button
                      onClick={() => setMobileTab('list')}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '3px',
                        padding: '6px 10px',
                        borderRadius: '8px',
                        backgroundColor: '#ffffff',
                        border: `1.5px solid ${activeTheme.cardBorder}`,
                        color: activeTheme.primary,
                        fontSize: '0.78rem',
                        fontWeight: '800',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        flexShrink: 0
                      }}
                    >
                      <ArrowLeft size={16} /> แชท
                    </button>
                  )}

                  {/* Active Customer Avatar (Clickable to change profile pic) */}
                  <div
                    onClick={() => setIsAvatarModalOpen(true)}
                    title="คลิกเพื่อดูหรือเปลี่ยนรูปโปรไฟล์ลูกค้า"
                    style={{ cursor: 'pointer', flexShrink: 0, transition: 'transform 0.15s ease' }}
                    onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.06)'}
                    onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
                  >
                    <CustomerAvatar
                      lead={activeLead}
                      size={40}
                      border="1.5px solid #cbd5e1"
                    />
                  </div>

                  <div style={{ minWidth: isMobile ? 0 : '160px', flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <h3 title={activeLead.name} style={{ fontSize: '0.96rem', fontWeight: '800', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
                        {activeLead.name}
                      </h3>
                      <span style={{
                        fontSize: '0.68rem',
                        padding: '2px 7px',
                        borderRadius: '6px',
                        backgroundColor: activeTheme.badgeBg,
                        color: activeTheme.badgeText,
                        fontWeight: '800',
                        border: `1px solid ${activeTheme.badgeBorder}`,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '3px',
                        whiteSpace: 'nowrap'
                      }}>
                        {activeTheme.logo ? (
                          <img
                            src={activeTheme.logo}
                            alt=""
                            style={{ width: '14px', height: '14px', borderRadius: '50%', objectFit: 'cover' }}
                            onError={(e) => { e.target.style.display = 'none'; }}
                          />
                        ) : activeTheme.icon} {activeTheme.shortName}
                      </span>

                      {/* Customer Role Badge */}
                      {activeLead.customerRole && (
                        <span style={{
                          fontSize: '0.68rem',
                          padding: '2px 7px',
                          borderRadius: '6px',
                          backgroundColor: activeLead.customerRole === 'ผู้รับเหมา' ? '#fef3c7' : (activeLead.customerRole === 'Turnkey' ? '#dbeafe' : (activeLead.customerRole === 'ผู้ออกแบบ' ? '#ede9fe' : '#d1fae5')),
                          color: activeLead.customerRole === 'ผู้รับเหมา' ? '#b45309' : (activeLead.customerRole === 'Turnkey' ? '#1d4ed8' : (activeLead.customerRole === 'ผู้ออกแบบ' ? '#7c3aed' : '#047857')),
                          fontWeight: '800',
                          border: `1px solid ${activeLead.customerRole === 'ผู้รับเหมา' ? '#fde68a' : (activeLead.customerRole === 'Turnkey' ? '#bfdbfe' : (activeLead.customerRole === 'ผู้ออกแบบ' ? '#ddd6fe' : '#a7f3d0'))}`,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                          whiteSpace: 'nowrap'
                        }}>
                          {activeLead.customerRole === 'ผู้รับเหมา' && '🔨 '}
                          {activeLead.customerRole === 'Turnkey' && '🔑 '}
                          {activeLead.customerRole === 'ผู้ออกแบบ' && '🎨 '}
                          {activeLead.customerRole === 'Owner' && '👑 '}
                          {activeLead.customerRole}
                        </span>
                      )}

                      {/* Phone Quick Call Link */}
                      {activeLead.phone && (
                        <a
                          href={`tel:${activeLead.phone.replace(/[^0-9+]/g, '')}`}
                          style={{
                            fontSize: '0.68rem',
                            padding: '2px 7px',
                            borderRadius: '6px',
                            backgroundColor: '#f0fdf4',
                            color: '#166534',
                            fontWeight: '800',
                            border: '1px solid #bbf7d0',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            textDecoration: 'none',
                            whiteSpace: 'nowrap'
                          }}
                          title="กดเพื่อโทรออก"
                        >
                          <Phone size={10} /> {activeLead.phone}
                        </a>
                      )}

                      {/* LINE Quick Link */}
                      {activeLead.lineId && (
                        <a
                          href={activeLead.lineId.startsWith('http')
                            ? activeLead.lineId
                            : `https://line.me/ti/p/~${encodeURIComponent(activeLead.lineId.replace(/^@/, ''))}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            fontSize: '0.68rem',
                            padding: '2px 7px',
                            borderRadius: '6px',
                            backgroundColor: '#e8fbf0',
                            color: '#047857',
                            fontWeight: '800',
                            border: '1px solid #b7f4cb',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            textDecoration: 'none',
                            whiteSpace: 'nowrap'
                          }}
                          title="กดเพื่อเปิด LINE หรือเพิ่มเพื่อน"
                        >
                          <MessageCircle size={10} color="#06c755" /> LINE: {activeLead.lineId}
                        </a>
                      )}

                      {/* Latest Message Read Badge */}
                      {(() => {
                        const msgs = activeLead?.messages || [];
                        const lastMsg = msgs.length > 0 ? msgs[msgs.length - 1] : null;
                        if (lastMsg && lastMsg.sender === 'admin') {
                          const isRead = isCustomerMessageRead(lastMsg, msgs.length - 1, msgs, activeLead);
                          return (
                            <span
                              title={isRead ? "ลูกค้าเปิดอ่านข้อความล่าสุดแล้ว" : "ส่งถึงแล้ว (ลูกค้ายังไม่ได้อ่านข้อความล่าสุด)"}
                              style={{
                                fontSize: '0.66rem',
                                fontWeight: '700',
                                color: isRead ? '#059669' : '#64748b',
                                backgroundColor: isRead ? '#ecfdf5' : '#f1f5f9',
                                padding: '2px 7px',
                                borderRadius: '999px',
                                border: isRead ? '1px solid #a7f3d0' : '1px solid #e2e8f0',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              <CheckCheck size={11} color={isRead ? '#059669' : '#94a3b8'} />
                              <span>{isRead ? 'ลูกค้าอ่านแล้ว' : 'ส่งแล้ว (ยังไม่อ่าน)'}</span>
                            </span>
                          );
                        }
                        return null;
                      })()}

                      {/* AI Intent Badge */}
                      {currentIntent && (
                        <span style={{
                          fontSize: '0.66rem',
                          fontWeight: '700',
                          color: currentIntent.badgeColor,
                          backgroundColor: `${currentIntent.badgeColor}15`,
                          padding: '1px 6px',
                          borderRadius: '999px',
                          border: `1px solid ${currentIntent.badgeColor}30`,
                          whiteSpace: 'nowrap'
                        }}>
                          {currentIntent.label}
                        </span>
                      )}
                    </div>

                    {activeLead.sourceTitle ? (
                      <div style={{ fontSize: '0.72rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {renderSourceTypeBadge(activeLead.sourceType)}
                        <span style={{ color: '#334155', fontWeight: '600' }}>{activeLead.sourceTitle}</span>
                        {activeLead.sourceLink && (
                          <a href={activeLead.sourceLink} target="_blank" rel="noreferrer" style={{ color: '#1877f2' }}>
                            <ExternalLink size={11} />
                          </a>
                        )}
                        {(() => {
                          const lastMsg = (activeLead.messages && activeLead.messages.length > 0)
                            ? activeLead.messages[activeLead.messages.length - 1]
                            : null;
                          const leadDateInfo = getMessageThaiDateInfo(lastMsg, activeLead);
                          if (!leadDateInfo?.fullTooltip) return null;
                          return (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px',
                                color: '#0369a1',
                                fontSize: '0.68rem',
                                fontWeight: '700',
                                backgroundColor: '#f0f9ff',
                                padding: '1px 6px',
                                borderRadius: '5px',
                                border: '1px solid #bae6fd',
                                marginLeft: '4px'
                              }}
                              title={`วันที่คุยล่าสุด: ${leadDateInfo.fullTooltip}`}
                            >
                              <Calendar size={10} color="#0284c7" />
                              <span>{leadDateInfo.displayTime || leadDateInfo.dividerText}</span>
                            </span>
                          );
                        })()}
                      </div>
                    ) : (
                      <div style={{ fontSize: '0.72rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px', flexWrap: 'wrap' }}>
                        {renderSourceTypeBadge(activeLead.sourceType || 'inbox')}
                        <span>บทสนทนา Messenger</span>
                        {(() => {
                          const lastMsg = (activeLead.messages && activeLead.messages.length > 0)
                            ? activeLead.messages[activeLead.messages.length - 1]
                            : null;
                          const leadDateInfo = getMessageThaiDateInfo(lastMsg, activeLead);
                          if (!leadDateInfo?.fullTooltip) return null;
                          return (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px',
                                color: '#0369a1',
                                fontSize: '0.68rem',
                                fontWeight: '700',
                                backgroundColor: '#f0f9ff',
                                padding: '1px 6px',
                                borderRadius: '5px',
                                border: '1px solid #bae6fd',
                                marginLeft: '4px'
                              }}
                              title={`วันที่คุยล่าสุด: ${leadDateInfo.fullTooltip}`}
                            >
                              <Calendar size={10} color="#0284c7" />
                              <span>{leadDateInfo.displayTime || leadDateInfo.dividerText}</span>
                            </span>
                          );
                        })()}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                  {/* Quick Open Meta Business Suite Button in Header */}
                  {activeLead?.isLiveFacebookLead && (
                    <button
                      type="button"
                      onClick={() => handleOpenMetaBusinessSuite()}
                      title={`เปิดหน้าแชทของ "${activeLead?.name || "ลูกค้า"}" ใน Meta Business Suite`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '6px 12px',
                        borderRadius: '8px',
                        backgroundColor: messengerWindowStatus.isOutside24h ? '#fffbeb' : '#f0f7ff',
                        color: messengerWindowStatus.isOutside24h ? '#b45309' : '#1877f2',
                        border: messengerWindowStatus.isOutside24h ? '1px solid #fde68a' : '1px solid #bfdbfe',
                        fontWeight: '700',
                        fontSize: '0.78rem',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        transition: 'all 0.15s ease'
                      }}
                      onMouseOver={(e) => {
                        e.currentTarget.style.backgroundColor = '#1877f2';
                        e.currentTarget.style.color = '#ffffff';
                      }}
                      onMouseOut={(e) => {
                        e.currentTarget.style.backgroundColor = messengerWindowStatus.isOutside24h ? '#fffbeb' : '#f0f7ff';
                        e.currentTarget.style.color = messengerWindowStatus.isOutside24h ? '#b45309' : '#1877f2';
                      }}
                    >
                      <ExternalLink size={13} />
                      <span>{messengerWindowStatus.isOutside24h ? 'เปิดใน Meta' : 'Meta Suite'}</span>
                    </button>
                  )}
                  {/* Toggle Customer Info Panel Button */}
                  <button
                    type="button"
                    onClick={() => {
                      if (isMobile) {
                        setMobileTab('profile');
                      } else {
                        setIsRightPaneOpen(!isRightPaneOpen);
                      }
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '6px 11px',
                      borderRadius: '8px',
                      backgroundColor: isRightPaneOpen ? '#eff6ff' : '#f8fafc',
                      color: isRightPaneOpen ? '#1d4ed8' : '#64748b',
                      border: isRightPaneOpen ? '1px solid #bfdbfe' : '1px solid #cbd5e1',
                      fontSize: '0.78rem',
                      fontWeight: '700',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                    title={isRightPaneOpen ? 'ซ่อนแผงข้อมูลลูกค้า' : 'แสดงแผงข้อมูลลูกค้า'}
                  >
                    <Info size={14} />
                    <span>{isRightPaneOpen ? 'ซ่อนข้อมูล' : 'ข้อมูลลูกค้า'}</span>
                  </button>
                  <select
                    value={activeLead.status}
                    onChange={(e) => handleUpdateLeadField('status', e.target.value)}
                    style={{
                      padding: '4px 6px',
                      borderRadius: '6px',
                      fontSize: '0.74rem',
                      fontWeight: '700',
                      border: '1px solid #cbd5e1',
                      cursor: 'pointer',
                      maxWidth: isMobile ? '95px' : 'auto'
                    }}
                  >
                    {leadStatusOptions.filter(o => o.value !== 'all').map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>

                  {/* Mark as Replied Quick Toggle Button */}
                  {(() => {
                    const replied = isLeadReplied(activeLead);
                    return (
                      <button
                        type="button"
                        onClick={() => handleToggleMarkReplied(activeLead, !replied)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '4px 9px',
                          borderRadius: '6px',
                          backgroundColor: replied ? '#f0fdf4' : '#fef2f2',
                          color: replied ? '#16a34a' : '#dc2626',
                          border: `1px solid ${replied ? '#bbf7d0' : '#fecaca'}`,
                          fontSize: '0.74rem',
                          fontWeight: '800',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          whiteSpace: 'nowrap'
                        }}
                        title={replied ? 'ตอบแล้ว (คลิกหากต้องการเปลี่ยนกลับเป็น "รอตอบ")' : 'คลิกเพื่อทำเครื่องหมายว่า "ตอบแล้ว" ทันที'}
                      >
                        {replied ? (
                          <>
                            <Check size={13} strokeWidth={3} /> ตอบแล้ว
                          </>
                        ) : (
                          <>
                            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#ef4444' }} />
                            คลิกเพื่อติ๊กตอบแล้ว
                          </>
                        )}
                      </button>
                    );
                  })()}

                  {isMobile && (
                    <button
                      onClick={() => setMobileTab('profile')}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '3px',
                        padding: '5px 8px',
                        borderRadius: '6px',
                        backgroundColor: '#ffffff',
                        border: '1px solid #cbd5e1',
                        color: '#334155',
                        fontSize: '0.74rem',
                        fontWeight: '700',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap'
                      }}
                      title="ดูข้อมูลลูกค้าและดีล"
                    >
                      <User size={13} /> ข้อมูล
                    </button>
                  )}
                </div>
              </div>

              {/* Option 2: AI Chat TL;DR Summary & Closing Probability Ribbon */}
              {activeLead && (
                <div style={{
                  backgroundColor: '#ffffff',
                  borderBottom: '1px solid #e2e8f0',
                  padding: '7px 16px',
                  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.02)',
                  transition: 'all 0.2s ease'
                }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    flexWrap: 'wrap'
                  }}>
                    {/* Left: AI Summary Pill & 1-Liner */}
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      flex: 1,
                      minWidth: '240px'
                    }}>
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '2px 8px',
                        borderRadius: '6px',
                        backgroundColor: '#eff6ff',
                        color: '#1d4ed8',
                        fontSize: '0.72rem',
                        fontWeight: '800',
                        border: '1px solid #bfdbfe',
                        whiteSpace: 'nowrap',
                        flexShrink: 0
                      }}>
                        <Sparkles size={12} color="#2563eb" />
                        AI สรุปงาน:
                      </span>
                      <span style={{
                        fontSize: '0.77rem',
                        color: '#334155',
                        fontWeight: '600',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        flex: 1
                      }}
                      title={activeChatSummary}
                      >
                        {activeChatSummary}
                      </span>
                    </div>

                    {/* Right: Closing Score Meter & Detail Toggle */}
                    {activeClosingScore && (
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        flexShrink: 0
                      }}>
                        {/* Closing Score Pill */}
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '3px 10px',
                          borderRadius: '999px',
                          backgroundColor: activeClosingScore.score >= 75 ? '#fef2f2' : (activeClosingScore.score >= 45 ? '#fffbeb' : '#f0fdf4'),
                          border: `1.5px solid ${activeClosingScore.color}60`,
                          boxShadow: '0 1px 2px rgba(0,0,0,0.04)'
                        }}>
                          {activeClosingScore.score >= 75 ? (
                            <Flame size={13} color="#ef4444" fill="#ef4444" />
                          ) : (
                            <span style={{ fontSize: '0.76rem' }}>⚡</span>
                          )}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <span style={{
                              fontSize: '0.74rem',
                              fontWeight: '800',
                              color: activeClosingScore.color
                            }}>
                              โอกาสปิดดีล: {activeClosingScore.score}%
                            </span>
                            <span style={{
                              fontSize: '0.68rem',
                              color: '#64748b',
                              fontWeight: '600'
                            }}>
                              ({activeClosingScore.tier})
                            </span>
                          </div>
                          {/* Mini Progress Bar */}
                          <div style={{
                            width: '42px',
                            height: '6px',
                            borderRadius: '999px',
                            backgroundColor: '#e2e8f0',
                            overflow: 'hidden'
                          }}>
                            <div style={{
                              width: `${activeClosingScore.score}%`,
                              height: '100%',
                              backgroundColor: activeClosingScore.color,
                              borderRadius: '999px',
                              transition: 'width 0.5s ease'
                            }} />
                          </div>
                        </div>

                        {/* Toggle Expand Button */}
                        <button
                          type="button"
                          onClick={() => setIsAiSummaryExpanded(!isAiSummaryExpanded)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '3px',
                            padding: '3px 8px',
                            borderRadius: '6px',
                            backgroundColor: isAiSummaryExpanded ? '#f1f5f9' : '#ffffff',
                            border: '1px solid #cbd5e1',
                            color: '#475569',
                            fontSize: '0.70rem',
                            fontWeight: '700',
                            cursor: 'pointer'
                          }}
                          title={isAiSummaryExpanded ? 'ย่อสรุป' : 'ดูสัญญาณซื้อและคำแนะนำ AI'}
                        >
                          {isAiSummaryExpanded ? (
                            <>ย่อ <ChevronUp size={12} /></>
                          ) : (
                            <>สัญญาณซื้อ <ChevronDown size={12} /></>
                          )}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Expanded Drawer: Buying Signals & Recommended Next Action */}
                  {isAiSummaryExpanded && activeClosingScore && (
                    <div style={{
                      marginTop: '8px',
                      paddingTop: '8px',
                      borderTop: '1px dashed #e2e8f0',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                      animation: 'fadeIn 0.2s ease-out'
                    }}>
                      {/* Buying Signals */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.70rem', color: '#64748b', fontWeight: '700' }}>
                          🔍 สัญญาณซื้อที่ตรวจพบ:
                        </span>
                        {activeClosingScore.signals.length > 0 ? (
                          activeClosingScore.signals.map((sig, sIdx) => (
                            <span
                              key={sIdx}
                              style={{
                                fontSize: '0.68rem',
                                padding: '2px 7px',
                                borderRadius: '4px',
                                backgroundColor: '#f8fafc',
                                border: '1px solid #e2e8f0',
                                color: '#334155',
                                fontWeight: '600'
                              }}
                            >
                              {sig}
                            </span>
                          ))
                        ) : (
                          <span style={{ fontSize: '0.68rem', color: '#94a3b8' }}>ยังไม่พบสัญญาณซื้อเฉพาะเจาะจง</span>
                        )}
                      </div>

                      {/* Recommended Action */}
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        padding: '6px 10px',
                        borderRadius: '8px',
                        backgroundColor: '#eff6ff',
                        border: '1px solid #dbeafe',
                        fontSize: '0.73rem',
                        color: '#1e40af'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ fontWeight: '800' }}>🎯 AI แนะนำขั้นตอนถัดไป:</span>
                          <span>{activeClosingScore.recommendedNextStep}</span>
                        </div>
                        <button
                          type="button"
                          onClick={handleGenerateAiDraft}
                          style={{
                            padding: '2px 8px',
                            borderRadius: '4px',
                            backgroundColor: '#2563eb',
                            color: '#ffffff',
                            border: 'none',
                            fontSize: '0.68rem',
                            fontWeight: '700',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          ✨ ให้ AI ร่างตอบทันที
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Context Alert if customer came from a Comment */}
              {(activeLead.sourceType === 'video_comment' || activeLead.sourceType === 'post_comment') && (
                <div style={{
                  backgroundColor: '#fffbeb',
                  borderBottom: '1px solid #fef3c7',
                  padding: '8px 18px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '8px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem', color: '#92400e' }}>
                    <AlertCircle size={15} color="#d97706" />
                    <span>
                      คอมเมนต์สอบถามใต้ {activeLead.sourceTitle || 'คลิป/โพสต์'}
                    </span>
                  </div>

                  <div style={{
                    display: 'flex',
                    backgroundColor: '#ffffff',
                    padding: '2px',
                    borderRadius: '6px',
                    border: '1px solid #fde68a',
                    fontSize: '0.72rem',
                    fontWeight: '600'
                  }}>
                    <button
                      onClick={() => setReplyMode('inbox')}
                      style={{
                        padding: '3px 8px',
                        borderRadius: '4px',
                        backgroundColor: replyMode === 'inbox' ? '#1877f2' : 'transparent',
                        color: replyMode === 'inbox' ? '#ffffff' : '#475569'
                      }}
                    >
                      💬 ส่งเข้า Inbox ส่วนตัว
                    </button>
                    <button
                      onClick={() => setReplyMode('comment')}
                      style={{
                        padding: '3px 8px',
                        borderRadius: '4px',
                        backgroundColor: replyMode === 'comment' ? '#d97706' : 'transparent',
                        color: replyMode === 'comment' ? '#ffffff' : '#475569'
                      }}
                    >
                      ↩️ ตอบใต้คอมเมนต์เดิม
                    </button>
                  </div>
                </div>
              )}

              {/* Chat Messages Stream Wrapper */}
              <div style={{ position: 'relative', flex: 1, minHeight: isMobile ? '160px' : '240px', display: 'flex', flexDirection: 'column' }}>
                <div
                  ref={chatMessagesContainerRef}
                  onScroll={handleChatScroll}
                  onClick={() => setActiveReactionPickerMid(null)}
                  className="scrollable-pane"
                  style={{
                    flex: 1,
                    minHeight: 0,
                    overflowY: 'auto',
                    overscrollBehavior: 'contain',
                    padding: '18px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                    backgroundColor: '#fafafa'
                  }}
                >
                  {/* Load Older Messages Button (Top of Chat) */}
                  {activeLead?.olderMessagesUrl && (
                    <div style={{ display: 'flex', justifyContent: 'center', margin: '4px 0 10px 0' }}>
                      <button
                        type="button"
                        onClick={handleLoadOlderMessages}
                        disabled={isLoadingOlderMessages}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '7px 16px',
                          borderRadius: '20px',
                          backgroundColor: '#ffffff',
                          border: '1.5px solid #cbd5e1',
                          color: '#334155',
                          fontSize: '0.8rem',
                          fontWeight: '700',
                          cursor: isLoadingOlderMessages ? 'wait' : 'pointer',
                          boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
                          transition: 'all 0.15s ease'
                        }}
                        onMouseOver={(e) => {
                          e.currentTarget.style.backgroundColor = '#f8fafc';
                          e.currentTarget.style.borderColor = activeTheme.primary;
                          e.currentTarget.style.color = activeTheme.primary;
                        }}
                        onMouseOut={(e) => {
                          e.currentTarget.style.backgroundColor = '#ffffff';
                          e.currentTarget.style.borderColor = '#cbd5e1';
                          e.currentTarget.style.color = '#334155';
                        }}
                      >
                        {isLoadingOlderMessages ? (
                          <>
                            <RefreshCw size={13} className="animate-spin" />
                            <span>กำลังดึงข้อความเก่า...</span>
                          </>
                        ) : (
                          <>
                            <History size={14} />
                            <span>📜 โหลดประวัติแชทก่อนหน้านี้ (ดูข้อความเก่า)</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                {(!activeLead.messages || activeLead.messages.length === 0) && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                    <div style={{
                      backgroundColor: '#ffffff',
                      border: '1px solid #e2e8f0',
                      borderRadius: '14px 14px 14px 2px',
                      padding: '12px 16px',
                      maxWidth: '80%',
                      boxShadow: 'var(--shadow-sm)'
                    }}>
                      <div style={{ fontSize: '0.74rem', fontWeight: '700', color: '#64748b', marginBottom: '3px' }}>
                        {activeLead.name}
                      </div>
                      <div style={{ fontSize: '0.86rem', color: '#1e293b', lineHeight: '1.45' }}>
                        {activeLead.inquiry}
                      </div>
                      <div style={{ fontSize: '0.68rem', color: '#94a3b8', textAlign: 'right', marginTop: '4px' }}>
                        {activeLead.date}
                      </div>
                    </div>
                  </div>
                )}

                {(activeLead.messages || []).map((msg, idx) => {
                  const isAdmin = msg.sender === 'admin';
                  const msgKey = msg.id || `msg-idx-${idx}`;
                  const isPickerOpen = activeReactionPickerMid === msgKey;

                  const msgDateInfo = getMessageThaiDateInfo(msg, activeLead);
                  const prevMsg = idx > 0 ? (activeLead.messages || [])[idx - 1] : null;
                  const prevMsgDateInfo = prevMsg ? getMessageThaiDateInfo(prevMsg, activeLead) : null;
                  const showDateDivider = msgDateInfo?.dayKey && msgDateInfo.dayKey !== 'unknown' && (!prevMsgDateInfo || msgDateInfo.dayKey !== prevMsgDateInfo.dayKey);

                  const adminReaction = getAdminReaction(msg);
                  const hasHeart = adminReaction?.emoji === '❤️';
                  const hasLike = adminReaction?.emoji === '👍';

                  const reactionGroups = getReactionGroups(msg);
                  const hasReactions = reactionGroups.length > 0;
                  const totalReactionCount = reactionGroups.reduce((acc, g) => acc + g.count, 0);

                  const reactionsTooltip = reactionGroups.length > 0
                    ? reactionGroups.map(g => `${g.emoji} ${g.users.join(', ') || (g.byAdmin ? 'คุณ (แอดมิน)' : 'ลูกค้า')}`).join(' • ') + (adminReaction ? ' (คลิกเพื่อยกเลิก)' : '')
                    : '';

                  return (
                    <React.Fragment key={`frag-${msgKey}`}>
                      {/* Day Divider Pill */}
                      {showDateDivider && (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            margin: idx === 0 ? '4px 0 12px 0' : '18px 0 12px 0',
                            position: 'relative',
                            width: '100%',
                            userSelect: 'none'
                          }}
                        >
                          <div style={{
                            position: 'absolute',
                            left: '12px',
                            right: '12px',
                            height: '1px',
                            backgroundColor: '#e2e8f0',
                            zIndex: 0
                          }} />
                          <div
                            style={{
                              position: 'relative',
                              zIndex: 1,
                              backgroundColor: '#ffffff',
                              border: '1px solid #e2e8f0',
                              borderRadius: '16px',
                              padding: '3px 12px',
                              fontSize: '0.68rem',
                              fontWeight: '700',
                              color: '#64748b',
                              boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px'
                            }}
                            title={`แชทวันที่ ${msgDateInfo.dividerText}`}
                          >
                            <Calendar size={11} color="#0284c7" />
                            <span>{msgDateInfo.dividerText}</span>
                          </div>
                        </div>
                      )}

                      <div
                        id={`msg-bubble-${msgKey}`}
                        className={`msg-bubble-row ${isPickerOpen ? 'picker-open' : ''}`}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: isAdmin ? 'flex-end' : 'flex-start',
                          position: 'relative',
                          margin: hasReactions ? '3px 0 10px 0' : '3px 0'
                        }}
                      >
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          flexDirection: isAdmin ? 'row-reverse' : 'row',
                          maxWidth: '94%'
                        }}>
                          {/* The Message Bubble */}
                          <div
                            onDoubleClick={() => handleStartReply(msg)}
                            title={msgDateInfo?.fullTooltip ? `วันที่คุย: ${msgDateInfo.fullTooltip}` : undefined}
                            style={{
                              backgroundColor: isAdmin ? activeTheme.primary : '#ffffff',
                              color: isAdmin ? '#ffffff' : '#1e293b',
                              border: isAdmin ? 'none' : '1px solid #e2e8f0',
                              borderRadius: isAdmin ? '14px 14px 2px 14px' : '14px 14px 14px 2px',
                              padding: '11px 15px',
                              maxWidth: '82%',
                              boxShadow: (searchQuery.trim() && typeof msg.text === 'string' && msg.text.toLowerCase().includes(searchQuery.trim().toLowerCase()))
                                ? '0 0 0 3px #facc15, 0 2px 8px rgba(250, 204, 21, 0.35)'
                                : 'var(--shadow-sm)',
                              position: 'relative'
                            }}
                          >
                          {/* Clean sender label - only show if human agent or customer */}
                          {(!isAdmin || (msg.adminName && !msg.adminName.includes('Good Vibes') && !msg.adminName.includes('ทาสีกัน') && !msg.adminName.includes('RoomsPainting') && !msg.adminName.includes('ช่างหมี') && msg.adminName !== 'แอดมินเพจ')) && (
                            <div style={{
                              fontSize: '0.7rem',
                              fontWeight: '700',
                              color: isAdmin ? 'rgba(255,255,255,0.85)' : '#64748b',
                              marginBottom: '4px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px'
                            }}>
                              <span>{isAdmin ? `👤 ${msg.adminName}` : activeLead.name}</span>
                              {msg.isComment && (
                                <span style={{ backgroundColor: '#fef3c7', color: '#92400e', padding: '1px 5px', borderRadius: '4px', fontSize: '0.65rem' }}>
                                  จากคอมเมนต์
                                </span>
                              )}
                              {msg.isCommentReply && (
                                <span style={{ backgroundColor: 'rgba(255,255,255,0.2)', padding: '1px 5px', borderRadius: '4px', fontSize: '0.65rem' }}>
                                  ตอบใต้คอมเมนต์
                                </span>
                              )}
                            </div>
                          )}

                          {/* Quoted / Replied Message Box */}
                          {msg.replyTo && (
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                handleScrollToMessage(msg.replyTo.id || msg.replyTo.mid);
                              }}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                padding: '6px 10px',
                                marginBottom: '8px',
                                borderRadius: '8px',
                                backgroundColor: isAdmin ? 'rgba(0, 0, 0, 0.18)' : '#f1f5f9',
                                borderLeft: `3.5px solid ${isAdmin ? '#ffffff' : activeTheme.primary}`,
                                cursor: 'pointer',
                                transition: 'all 0.15s ease'
                              }}
                              onMouseOver={(e) => e.currentTarget.style.opacity = '0.85'}
                              onMouseOut={(e) => e.currentTarget.style.opacity = '1'}
                              title="คลิกเพื่อเลื่อนไปยังข้อความต้นฉบับ"
                            >
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{
                                  fontSize: '0.68rem',
                                  fontWeight: '800',
                                  color: isAdmin ? '#ffffff' : activeTheme.primary,
                                  marginBottom: '2px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '4px'
                                }}>
                                  <CornerDownRight size={11} strokeWidth={2.5} />
                                  <span>
                                    {msg.replyTo.sender === 'admin' ? (msg.replyTo.name || 'คุณ (แอดมิน)') : (msg.replyTo.name || activeLead.name)}
                                  </span>
                                </div>
                                <div style={{
                                  fontSize: '0.74rem',
                                  color: isAdmin ? 'rgba(255, 255, 255, 0.92)' : '#475569',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                  lineHeight: '1.3'
                                }}>
                                  {msg.replyTo.text || (msg.replyTo.attachments?.length > 0 ? (msg.replyTo.attachments[0].type === 'image' ? '🖼️ รูปภาพ' : '📎 ไฟล์แนบ') : 'ข้อความ')}
                                </div>
                              </div>
                              {/* Thumbnail preview if replied to image */}
                              {msg.replyTo.attachments?.some(a => a.type === 'image') && (
                                <div
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const repImg = msg.replyTo.attachments.find(a => a.type === 'image');
                                    if (repImg) handleOpenImageLightbox(repImg, msg.replyTo, 0);
                                  }}
                                  title="คลิกเพื่อดูรูปภาพขนาดใหญ่"
                                  style={{
                                    width: '32px',
                                    height: '32px',
                                    borderRadius: '4px',
                                    overflow: 'hidden',
                                    flexShrink: 0,
                                    backgroundColor: '#000000',
                                    cursor: 'pointer'
                                  }}
                                >
                                  <img
                                    src={msg.replyTo.attachments.find(a => a.type === 'image')?.previewUrl || msg.replyTo.attachments.find(a => a.type === 'image')?.url}
                                    alt="thumb"
                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                  />
                                </div>
                              )}
                            </div>
                          )}

                        {/* Render Attachments (Images, Stickers, Videos, Documents) */}
                        {msg.attachments && msg.attachments.length > 0 && (() => {
                          const normalImages = msg.attachments.filter(a => a.type === 'image' && !a.isSticker);
                          const otherAtts = msg.attachments.filter(a => a.type !== 'image' || a.isSticker);

                          return (
                            <div style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '6px',
                              margin: (msg.text && !msg.text.startsWith('(') && msg.text !== '🖼️ รูปภาพ' && msg.text !== '🏷️ สติกเกอร์' && msg.text !== '📎 ไฟล์แนบ' && msg.text !== '🎥 วิดีโอ') ? '6px 0' : '2px 0'
                            }}>
                              {/* Multi-image album grid layout */}
                              {normalImages.length > 1 ? (
                                <div style={{
                                  display: 'grid',
                                  gridTemplateColumns: normalImages.length === 2 ? 'repeat(2, 1fr)' : 'repeat(auto-fit, minmax(110px, 1fr))',
                                  gap: '5px',
                                  maxWidth: '320px',
                                  borderRadius: '10px',
                                  overflow: 'hidden'
                                }}>
                                  {normalImages.map((att, imgIdx) => (
                                    <div
                                      key={att.id || imgIdx}
                                      onClick={() => handleOpenImageLightbox(att, msg, imgIdx)}
                                      style={{
                                        position: 'relative',
                                        height: normalImages.length > 2 ? '105px' : '135px',
                                        backgroundColor: '#0f172a',
                                        cursor: 'pointer',
                                        overflow: 'hidden',
                                        borderRadius: '6px',
                                        border: isAdmin ? '1px solid rgba(255,255,255,0.2)' : '1px solid #e2e8f0'
                                      }}
                                      title="คลิกเพื่อดูรูปภาพขนาดใหญ่ (เลื่อนดูรูปอื่นๆ ได้)"
                                    >
                                      <img
                                        src={att.previewUrl || att.url}
                                        alt={att.name || 'รูปภาพ'}
                                        loading="lazy"
                                        style={{
                                          width: '100%',
                                          height: '100%',
                                          objectFit: 'cover',
                                          display: 'block',
                                          transition: 'transform 0.2s ease'
                                        }}
                                        onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
                                        onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1.0)'}
                                      />
                                      <div style={{
                                        position: 'absolute',
                                        top: '4px',
                                        right: '4px',
                                        backgroundColor: 'rgba(0,0,0,0.65)',
                                        color: '#ffffff',
                                        padding: '1px 5px',
                                        borderRadius: '4px',
                                        fontSize: '0.62rem',
                                        fontWeight: '700',
                                        backdropFilter: 'blur(3px)'
                                      }}>
                                        #{imgIdx + 1}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                normalImages.map((att, attIdx) => (
                                  <div
                                    key={att.id || attIdx}
                                    onClick={() => handleOpenImageLightbox(att, msg, attIdx)}
                                    style={{
                                      position: 'relative',
                                      borderRadius: '10px',
                                      overflow: 'hidden',
                                      cursor: 'pointer',
                                      maxWidth: '280px',
                                      maxHeight: '260px',
                                      backgroundColor: '#0f172a',
                                      boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
                                      border: isAdmin ? '1px solid rgba(255,255,255,0.2)' : '1px solid #e2e8f0'
                                    }}
                                    title="คลิกเพื่อดูรูปภาพขนาดใหญ่"
                                  >
                                    <img
                                      src={att.previewUrl || att.url}
                                      alt={att.name || 'รูปภาพแนบ'}
                                      loading="lazy"
                                      style={{
                                        width: '100%',
                                        maxHeight: '260px',
                                        objectFit: 'cover',
                                        display: 'block',
                                        transition: 'transform 0.2s ease'
                                      }}
                                      onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.02)'}
                                      onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1.0)'}
                                    />
                                    <div style={{
                                      position: 'absolute',
                                      bottom: '6px',
                                      right: '6px',
                                      backgroundColor: 'rgba(0,0,0,0.65)',
                                      color: '#ffffff',
                                      padding: '2px 7px',
                                      borderRadius: '6px',
                                      fontSize: '0.68rem',
                                      fontWeight: '600',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                      backdropFilter: 'blur(4px)'
                                    }}>
                                      <Maximize2 size={11} /> ขยายรูป
                                    </div>
                                  </div>
                                ))
                              )}

                              {/* Other attachments (Stickers, Videos, Documents) */}
                              {otherAtts.map((att, attIdx) => {
                                if (att.type === 'image' && att.isSticker) {
                                  return (
                                    <img
                                      key={att.id || attIdx}
                                      src={att.previewUrl || att.url}
                                      alt="Sticker"
                                      style={{
                                        width: '105px',
                                        height: '105px',
                                        objectFit: 'contain',
                                        display: 'block'
                                      }}
                                    />
                                  );
                                }

                                if (att.type === 'video') {
                                  return (
                                    <video
                                      key={att.id || attIdx}
                                      src={att.url}
                                      controls
                                      style={{
                                        maxWidth: '280px',
                                        borderRadius: '10px',
                                        border: '1px solid rgba(0,0,0,0.1)'
                                      }}
                                    />
                                  );
                                }

                                // Document or generic file
                                return (
                                  <a
                                    key={att.id || attIdx}
                                    href={att.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    download={att.name || 'document'}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '8px',
                                      padding: '8px 12px',
                                      backgroundColor: isAdmin ? 'rgba(255,255,255,0.18)' : '#f8fafc',
                                      color: isAdmin ? '#ffffff' : '#0f172a',
                                      borderRadius: '8px',
                                      textDecoration: 'none',
                                      fontSize: '0.8rem',
                                      fontWeight: '600',
                                      border: isAdmin ? '1px solid rgba(255,255,255,0.3)' : '1px solid #cbd5e1'
                                    }}
                                  >
                                    <FileText size={18} />
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                      <div style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                                        {att.name || 'ดาวน์โหลดเอกสาร'}
                                      </div>
                                      {att.size && (
                                        <div style={{ fontSize: '0.68rem', opacity: 0.8 }}>
                                          {(att.size / 1024).toFixed(0)} KB
                                        </div>
                                      )}
                                    </div>
                                    <Download size={14} />
                                  </a>
                                );
                              })}
                            </div>
                          );
                        })()}

                        {/* Show text message if not just a placeholder */}
                        {msg.text && (
                          !msg.attachments ||
                          msg.attachments.length === 0 ||
                          (!msg.text.startsWith('(') && msg.text !== '🖼️ รูปภาพ' && msg.text !== '🏷️ สติกเกอร์' && msg.text !== '📎 ไฟล์แนบ' && msg.text !== '🎥 วิดีโอ')
                        ) && (
                            <div style={{ fontSize: '0.86rem', lineHeight: '1.45', wordBreak: 'break-word', whiteSpace: 'pre-wrap' }}>
                              {renderMessageTextWithLinks(msg.text, searchQuery, isAdmin)}
                            </div>
                          )}

                        <div style={{
                          fontSize: '0.68rem',
                          color: isAdmin ? 'rgba(255, 255, 255, 0.9)' : '#64748b',
                          textAlign: 'right',
                          marginTop: '5px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'flex-end',
                          gap: '5px',
                          userSelect: 'none'
                        }}>
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              if (msgDateInfo?.fullTooltip) {
                                try {
                                  navigator.clipboard?.writeText(msgDateInfo.fullTooltip);
                                  setToastNotification(`📋 คัดลอกวันที่คุยแล้ว: ${msgDateInfo.fullTooltip}`);
                                  setTimeout(() => setToastNotification(null), 3500);
                                } catch (err) {}
                              }
                            }}
                            title={msgDateInfo?.fullTooltip ? `วันที่คุย: ${msgDateInfo.fullTooltip} (คลิกเพื่อคัดลอก)` : (msg.time ? `เวลา: ${msg.time}` : undefined)}
                            style={{
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                              fontWeight: '600',
                              color: isAdmin ? 'rgba(255, 255, 255, 0.92)' : '#64748b'
                            }}
                          >
                            <Calendar size={10} style={{ opacity: 0.85 }} />
                            <span>{msgDateInfo?.displayTime || msgDateInfo?.badgeText || msg.time}</span>
                          </span>
                          {isAdmin && (
                            msg.failed ? (
                              <span
                                title={`${msg.error || 'ข้อความนี้ไม่ส่งถึงลูกค้า'} (คลิกเพื่อเปิดตอบใน Meta Business Suite)`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenMetaBusinessSuite();
                                }}
                                style={{
                                  color: '#fee2e2',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '3px',
                                  fontWeight: 700,
                                  backgroundColor: 'rgba(239, 68, 68, 0.45)',
                                  padding: '2px 7px',
                                  borderRadius: '5px',
                                  fontSize: '0.62rem',
                                  cursor: 'pointer',
                                  boxShadow: '0 1px 2px rgba(0,0,0,0.1)'
                                }}
                              >
                                <AlertCircle size={11} color="#fca5a5" />
                                <span>ไม่ส่งถึงลูกค้า (เปิดใน Meta ↗)</span>
                              </span>
                            ) : (() => {
                              const isRead = isCustomerMessageRead(msg, idx, activeLead?.messages, activeLead);
                              return isRead ? (
                                <span
                                  title="ลูกค้าเปิดอ่านข้อความนี้แล้ว"
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '2px',
                                    color: '#ffffff',
                                    fontWeight: '700',
                                    fontSize: '0.64rem',
                                    backgroundColor: 'rgba(255, 255, 255, 0.22)',
                                    padding: '1px 5px',
                                    borderRadius: '10px'
                                  }}
                                >
                                  <CheckCheck size={12} color="#67e8f9" />
                                  <span>อ่านแล้ว</span>
                                </span>
                              ) : (
                                <span
                                  title="ส่งถึงแล้ว (ลูกค้ายังไม่ได้เปิดอ่าน)"
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '2px',
                                    color: 'rgba(255, 255, 255, 0.72)',
                                    fontSize: '0.64rem'
                                  }}
                                >
                                  <CheckCheck size={12} opacity={0.8} />
                                  <span>ส่งแล้ว</span>
                                </span>
                              );
                            })()
                          )}
                        </div>

                        {/* Reaction Pill Badge floating on bottom edge of bubble */}
                        {hasReactions && (
                          <div
                            onClick={(e) => {
                              e.stopPropagation();
                              if (adminReaction) {
                                handleToggleReaction(msg, adminReaction.emoji);
                              } else {
                                handleToggleReaction(msg, '❤️');
                              }
                            }}
                            title={reactionsTooltip}
                            className="reaction-pill-badge"
                            style={{
                              position: 'absolute',
                              bottom: '-11px',
                              [isAdmin ? 'left' : 'right']: '12px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                              backgroundColor: '#ffffff',
                              border: '1px solid #e2e8f0',
                              borderRadius: '20px',
                              padding: '2px 7px',
                              boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                              cursor: 'pointer',
                              zIndex: 6,
                              transition: 'all 0.15s ease'
                            }}
                          >
                            {reactionGroups.map((grp, gIdx) => (
                              <span key={gIdx} style={{ fontSize: '0.86rem', lineHeight: 1 }}>
                                {grp.emoji}
                              </span>
                            ))}
                            {totalReactionCount > 1 && (
                              <span style={{ fontSize: '0.68rem', fontWeight: '700', color: '#475569', marginLeft: '1px' }}>
                                {totalReactionCount}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Hover Action Buttons (Reactions & Reply) - Pure 60fps CSS */}
                      <div
                        className="msg-hover-actions"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '3px',
                          position: 'relative',
                          flexShrink: 0,
                          flexDirection: isAdmin ? 'row-reverse' : 'row'
                        }}
                      >

                        {/* Quick Heart Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleReaction(msg, '❤️');
                          }}
                          title={hasHeart ? 'ยกเลิกส่งหัวใจ (❤️)' : 'ส่งหัวใจ (❤️)'}
                          style={{
                            border: hasHeart ? '1.5px solid #f43f5e' : 'none',
                            backgroundColor: hasHeart ? '#ffe4e6' : '#f1f5f9',
                            borderRadius: '50%',
                            width: '28px',
                            height: '28px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            fontSize: '0.86rem',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                            transition: 'all 0.15s cubic-bezier(0.16, 1, 0.3, 1)',
                            transform: hasHeart ? 'scale(1.08)' : 'scale(1)'
                          }}
                          onMouseOver={(e) => {
                            e.currentTarget.style.transform = 'scale(1.18)';
                            if (!hasHeart) e.currentTarget.style.backgroundColor = '#ffe4e6';
                          }}
                          onMouseOut={(e) => {
                            e.currentTarget.style.transform = hasHeart ? 'scale(1.08)' : 'scale(1)';
                            if (!hasHeart) e.currentTarget.style.backgroundColor = '#f1f5f9';
                          }}
                        >
                          ❤️
                        </button>

                        {/* Quick Like Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleReaction(msg, '👍');
                          }}
                          title={hasLike ? 'ยกเลิกถูกใจ (👍)' : 'กดถูกใจ (👍)'}
                          style={{
                            border: hasLike ? '1.5px solid #3b82f6' : 'none',
                            backgroundColor: hasLike ? '#dbeafe' : '#f1f5f9',
                            borderRadius: '50%',
                            width: '28px',
                            height: '28px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            fontSize: '0.86rem',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                            transition: 'all 0.15s cubic-bezier(0.16, 1, 0.3, 1)',
                            transform: hasLike ? 'scale(1.08)' : 'scale(1)'
                          }}
                          onMouseOver={(e) => {
                            e.currentTarget.style.transform = 'scale(1.18)';
                            if (!hasLike) e.currentTarget.style.backgroundColor = '#dbeafe';
                          }}
                          onMouseOut={(e) => {
                            e.currentTarget.style.transform = hasLike ? 'scale(1.08)' : 'scale(1)';
                            if (!hasLike) e.currentTarget.style.backgroundColor = '#f1f5f9';
                          }}
                        >
                          👍
                        </button>

                        {/* More Reactions / Smile Trigger */}
                        <div style={{ position: 'relative' }}>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveReactionPickerMid(prev => prev === msgKey ? null : msgKey);
                            }}
                            title="เลือกแสดงความรู้สึกอื่นๆ"
                            style={{
                              border: 'none',
                              backgroundColor: isPickerOpen ? '#e2e8f0' : '#f1f5f9',
                              color: '#64748b',
                              borderRadius: '50%',
                              width: '28px',
                              height: '28px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                              transition: 'all 0.15s'
                            }}
                            onMouseOver={(e) => {
                              e.currentTarget.style.backgroundColor = '#e2e8f0';
                              e.currentTarget.style.color = '#0f172a';
                            }}
                            onMouseOut={(e) => {
                              if (!isPickerOpen) {
                                e.currentTarget.style.backgroundColor = '#f1f5f9';
                                e.currentTarget.style.color = '#64748b';
                              }
                            }}
                          >
                            <Smile size={14} />
                          </button>

                          {/* Floating Reaction Picker Popover */}
                          {isPickerOpen && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              style={{
                                position: 'absolute',
                                bottom: '34px',
                                [isAdmin ? 'right' : 'left']: 0,
                                backgroundColor: '#ffffff',
                                borderRadius: '24px',
                                padding: '4px 8px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '3px',
                                boxShadow: '0 10px 25px -5px rgba(0,0,0,0.18), 0 4px 6px -2px rgba(0,0,0,0.06)',
                                border: '1px solid #e2e8f0',
                                zIndex: 50,
                                whiteSpace: 'nowrap',
                                animation: 'scaleIn 0.15s ease'
                              }}
                            >
                              {['❤️', '👍', '😂', '😮', '😢', '🙏', '🎉'].map((em) => {
                                const isSelected = adminReaction?.emoji === em;
                                return (
                                  <button
                                    key={em}
                                    type="button"
                                    onClick={() => handleToggleReaction(msg, em)}
                                    title={isSelected ? `ยกเลิก ${em}` : `ส่ง ${em}`}
                                    style={{
                                      border: 'none',
                                      background: isSelected ? '#f1f5f9' : 'transparent',
                                      borderRadius: '50%',
                                      width: '32px',
                                      height: '32px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      fontSize: '1.15rem',
                                      cursor: 'pointer',
                                      transition: 'transform 0.12s ease',
                                      transform: isSelected ? 'scale(1.2)' : 'scale(1)'
                                    }}
                                    onMouseOver={(e) => { e.currentTarget.style.transform = 'scale(1.35)'; }}
                                    onMouseOut={(e) => { e.currentTarget.style.transform = isSelected ? 'scale(1.2)' : 'scale(1)'; }}
                                  >
                                    {em}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Reply Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStartReply(msg);
                          }}
                          title="ตอบกลับข้อความนี้ (หรือดับเบิลคลิกที่ข้อความ)"
                          style={{
                            border: 'none',
                            backgroundColor: '#f1f5f9',
                            color: '#64748b',
                            borderRadius: '50%',
                            width: '28px',
                            height: '28px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                            transition: 'all 0.15s'
                          }}
                          onMouseOver={(e) => {
                            e.currentTarget.style.backgroundColor = activeTheme.primary;
                            e.currentTarget.style.color = '#ffffff';
                          }}
                          onMouseOut={(e) => {
                            e.currentTarget.style.backgroundColor = '#f1f5f9';
                            e.currentTarget.style.color = '#64748b';
                          }}
                        >
                          <Reply size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
                </div>

                {/* Floating Scroll to Bottom Button */}
                {showScrollBottomBtn && (
                  <button
                    type="button"
                    onClick={() => scrollToBottom('smooth')}
                    style={{
                      position: 'absolute',
                      bottom: '16px',
                      right: '24px',
                      zIndex: 20,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '8px 16px',
                      borderRadius: '999px',
                      backgroundColor: '#1e293b',
                      color: '#ffffff',
                      border: '1.5px solid rgba(255,255,255,0.2)',
                      boxShadow: '0 4px 14px rgba(0, 0, 0, 0.25)',
                      cursor: 'pointer',
                      fontSize: '0.78rem',
                      fontWeight: '700',
                      transition: 'all 0.2s ease'
                    }}
                    onMouseOver={(e) => {
                      e.currentTarget.style.transform = 'scale(1.05)';
                      e.currentTarget.style.backgroundColor = activeTheme.primary;
                    }}
                    onMouseOut={(e) => {
                      e.currentTarget.style.transform = 'scale(1.0)';
                      e.currentTarget.style.backgroundColor = '#1e293b';
                    }}
                    title="เลื่อนลงล่างสุด"
                  >
                    <ChevronDown size={16} />
                    <span>เลื่อนลงล่างสุด</span>
                  </button>
                )}
              </div>

              {/* AI Suggestion Bar & Quick Reply Bar */}
              <div style={{
                padding: '6px 14px',
                backgroundColor: '#f8fafc',
                borderTop: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                overflowX: 'auto',
                flexShrink: 0
              }}>
                {/* AI Draft Button */}
                <button
                  type="button"
                  onClick={handleGenerateAiDraft}
                  disabled={isAiGenerating}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '4px 10px',
                    borderRadius: '999px',
                    backgroundColor: '#7c3aed',
                    color: '#ffffff',
                    fontSize: '0.74rem',
                    fontWeight: '700',
                    border: 'none',
                    whiteSpace: 'nowrap',
                    boxShadow: '0 2px 6px rgba(124, 58, 237, 0.25)'
                  }}
                  title="ให้ AI วิเคราะห์คำถามและร่างคำตอบภาษาไทยให้อัตโนมัติ"
                >
                  <Sparkles size={13} className={isAiGenerating ? 'spin-anim' : ''} />
                  {isAiGenerating ? 'กำลังร่าง...' : '✨ AI ร่างคำตอบให้อัตโนมัติ'}
                </button>

                {/* Quick Portfolio & Color Catalog Button */}
                <button
                  type="button"
                  onClick={() => setIsPortfolioCatalogOpen(true)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '4px 11px',
                    borderRadius: '999px',
                    backgroundColor: '#0284c7',
                    color: '#ffffff',
                    fontSize: '0.74rem',
                    fontWeight: '700',
                    border: 'none',
                    whiteSpace: 'nowrap',
                    boxShadow: '0 2px 6px rgba(2, 132, 199, 0.25)',
                    cursor: 'pointer'
                  }}
                  title="เปิดคลังรูปตัวอย่างสีเทกเจอร์ ผลงานทาสีบ้านและคอนโด เพื่อส่งให้ลูกค้าทันที"
                >
                  <ImageIcon size={13} />
                  <span>🎨 คลังผลงานด่วน (Catalog)</span>
                </button>

                {/* Saved Replies Button (การตอบกลับที่บันทึกไว้) */}
                <button
                  type="button"
                  onClick={() => setIsSavedRepliesOpen(true)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '4px 11px',
                    borderRadius: '999px',
                    backgroundColor: '#1877f2',
                    color: '#ffffff',
                    fontSize: '0.74rem',
                    fontWeight: '700',
                    border: 'none',
                    whiteSpace: 'nowrap',
                    boxShadow: '0 2px 6px rgba(24, 119, 242, 0.25)',
                    cursor: 'pointer'
                  }}
                  title="เปิดรายการตอบกลับที่บันทึกไว้ พร้อมรูปภาพและข้อความสำเร็จรูป"
                >
                  <MessageSquare size={13} />
                  <span>💬 การตอบกลับที่บันทึกไว้</span>
                </button>

                <span style={{ color: '#cbd5e1' }}>|</span>

                {quickReplyTemplates.map(qr => (
                  <button
                    key={qr.id}
                    onClick={() => handleApplyQuickReply(qr.text)}
                    style={{
                      padding: '4px 9px',
                      borderRadius: '999px',
                      backgroundColor: '#ffffff',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.73rem',
                      color: '#334155',
                      whiteSpace: 'nowrap',
                      fontWeight: '500'
                    }}
                    onMouseOver={(e) => e.currentTarget.style.backgroundColor = '#eff6ff'}
                    onMouseOut={(e) => e.currentTarget.style.backgroundColor = '#ffffff'}
                  >
                    {qr.title}
                  </button>
                ))}
              </div>

              {/* Message Composer Form */}
              <form onSubmit={handleSendMessage} style={{
                padding: '10px 14px',
                borderTop: '2px solid #e2e8f0',
                backgroundColor: '#ffffff',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                flexShrink: 0,
                boxShadow: '0 -2px 10px rgba(0, 0, 0, 0.03)'
              }}>
                {/* 24-Hour Messenger Window Policy Banner */}
                {activeLead?.isLiveFacebookLead && !messengerWindowStatus.isComment && (
                  messengerWindowStatus.isOutside24h ? (
                    !dismissed24hBanners[activeLead?.id] && (
                      <div style={{
                        backgroundColor: '#fffbeb',
                        border: '1.5px solid #fde68a',
                        borderRadius: '10px',
                        padding: '9px 13px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        boxShadow: '0 1px 3px rgba(217, 119, 6, 0.08)',
                        animation: 'fadeIn 0.15s ease-out'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                          <div style={{
                            width: '30px',
                            height: '30px',
                            borderRadius: '8px',
                            backgroundColor: '#fef3c7',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}>
                            <AlertTriangle size={17} color="#d97706" />
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: '0.82rem', fontWeight: '800', color: '#92400e', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              <span>ลูกค้าไม่ได้ทักมาเกิน 24 ชั่วโมงแล้ว</span>
                              <span style={{ fontSize: '0.70rem', backgroundColor: '#fef3c7', padding: '1px 6px', borderRadius: '4px', color: '#b45309', border: '1px solid #fde68a' }}>
                                ทักล่าสุด {messengerWindowStatus.hoursAgoText}ที่แล้ว
                              </span>
                            </div>
                            <div style={{ fontSize: '0.74rem', color: '#78350f', marginTop: '2px', lineHeight: '1.4' }}>
                              ตามนโยบายความปลอดภัย Facebook (24h Policy) ระบบภายนอกไม่สามารถส่งข้อความได้ กรุณาตอบผ่าน Meta Business Suite โดยตรง
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() => handleOpenMetaBusinessSuite()}
                            title={`เปิดแชทของ "${activeLead?.name || "ลูกค้า"}" ใน Meta Business Suite (พร้อมคัดลอกข้อความที่พิมพ์ไว้)`}
                            style={{
                              backgroundColor: '#1877f2',
                              color: '#ffffff',
                              border: 'none',
                              borderRadius: '8px',
                              padding: '7px 13px',
                              fontSize: '0.80rem',
                              fontWeight: '700',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              boxShadow: '0 2px 6px rgba(24, 119, 242, 0.3)',
                              transition: 'all 0.15s ease'
                            }}
                            onMouseOver={(e) => e.currentTarget.style.backgroundColor = '#166fe5'}
                            onMouseOut={(e) => e.currentTarget.style.backgroundColor = '#1877f2'}
                          >
                            <span style={{ maxWidth: '220px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>เปิดแชท "{activeLead?.name || "ลูกค้า"}" ใน Meta</span>
                            <ExternalLink size={13} />
                          </button>

                          {facebookPageInboxUrl && (
                            <button
                              type="button"
                              onClick={() => handleOpenMetaBusinessSuite(facebookPageInboxUrl)}
                              title={`เปิดแชทของ "${activeLead?.name || "ลูกค้า"}" ผ่าน Facebook Page Inbox`}
                              style={{
                                backgroundColor: '#ffffff',
                                color: '#1e293b',
                                border: '1px solid #cbd5e1',
                                borderRadius: '8px',
                                padding: '6px 11px',
                                fontSize: '0.74rem',
                                fontWeight: '600',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px',
                                transition: 'all 0.15s ease'
                              }}
                              onMouseOver={(e) => e.currentTarget.style.backgroundColor = '#f1f5f9'}
                              onMouseOut={(e) => e.currentTarget.style.backgroundColor = '#ffffff'}
                            >
                              <span>FB Inbox</span>
                              <ExternalLink size={11} color="#64748b" />
                            </button>
                          )}

                          {/* Close X Button to dismiss yellow banner */}
                          <button
                            type="button"
                            onClick={() => handleDismiss24hBanner(activeLead?.id)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#b45309',
                              cursor: 'pointer',
                              padding: '5px',
                              borderRadius: '6px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              transition: 'all 0.15s ease',
                              marginLeft: '2px'
                            }}
                            title="ปิดการแจ้งเตือนนี้ (ซ่อนแถบสีเหลือง)"
                            onMouseOver={(e) => {
                              e.currentTarget.style.backgroundColor = '#fde68a';
                              e.currentTarget.style.color = '#78350f';
                            }}
                            onMouseOut={(e) => {
                              e.currentTarget.style.backgroundColor = 'transparent';
                              e.currentTarget.style.color = '#b45309';
                            }}
                          >
                            <X size={16} strokeWidth={2.5} />
                          </button>
                        </div>
                      </div>
                    )
                  ) : (
                    <div style={{
                      backgroundColor: '#f0fdf4',
                      border: '1px solid #bbf7d0',
                      borderRadius: '8px',
                      padding: '5px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.74rem',
                      color: '#166534'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#22c55e', display: 'inline-block' }}></span>
                        <span style={{ fontWeight: '700' }}>อยู่ในกรอบเวลา 24 ชม. ของ Facebook</span>
                        <span style={{ color: '#15803d' }}>(ส่งข้อความถึงลูกค้าได้ตามปกติ)</span>
                      </div>
                      <span style={{ color: '#15803d', fontWeight: '700', fontSize: '0.72rem' }}>
                        เหลือเวลาอีก {messengerWindowStatus.remainingText}
                      </span>
                    </div>
                  )
                )}
                {/* Replying / Quoting Message Banner */}
                {replyingToMessage && (
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '7px 12px',
                    backgroundColor: '#eff6ff',
                    borderLeft: '4px solid #1877f2',
                    borderRadius: '8px',
                    border: '1px solid #bfdbfe',
                    animation: 'fadeIn 0.15s ease-out'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
                      <CornerDownRight size={15} color="#1877f2" />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: '0.72rem', fontWeight: '800', color: '#1877f2', display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <span>กำลังตอบกลับ:</span>
                          <span style={{ color: '#0f172a' }}>{replyingToMessage.name}</span>
                        </div>
                        <div style={{
                          fontSize: '0.75rem',
                          color: '#334155',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}>
                          {replyingToMessage.text}
                        </div>
                      </div>
                      {replyingToMessage.attachments?.some(a => a.type === 'image') && (
                        <div style={{ width: '30px', height: '30px', borderRadius: '4px', overflow: 'hidden', flexShrink: 0, backgroundColor: '#000' }}>
                          <img
                            src={replyingToMessage.attachments.find(a => a.type === 'image')?.previewUrl || replyingToMessage.attachments.find(a => a.type === 'image')?.url}
                            alt="reply-thumb"
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleCancelReply}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#64748b',
                        cursor: 'pointer',
                        padding: '3px',
                        borderRadius: '4px',
                        display: 'flex',
                        alignItems: 'center'
                      }}
                      title="ยกเลิกการตอบกลับ"
                    >
                      <X size={15} />
                    </button>
                  </div>
                )}
                {/* Option 4: Smart Follow-Up Reminder & Nudge Banner */}
                {activeFollowUp?.needsFollowUp && !dismissedFollowUps[activeLead?.id] && (
                  <div style={{
                    padding: '8px 12px',
                    borderRadius: '10px',
                    background: activeFollowUp.urgency === 'high'
                      ? 'linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)'
                      : 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)',
                    border: activeFollowUp.urgency === 'high' ? '1.5px solid #f87171' : '1.5px solid #fcd34d',
                    boxShadow: '0 2px 6px rgba(0, 0, 0, 0.03)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                    animation: 'fadeIn 0.2s ease-out'
                  }}>
                    {/* Header */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Clock size={14} color={activeFollowUp.urgency === 'high' ? '#dc2626' : '#d97706'} />
                        <span style={{
                          fontSize: '0.78rem',
                          fontWeight: '800',
                          color: activeFollowUp.urgency === 'high' ? '#991b1b' : '#92400e'
                        }}>
                          ลูกค้ายังไม่ได้ตอบกลับมา {activeFollowUp.badgeText} (ส่งล่าสุดเมื่อ {activeFollowUp.hoursElapsed} ชม. ที่แล้ว)
                        </span>
                        <span style={{
                          fontSize: '0.66rem',
                          padding: '1px 6px',
                          borderRadius: '4px',
                          backgroundColor: activeFollowUp.urgency === 'high' ? '#ef4444' : '#f59e0b',
                          color: '#ffffff',
                          fontWeight: '800'
                        }}>
                          {activeFollowUp.urgency === 'high' ? '⏰ ตามด่วน' : '⏰ แนะนำ Follow-up'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDismissFollowUp(activeLead.id)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#94a3b8',
                          cursor: 'pointer',
                          padding: '2px',
                          borderRadius: '4px',
                          display: 'flex',
                          alignItems: 'center'
                        }}
                        title="ซ่อนการแจ้งเตือนนี้"
                      >
                        <X size={14} />
                      </button>
                    </div>

                    {/* Quick 1-Click Action Buttons */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.70rem', fontWeight: '700', color: '#475569' }}>
                        ⚡ คลิกส่งข้อความตามลูกค้า:
                      </span>
                      {activeFollowUp.templates.map(tpl => (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => handleApplyFollowUpTemplate(tpl.text)}
                          style={{
                            padding: '4px 9px',
                            borderRadius: '6px',
                            backgroundColor: '#ffffff',
                            border: activeFollowUp.urgency === 'high' ? '1px solid #fca5a5' : '1px solid #fde68a',
                            fontSize: '0.72rem',
                            fontWeight: '700',
                            color: '#1e293b',
                            cursor: 'pointer',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            transition: 'all 0.15s ease'
                          }}
                          onMouseOver={(e) => {
                            e.currentTarget.style.backgroundColor = '#eff6ff';
                            e.currentTarget.style.borderColor = '#93c5fd';
                            e.currentTarget.style.transform = 'translateY(-1px)';
                          }}
                          onMouseOut={(e) => {
                            e.currentTarget.style.backgroundColor = '#ffffff';
                            e.currentTarget.style.borderColor = activeFollowUp.urgency === 'high' ? '#fca5a5' : '#fde68a';
                            e.currentTarget.style.transform = 'translateY(0)';
                          }}
                          title={tpl.shortDesc}
                        >
                          {tpl.title}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {/* Multi-Attachment Preview Queue Tray */}
                {selectedAttachments.length > 0 && (
                  <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    padding: '10px 12px',
                    backgroundColor: '#f8fafc',
                    border: '1.5px dashed #3b82f6',
                    borderRadius: '12px',
                    marginBottom: '4px',
                    animation: 'fadeIn 0.2s ease-out'
                  }}>
                    {/* Header info bar */}
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.78rem',
                      fontWeight: '700',
                      color: '#1e3a8a'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span>
                          {selectedAttachments.some(a => a.type !== 'image') ? '📎' : '📷'} แนบไว้ {selectedAttachments.length} รายการ
                        </span>
                        <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: '500' }}>
                          ({(selectedAttachments.reduce((acc, curr) => acc + (curr.size || 0), 0) / 1024).toFixed(0)} KB)
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {selectedAttachments.some(a => a.type !== 'image') ? (
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                              background: '#eff6ff',
                              border: '1px solid #bfdbfe',
                              color: '#1d4ed8',
                              borderRadius: '6px',
                              padding: '3px 8px',
                              fontSize: '0.72rem',
                              fontWeight: '700',
                              cursor: 'pointer'
                            }}
                            title="เลือกไฟล์เอกสาร/PDF เพิ่มอีก"
                          >
                            <Plus size={13} /> เพิ่มไฟล์อีก
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => imageInputRef.current?.click()}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                              background: '#eff6ff',
                              border: '1px solid #bfdbfe',
                              color: '#1d4ed8',
                              borderRadius: '6px',
                              padding: '3px 8px',
                              fontSize: '0.72rem',
                              fontWeight: '700',
                              cursor: 'pointer'
                            }}
                            title="เลือกรูปภาพเพิ่มอีก"
                          >
                            <Plus size={13} /> เพิ่มรูปอีก
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleClearAllAttachments}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '3px',
                            background: '#fee2e2',
                            border: 'none',
                            color: '#dc2626',
                            borderRadius: '6px',
                            padding: '3px 8px',
                            fontSize: '0.72rem',
                            fontWeight: '600',
                            cursor: 'pointer'
                          }}
                          title="ล้างรูปทั้งหมด"
                        >
                          <X size={12} /> ล้างทั้งหมด
                        </button>
                      </div>
                    </div>

                    {/* Scrollable Horizontal Preview Row */}
                    <div style={{
                      display: 'flex',
                      gap: '8px',
                      overflowX: 'auto',
                      paddingBottom: '4px',
                      paddingTop: '2px',
                      overscrollBehavior: 'contain'
                    }}>
                      {selectedAttachments.map((att, idx) => (
                        <div
                          key={att.id || idx}
                          style={{
                            position: 'relative',
                            flexShrink: 0,
                            width: '76px',
                            height: '76px',
                            borderRadius: '10px',
                            border: '1.5px solid #cbd5e1',
                            overflow: 'hidden',
                            backgroundColor: '#ffffff',
                            boxShadow: '0 2px 6px rgba(0,0,0,0.06)'
                          }}
                        >
                          {att.previewUrl ? (
                            <img
                              src={att.previewUrl}
                              alt={att.name || 'preview'}
                              style={{
                                width: '100%',
                                height: '100%',
                                objectFit: 'cover'
                              }}
                            />
                          ) : (
                            <div style={{
                              width: '100%',
                              height: '100%',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: '#eff6ff',
                              color: '#2563eb',
                              padding: '4px'
                            }}>
                              <FileText size={20} />
                              <span style={{ fontSize: '0.6rem', marginTop: '2px', textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', width: '90%' }}>
                                {att.name}
                              </span>
                            </div>
                          )}

                          {/* Index Badge */}
                          <span style={{
                            position: 'absolute',
                            bottom: '3px',
                            left: '3px',
                            backgroundColor: 'rgba(0,0,0,0.65)',
                            color: '#ffffff',
                            borderRadius: '4px',
                            padding: '1px 4px',
                            fontSize: '0.62rem',
                            fontWeight: '800',
                            lineHeight: '1.1'
                          }}>
                            #{idx + 1}
                          </span>

                          {/* Remove Single Button */}
                          <button
                            type="button"
                            onClick={() => handleRemoveSingleAttachment(att.id)}
                            style={{
                              position: 'absolute',
                              top: '3px',
                              right: '3px',
                              width: '20px',
                              height: '20px',
                              borderRadius: '50%',
                              backgroundColor: 'rgba(239, 68, 68, 0.9)',
                              color: '#ffffff',
                              border: '1px solid #ffffff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
                              padding: 0
                            }}
                            title="ลบรูปนี้ออก"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
                  {/* Hidden Photo Input (accept="image/*" multiple) */}
                  <input
                    type="file"
                    ref={imageInputRef}
                    onChange={handleImageSelect}
                    accept="image/*"
                    multiple
                    style={{ display: 'none' }}
                  />

                  {/* Hidden Document Input (multiple) */}
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileSelect}
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.zip,application/pdf"
                    multiple
                    style={{ display: 'none' }}
                  />

                  {/* 1. DEDICATED PHOTO ATTACHMENT BUTTON (Compact Icon with Badge) */}
                  <button
                    type="button"
                    onClick={() => imageInputRef.current?.click()}
                    style={{
                      position: 'relative',
                      width: '42px',
                      height: '42px',
                      borderRadius: '12px',
                      border: selectedAttachments.some(a => a.type === 'image') ? '2px solid #2563eb' : '1px solid #bfdbfe',
                      backgroundColor: selectedAttachments.some(a => a.type === 'image') ? '#dbeafe' : '#eff6ff',
                      color: '#1d4ed8',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      flexShrink: 0,
                      transition: 'all 0.15s ease'
                    }}
                    title="แนบรูปภาพส่งให้ลูกค้า (เลือกได้ทีละหลายรูป)"
                  >
                    <Camera size={19} />
                    {selectedAttachments.filter(a => a.type === 'image').length > 0 && (
                      <span style={{
                        position: 'absolute',
                        top: '-4px',
                        right: '-4px',
                        backgroundColor: '#2563eb',
                        color: '#ffffff',
                        fontSize: '0.65rem',
                        fontWeight: '800',
                        borderRadius: '50%',
                        width: '18px',
                        height: '18px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
                      }}>
                        {selectedAttachments.filter(a => a.type === 'image').length}
                      </span>
                    )}
                  </button>

                  {/* 2. DOCUMENT ATTACHMENT BUTTON (Compact Icon with Badge) */}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    style={{
                      position: 'relative',
                      width: '42px',
                      height: '42px',
                      borderRadius: '12px',
                      border: selectedAttachments.some(a => a.type !== 'image') ? '2px solid #2563eb' : '1px solid #cbd5e1',
                      backgroundColor: selectedAttachments.some(a => a.type !== 'image') ? '#eff6ff' : '#f8fafc',
                      color: selectedAttachments.some(a => a.type !== 'image') ? '#2563eb' : '#64748b',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      flexShrink: 0,
                      transition: 'all 0.15s ease'
                    }}
                    title="แนบเอกสาร PDF หรือไฟล์อื่นๆ"
                  >
                    <Paperclip size={18} />
                    {selectedAttachments.filter(a => a.type !== 'image').length > 0 && (
                      <span style={{
                        position: 'absolute',
                        top: '-4px',
                        right: '-4px',
                        backgroundColor: '#2563eb',
                        color: '#ffffff',
                        fontSize: '0.65rem',
                        fontWeight: '800',
                        borderRadius: '50%',
                        width: '18px',
                        height: '18px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
                      }}>
                        {selectedAttachments.filter(a => a.type !== 'image').length}
                      </span>
                    )}
                  </button>

                  {/* 3. CATALOG BUTTON IN COMPOSER (Compact Icon) */}
                  <button
                    type="button"
                    onClick={() => setIsPortfolioCatalogOpen(true)}
                    style={{
                      width: '42px',
                      height: '42px',
                      borderRadius: '12px',
                      border: '1px solid #ddd6fe',
                      backgroundColor: '#faf5ff',
                      color: '#7e22ce',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      flexShrink: 0,
                      transition: 'all 0.15s ease'
                    }}
                    title="เปิดคลังรูปตัวอย่างสีเทกเจอร์และผลงานทาสี (Catalog)"
                  >
                    <ImageIcon size={18} />
                  </button>

                  {/* 4. SAVED REPLIES BUTTON IN COMPOSER (Compact Icon) */}
                  <button
                    type="button"
                    onClick={() => setIsSavedRepliesOpen(prev => !prev)}
                    style={{
                      width: '42px',
                      height: '42px',
                      borderRadius: '12px',
                      border: isSavedRepliesOpen ? '2px solid #1877f2' : '1px solid #bfdbfe',
                      backgroundColor: isSavedRepliesOpen ? '#1877f2' : '#eff6ff',
                      color: isSavedRepliesOpen ? '#ffffff' : '#1877f2',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      flexShrink: 0,
                      transition: 'all 0.15s ease'
                    }}
                    title="การตอบกลับที่บันทึกไว้ (เลือกข้อความสำเร็จรูป + รูปภาพ ส่งให้ลูกค้า)"
                  >
                    <MessageSquare size={18} />
                  </button>

                  {/* Textarea: Wide, Comfortable & Spacious (4-5 lines visible) */}
                  <textarea
                    ref={chatInputRef}
                    rows={isMobile ? 3 : 4}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onPaste={handlePaste}
                    onDrop={handleDrop}
                    onDragOver={(e) => e.preventDefault()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    placeholder={
                      selectedAttachments.length > 0
                        ? (selectedAttachments.every(a => a.type === 'image')
                          ? `พิมพ์ข้อความแนบไปกับ ${selectedAttachments.length} รูปนี้ (Enter เพื่อส่ง, Shift+Enter เพื่อขึ้นบรรทัดใหม่)...`
                          : `พิมพ์ข้อความอธิบาย ${selectedAttachments.length} ไฟล์นี้ (Enter เพื่อส่ง, Shift+Enter เพื่อขึ้นบรรทัดใหม่)...`)
                        : `พิมพ์ข้อความตอบกลับ ${activeLead.name}... (Enter เพื่อส่ง, Shift+Enter เพื่อขึ้นบรรทัดใหม่)`
                    }
                    style={{
                      flex: 1,
                      minHeight: isMobile ? '80px' : '108px',
                      maxHeight: '220px',
                      padding: '11px 14px',
                      borderRadius: '12px',
                      border: '1.5px solid #cbd5e1',
                      fontSize: '0.88rem',
                      fontFamily: 'inherit',
                      resize: 'vertical',
                      backgroundColor: '#ffffff',
                      lineHeight: '1.5',
                      boxSizing: 'border-box',
                      transition: 'border-color 0.2s, box-shadow 0.2s'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#1877f2';
                      e.target.style.boxShadow = '0 0 0 3px rgba(24, 119, 242, 0.15)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#cbd5e1';
                      e.target.style.boxShadow = 'none';
                    }}
                  />

                  {/* Friendly Send Button */}
                  <button
                    type="submit"
                    disabled={(!replyText.trim() && selectedAttachments.length === 0) || isSendingAttachment}
                    style={{
                      padding: '0 18px',
                      borderRadius: '12px',
                      backgroundColor: (replyText.trim() || selectedAttachments.length > 0) ? '#1877f2' : '#e2e8f0',
                      color: (replyText.trim() || selectedAttachments.length > 0) ? '#ffffff' : '#94a3b8',
                      fontWeight: '700',
                      fontSize: '0.86rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      cursor: ((replyText.trim() || selectedAttachments.length > 0) && !isSendingAttachment) ? 'pointer' : 'not-allowed',
                      height: '44px',
                      boxShadow: (replyText.trim() || selectedAttachments.length > 0) ? '0 2px 8px rgba(24, 119, 242, 0.3)' : 'none',
                      transition: 'all 0.15s ease',
                      flexShrink: 0
                    }}
                  >
                    {isSendingAttachment ? (
                      <>
                        <RefreshCw size={15} className="spin-anim" />
                        {sendingProgress ? `ส่ง ${sendingProgress.current}/${sendingProgress.total}...` : 'ส่ง...'}
                      </>
                    ) : (
                      <>
                        <Send size={15} />
                        {selectedAttachments.length > 1 ? `ส่ง (${selectedAttachments.length})` : 'ส่ง'}
                      </>
                    )}
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>
              เลือกบทสนทนาทางซ้ายเพื่อเริ่มตอบแชท
            </div>
          )}
        </div>

        {/* ============================================================== */}
        {/* 3. RIGHT PANE: CRM PROFILE & FOLLOW-UP REMINDER (Collapsible)    */}
        {/* ============================================================== */}
        {(!isMobile ? isRightPaneOpen : mobileTab === 'profile') && (
          <div
            className={`scrollable-pane chat-pane-right ${isMobile && mobileTab !== 'profile' ? 'mobile-hide' : 'mobile-show'}`}
            style={{
              borderLeft: isMobile ? 'none' : '1px solid #e2e8f0',
              backgroundColor: '#ffffff',
              padding: '14px',
              height: '100%',
              width: isMobile ? '100%' : 'auto',
              minHeight: 0,
              overflowY: 'auto',
              overscrollBehavior: 'contain',
              display: (isMobile && mobileTab !== 'profile') ? 'none' : 'flex',
              flexDirection: 'column',
              gap: '12px'
            }}
          >
            {isMobile && (
              <button
                onClick={() => setMobileTab('chat')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  backgroundColor: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  color: '#1d4ed8',
                  fontSize: '0.82rem',
                  fontWeight: '800',
                  cursor: 'pointer',
                  marginBottom: '2px'
                }}
              >
                <ArrowLeft size={16} /> กลับไปที่หน้าต่างแชท
              </button>
            )}
            {activeLead ? (
              <>
                {/* Admin Memory / Discussion Notes Card */}
                <div style={{
                  backgroundColor: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: '12px',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px'
                }}>
                  {/* Header */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <FileText size={16} color="#2563eb" />
                      <span style={{ fontSize: '0.84rem', fontWeight: '800', color: '#0f172a' }}>
                        📝 บันทึกเตือนความจำแอดมิน
                      </span>
                    </div>
                    <span style={{
                      fontSize: '0.66rem',
                      padding: '2px 7px',
                      borderRadius: '999px',
                      backgroundColor: '#f0fdf4',
                      color: '#16a34a',
                      fontWeight: '700',
                      border: '1px solid #bbf7d0',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '3px'
                    }}>
                      <Check size={11} strokeWidth={3} /> บันทึกอัตโนมัติ
                    </span>
                  </div>

                  <div style={{ fontSize: '0.72rem', color: '#64748b', lineHeight: '1.3' }}>
                    บันทึกสรุปเรื่องที่เคยคุยไว้ ข้อตกลง หรือรายละเอียดสำคัญของลูกค้ารายนี้
                  </div>

                  {/* Textarea */}
                  <textarea
                    rows={5}
                    value={activeLead.notes || ''}
                    onChange={(e) => handleUpdateLeadField('notes', e.target.value)}
                    placeholder="พิมพ์บันทึกเตือนความจำ เช่น:&#10;• เคยคุยอะไรไว้: สนใจทำผนังเทกเจอร์ 12 ตร.ม.&#10;• นัดหมาย: สะดวกให้ช่างเข้าสำรวจวันเสาร์&#10;• ข้อตกลง: ส่งราคาแล้ว รอลูกค้าปรึกษาครอบครัว..."
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1.5px solid #cbd5e1',
                      fontSize: '0.78rem',
                      fontFamily: 'inherit',
                      backgroundColor: '#fffdf5',
                      color: '#0f172a',
                      lineHeight: '1.45',
                      resize: 'vertical',
                      boxSizing: 'border-box'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.backgroundColor = '#ffffff';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#cbd5e1';
                      e.target.style.backgroundColor = '#fffdf5';
                    }}
                  />

                  {/* Quick Preset Append Chips */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '2px' }}>
                    {[
                      '📐 นัดวัดหน้างาน',
                      '💰 ส่งใบเสนอราคาแล้ว',
                      '🎨 ส่งแคตตาล็อกสีแล้ว',
                      '⏳ รอลูกค้าคอนเฟิร์มวัน',
                      '💳 โอนมัดจำแล้ว'
                    ].map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          const current = (activeLead.notes || '').trim();
                          const updated = current ? `${current}\n• ${preset}` : `• ${preset}`;
                          handleUpdateLeadField('notes', updated);
                        }}
                        style={{
                          padding: '2px 7px',
                          borderRadius: '4px',
                          border: '1px solid #e2e8f0',
                          backgroundColor: '#f8fafc',
                          fontSize: '0.67rem',
                          color: '#475569',
                          cursor: 'pointer',
                          fontWeight: '600'
                        }}
                        onMouseOver={(e) => {
                          e.currentTarget.style.backgroundColor = '#eff6ff';
                          e.currentTarget.style.borderColor = '#bfdbfe';
                          e.currentTarget.style.color = '#1d4ed8';
                        }}
                        onMouseOut={(e) => {
                          e.currentTarget.style.backgroundColor = '#f8fafc';
                          e.currentTarget.style.borderColor = '#e2e8f0';
                          e.currentTarget.style.color = '#475569';
                        }}
                        title={`กดเพื่อเพิ่ม "${preset}" ลงในบันทึก`}
                      >
                        + {preset}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Customer Profile & Role / Phone Details */}
                <div style={{
                  padding: '12px',
                  borderRadius: '12px',
                  backgroundColor: '#ffffff',
                  border: '1px solid #e2e8f0',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
                }}>
                  {/* Clean, Compact Header with Customer Avatar and Page */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    paddingBottom: '10px',
                    borderBottom: '1px solid #f1f5f9',
                    marginBottom: '10px'
                  }}>
                    <CustomerAvatar
                      lead={activeLead}
                      size={44}
                      border="2px solid #ffffff"
                      style={{ boxShadow: '0 2px 5px rgba(0,0,0,0.08)', flexShrink: 0 }}
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{
                        fontWeight: '800',
                        fontSize: '0.92rem',
                        color: '#0f172a',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}>
                        {activeLead.name}
                      </div>
                      <div style={{
                        fontSize: '0.72rem',
                        color: activeTheme.badgeText,
                        backgroundColor: activeTheme.badgeBg,
                        border: `1px solid ${activeTheme.badgeBorder}`,
                        padding: '1px 6px',
                        borderRadius: '4px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        marginTop: '2px',
                        fontWeight: '700'
                      }}>
                        {activeTheme.logo ? (
                          <img
                            src={activeTheme.logo}
                            alt=""
                            style={{ width: '14px', height: '14px', borderRadius: '50%', objectFit: 'cover' }}
                            onError={(e) => { e.target.style.display = 'none'; }}
                          />
                        ) : activeTheme.icon} {activeLead.channelName || activeTheme.name}
                      </div>
                    </div>
                  </div>

                  {/* 1. Dropdown: คนที่ทักแชทมาเป็นใคร (ผู้รับเหมา, Turnkey, ผู้ออกแบบ, Owner) */}
                  <div style={{ marginBottom: '10px' }}>
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.76rem',
                      fontWeight: '800',
                      color: '#334155',
                      marginBottom: '5px'
                    }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <User size={13} color="#2563eb" /> คนที่ทักแชทมาเป็นใคร
                      </span>
                      {activeLead.customerRole && (
                        <span style={{
                          fontSize: '0.68rem',
                          color: '#059669',
                          backgroundColor: '#ecfdf5',
                          padding: '1px 5px',
                          borderRadius: '4px',
                          fontWeight: '700'
                        }}>
                          ✓ บันทึกแล้ว
                        </span>
                      )}
                    </div>
                    <div style={{ position: 'relative' }}>
                      {(() => {
                        const currentRoleConfig = CUSTOMER_ROLE_OPTIONS.find(o => o.value === activeLead.customerRole);
                        return (
                          <>
                            <select
                              value={activeLead.customerRole || ''}
                              onChange={(e) => {
                                const role = e.target.value;
                                handleUpdateLeadField('customerRole', role);
                                setToastNotification(`บันทึกประเภทผู้ติดต่อเป็น "${role || 'ไม่ระบุ'}" เรียบร้อยแล้ว`);
                                setTimeout(() => setToastNotification(null), 2500);
                              }}
                              style={{
                                width: '100%',
                                padding: '8px 28px 8px 10px',
                                fontSize: '0.82rem',
                                fontWeight: '700',
                                color: currentRoleConfig?.color || '#334155',
                                backgroundColor: currentRoleConfig?.bg || '#ffffff',
                                border: `1.5px solid ${currentRoleConfig?.border || '#cbd5e1'}`,
                                borderRadius: '8px',
                                cursor: 'pointer',
                                outline: 'none',
                                appearance: 'none',
                                WebkitAppearance: 'none',
                                transition: 'all 0.15s ease',
                                boxSizing: 'border-box'
                              }}
                            >
                              {CUSTOMER_ROLE_OPTIONS.map(opt => (
                                <option key={opt.value} value={opt.value} style={{ color: '#0f172a', backgroundColor: '#ffffff', fontWeight: '600' }}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <ChevronDown
                              size={14}
                              style={{
                                position: 'absolute',
                                right: '10px',
                                top: '50%',
                                transform: 'translateY(-50%)',
                                pointerEvents: 'none',
                                color: currentRoleConfig?.color || '#64748b'
                              }}
                            />
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  {/* 2. ช่องใส่เบอร์โทรศัพท์ */}
                  <div>
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.76rem',
                      fontWeight: '800',
                      color: '#334155',
                      marginBottom: '5px'
                    }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <Phone size={13} color="#2563eb" /> เบอร์โทรศัพท์ลูกค้า
                      </span>
                      {activeLead.phone && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(activeLead.phone);
                              setToastNotification(`📋 คัดลอกเบอร์โทร "${activeLead.phone}" เรียบร้อยแล้ว`);
                              setTimeout(() => setToastNotification(null), 2000);
                            }}
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: 0,
                              fontSize: '0.7rem',
                              color: '#2563eb',
                              cursor: 'pointer',
                              fontWeight: '700',
                              textDecoration: 'underline'
                            }}
                            title="คัดลอกเบอร์โทร"
                          >
                            คัดลอก
                          </button>
                          <a
                            href={`tel:${activeLead.phone.replace(/[^0-9+]/g, '')}`}
                            style={{
                              fontSize: '0.68rem',
                              color: '#059669',
                              fontWeight: '800',
                              textDecoration: 'none',
                              backgroundColor: '#d1fae5',
                              padding: '1px 6px',
                              borderRadius: '4px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px'
                            }}
                            title="กดเพื่อโทรออก"
                          >
                            โทรออก
                          </a>
                        </div>
                      )}
                    </div>
                    <div style={{ position: 'relative' }}>
                      <input
                        type="tel"
                        placeholder="กรอกเบอร์โทร เช่น 081-234-5678"
                        value={activeLead.phone || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          handleUpdateLeadField('phone', val);
                          if (val && (!activeLead.contact || activeLead.contact.includes('@facebook.com'))) {
                            handleUpdateLeadField('contact', val);
                          }
                        }}
                        style={{
                          width: '100%',
                          padding: '8px 10px 8px 30px',
                          fontSize: '0.82rem',
                          fontWeight: '600',
                          color: '#0f172a',
                          backgroundColor: '#ffffff',
                          border: '1.5px solid #cbd5e1',
                          borderRadius: '8px',
                          outline: 'none',
                          boxSizing: 'border-box',
                          transition: 'border-color 0.15s ease'
                        }}
                        onFocus={(e) => e.target.style.borderColor = '#2563eb'}
                        onBlur={(e) => e.target.style.borderColor = '#cbd5e1'}
                      />
                      <Phone
                        size={13}
                        color="#94a3b8"
                        style={{
                          position: 'absolute',
                          left: '10px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          pointerEvents: 'none'
                        }}
                      />
                    </div>
                  </div>

                  {/* 3. ช่องใส่ LINE ID ลูกค้า */}
                  <div style={{ marginTop: '10px' }}>
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.76rem',
                      fontWeight: '800',
                      color: '#334155',
                      marginBottom: '5px'
                    }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <MessageCircle size={13} color="#06c755" /> LINE ID ลูกค้า
                      </span>
                      {activeLead.lineId && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(activeLead.lineId);
                              setToastNotification(`📋 คัดลอก LINE ID "${activeLead.lineId}" เรียบร้อยแล้ว`);
                              setTimeout(() => setToastNotification(null), 2000);
                            }}
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: 0,
                              fontSize: '0.7rem',
                              color: '#059669',
                              cursor: 'pointer',
                              fontWeight: '700',
                              textDecoration: 'underline'
                            }}
                            title="คัดลอก LINE ID"
                          >
                            คัดลอก
                          </button>
                          <a
                            href={activeLead.lineId.startsWith('http')
                              ? activeLead.lineId
                              : `https://line.me/ti/p/~${encodeURIComponent(activeLead.lineId.replace(/^@/, ''))}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              fontSize: '0.68rem',
                              color: '#06c755',
                              fontWeight: '800',
                              textDecoration: 'none',
                              backgroundColor: '#e8fbf0',
                              border: '1px solid #b7f4cb',
                              padding: '1px 6px',
                              borderRadius: '4px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px'
                            }}
                            title="เปิดแอป LINE เพื่อเพิ่มเพื่อน"
                          >
                            เปิด LINE ↗
                          </a>
                        </div>
                      )}
                    </div>
                    <div style={{ position: 'relative' }}>
                      <input
                        type="text"
                        placeholder="กรอก LINE ID เช่น @goodvibes หรือ somchai99"
                        value={activeLead.lineId || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          handleUpdateLeadField('lineId', val);
                        }}
                        style={{
                          width: '100%',
                          padding: '8px 10px 8px 30px',
                          fontSize: '0.82rem',
                          fontWeight: '600',
                          color: '#0f172a',
                          backgroundColor: '#ffffff',
                          border: '1.5px solid #cbd5e1',
                          borderRadius: '8px',
                          outline: 'none',
                          boxSizing: 'border-box',
                          transition: 'border-color 0.15s ease'
                        }}
                        onFocus={(e) => e.target.style.borderColor = '#06c755'}
                        onBlur={(e) => e.target.style.borderColor = '#cbd5e1'}
                      />
                      <MessageCircle
                        size={13}
                        color="#06c755"
                        style={{
                          position: 'absolute',
                          left: '10px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          pointerEvents: 'none'
                        }}
                      />
                    </div>
                  </div>

                  {activeLead.tag && (
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      color: '#64748b',
                      fontSize: '0.72rem',
                      marginTop: '8px',
                      paddingTop: '8px',
                      borderTop: '1px dashed #f1f5f9'
                    }}>
                      <Tag size={12} color="#94a3b8" />
                      <span>แท็ก: {activeLead.tag}</span>
                    </div>
                  )}
                </div>

                {/* AI Sales Intelligence Card */}
                {activeClosingScore && (
                  <div style={{
                    padding: '12px',
                    borderRadius: '10px',
                    backgroundColor: '#ffffff',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.78rem', fontWeight: '800', color: '#0f172a' }}>
                        <Sparkles size={14} color="#7c3aed" />
                        AI โอกาสปิดการขาย
                      </div>
                      <span style={{
                        fontSize: '0.72rem',
                        fontWeight: '800',
                        padding: '2px 8px',
                        borderRadius: '999px',
                        backgroundColor: activeClosingScore.score >= 75 ? '#fef2f2' : (activeClosingScore.score >= 45 ? '#fffbeb' : '#f0fdf4'),
                        color: activeClosingScore.color,
                        border: `1px solid ${activeClosingScore.color}50`
                      }}>
                        {activeClosingScore.score >= 75 ? '🔥 ' : ''}{activeClosingScore.score}% ({activeClosingScore.tier})
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div style={{
                      width: '100%',
                      height: '7px',
                      borderRadius: '999px',
                      backgroundColor: '#f1f5f9',
                      overflow: 'hidden',
                      marginBottom: '10px'
                    }}>
                      <div style={{
                        width: `${activeClosingScore.score}%`,
                        height: '100%',
                        backgroundColor: activeClosingScore.color,
                        borderRadius: '999px',
                        transition: 'width 0.5s ease'
                      }} />
                    </div>

                    {/* Signals List */}
                    {activeClosingScore.signals.length > 0 && (
                      <div style={{ marginBottom: '8px' }}>
                        <div style={{ fontSize: '0.70rem', fontWeight: '700', color: '#64748b', marginBottom: '4px' }}>
                          สัญญาณความสนใจจากแชท:
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                          {activeClosingScore.signals.map((sig, sIdx) => (
                            <div key={sIdx} style={{ fontSize: '0.72rem', color: '#334155', display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <span>•</span> {sig}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Recommended Next Step */}
                    <div style={{
                      padding: '8px 10px',
                      borderRadius: '6px',
                      backgroundColor: '#eff6ff',
                      border: '1px solid #dbeafe',
                      fontSize: '0.72rem',
                      color: '#1e40af'
                    }}>
                      <div style={{ fontWeight: '800', color: '#1d4ed8', marginBottom: '2px' }}>
                        🎯 AI แนะนำขั้นตอนถัดไป:
                      </div>
                      <div>{activeClosingScore.recommendedNextStep}</div>
                    </div>
                  </div>
                )}

                {/* Deal Value */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: '#475569', marginBottom: '3px' }}>
                    มูลค่าดีลคาดการณ์ (บาท):
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: '700', color: '#64748b' }}>฿</span>
                    <input
                      type="number"
                      value={activeLead.dealValue || 0}
                      onChange={(e) => handleUpdateLeadField('dealValue', Number(e.target.value))}
                      style={{
                        width: '100%',
                        padding: '5px 8px',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.84rem',
                        fontWeight: '700',
                        color: '#0f172a'
                      }}
                    />
                  </div>
                </div>

                {/* Admin Assignment */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: '#475569', marginBottom: '3px' }}>
                    แอดมินผู้ดูแล:
                  </label>
                  <select
                    value={activeLead.admin}
                    onChange={(e) => handleUpdateLeadField('admin', e.target.value)}
                    style={{
                      width: '100%',
                      padding: '5px 8px',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.78rem'
                    }}
                  >
                    <option value="แอดมินนนท์">แอดมินนนท์</option>
                    <option value="แอดมินแพรว">แอดมินแพรว</option>
                    <option value="แอดมินโบว์">แอดมินโบว์</option>
                    <option value="ยังไม่ได้มอบหมาย">ยังไม่ได้มอบหมาย</option>
                  </select>
                </div>
              </>
            ) : null}
          </div>
        )}
      </div>

      {/* Full-Screen Enhanced Multi-Image Lightbox Modal */}
      {lightboxData && (lightboxData.images?.[lightboxData.currentIndex] || selectedImageModal) && (() => {
        const activeLightboxImage = lightboxData.images?.[lightboxData.currentIndex] || selectedImageModal;
        const hasMultipleImages = !!(lightboxData.images && lightboxData.images.length > 1);
        const canToggleScope = !!(lightboxData.msgImages && lightboxData.allImages && lightboxData.msgImages.length > 1 && lightboxData.allImages.length > lightboxData.msgImages.length);

        return (
          <div
            onClick={() => {
              setLightboxData(null);
              setLightboxZoom(1);
              setLightboxRotation(0);
            }}
            onTouchStart={handleLightboxTouchStart}
            onTouchEnd={handleLightboxTouchEnd}
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(8, 14, 26, 0.94)',
              backdropFilter: 'blur(12px)',
              zIndex: 99999,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '12px 16px',
              userSelect: 'none',
              animation: 'fadeIn 0.2s ease-out'
            }}
          >
            {/* Modal Header */}
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: '1200px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                color: '#ffffff',
                gap: '12px',
                flexWrap: 'wrap',
                zIndex: 10,
                padding: '4px 8px'
              }}
            >
              {/* Sender & Context Info */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontWeight: '700', fontSize: '0.96rem' }}>
                    {activeLightboxImage.sender}
                  </span>
                  {activeLightboxImage.date && (
                    <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>
                      • {activeLightboxImage.date}
                    </span>
                  )}
                </div>

                {/* Image Counter Badge */}
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    backgroundColor: 'rgba(255, 255, 255, 0.12)',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    padding: '3px 9px',
                    borderRadius: '12px',
                    fontSize: '0.78rem',
                    fontWeight: '600',
                    color: '#e2e8f0'
                  }}
                >
                  <ImageIcon size={13} style={{ color: '#60a5fa' }} />
                  <span>
                    รูปที่ {lightboxData.currentIndex + 1} จาก {lightboxData.images.length} รูป
                  </span>
                </div>

                {/* Scope Switcher (All vs This Message) */}
                {canToggleScope && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      backgroundColor: 'rgba(15, 23, 42, 0.85)',
                      padding: '2px',
                      borderRadius: '8px',
                      border: '1px solid rgba(255, 255, 255, 0.12)'
                    }}
                  >
                    <button
                      onClick={() => handleToggleLightboxScope('all')}
                      style={{
                        padding: '4px 9px',
                        borderRadius: '6px',
                        border: 'none',
                        backgroundColor: lightboxScope === 'all' ? '#2563eb' : 'transparent',
                        color: '#ffffff',
                        fontSize: '0.74rem',
                        fontWeight: '700',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                      title="ดูรูปภาพทั้งหมดในบทสนทนานี้"
                    >
                      ทั้งหมดในแชท ({lightboxData.allImages.length})
                    </button>
                    <button
                      onClick={() => handleToggleLightboxScope('message')}
                      style={{
                        padding: '4px 9px',
                        borderRadius: '6px',
                        border: 'none',
                        backgroundColor: lightboxScope === 'message' ? '#2563eb' : 'transparent',
                        color: '#ffffff',
                        fontSize: '0.74rem',
                        fontWeight: '700',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                      title="ดูเฉพาะรูปภาพในข้อความที่กดเปิด"
                    >
                      เฉพาะข้อความนี้ ({lightboxData.msgImages.length})
                    </button>
                  </div>
                )}
              </div>

              {/* Actions / Tools */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {activeLead && (
                  <button
                    onClick={() => {
                      handleUpdateLeadField('avatar', activeLightboxImage.url);
                      setToastNotification(`📷 ตั้งรูปภาพนี้เป็นรูปโปรไฟล์ของ "${activeLead.name}" เรียบร้อยแล้ว`);
                      setTimeout(() => setToastNotification(null), 3000);
                      setLightboxData(null);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '6px 12px',
                      borderRadius: '7px',
                      backgroundColor: '#2563eb',
                      color: '#ffffff',
                      fontSize: '0.8rem',
                      fontWeight: '700',
                      border: 'none',
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                    onMouseOver={(e) => e.currentTarget.style.backgroundColor = '#1d4ed8'}
                    onMouseOut={(e) => e.currentTarget.style.backgroundColor = '#2563eb'}
                    title="ใช้รูปนี้เป็นรูปโปรไฟล์ของลูกค้าคนนี้"
                  >
                    <Camera size={14} /> {!isMobile && <span>ตั้งเป็นรูปโปรไฟล์ลูกค้า</span>}
                  </button>
                )}

                {/* Rotate Button */}
                <button
                  onClick={() => setLightboxRotation(r => (r + 90) % 360)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '6px 10px',
                    borderRadius: '7px',
                    backgroundColor: 'rgba(255, 255, 255, 0.12)',
                    color: '#ffffff',
                    fontSize: '0.8rem',
                    fontWeight: '600',
                    border: 'none',
                    cursor: 'pointer',
                    transition: 'background-color 0.2s'
                  }}
                  onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.25)'}
                  onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.12)'}
                  title="หมุนรูปภาพ 90 องศา (คีย์ลัด: R)"
                >
                  <RotateCw size={14} /> {!isMobile && <span>หมุนรูป</span>}
                </button>

                {/* Zoom Controls */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    backgroundColor: 'rgba(255, 255, 255, 0.12)',
                    borderRadius: '7px',
                    padding: '2px 4px'
                  }}
                >
                  <button
                    onClick={() => setLightboxZoom(z => Math.max(z - 0.5, 1))}
                    disabled={lightboxZoom <= 1}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: lightboxZoom <= 1 ? '#64748b' : '#ffffff',
                      cursor: lightboxZoom <= 1 ? 'default' : 'pointer',
                      padding: '4px 6px',
                      display: 'flex',
                      alignItems: 'center'
                    }}
                    title="ย่อขนาด (-)"
                  >
                    <ZoomOut size={14} />
                  </button>
                  <button
                    onClick={() => setLightboxZoom(1)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#e2e8f0',
                      fontSize: '0.74rem',
                      fontWeight: '700',
                      padding: '0 4px',
                      cursor: 'pointer',
                      minWidth: '42px',
                      textAlign: 'center'
                    }}
                    title="รีเซ็ตขนาด 100% (กด 0)"
                  >
                    {Math.round(lightboxZoom * 100)}%
                  </button>
                  <button
                    onClick={() => setLightboxZoom(z => Math.min(z + 0.5, 3))}
                    disabled={lightboxZoom >= 3}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: lightboxZoom >= 3 ? '#64748b' : '#ffffff',
                      cursor: lightboxZoom >= 3 ? 'default' : 'pointer',
                      padding: '4px 6px',
                      display: 'flex',
                      alignItems: 'center'
                    }}
                    title="ขยายขนาด (+)"
                  >
                    <ZoomIn size={14} />
                  </button>
                </div>

                {/* Download Button */}
                <a
                  href={activeLightboxImage.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={activeLightboxImage.name || 'image.jpg'}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 11px',
                    borderRadius: '7px',
                    backgroundColor: 'rgba(255, 255, 255, 0.16)',
                    color: '#ffffff',
                    fontSize: '0.8rem',
                    fontWeight: '600',
                    textDecoration: 'none',
                    transition: 'background-color 0.2s'
                  }}
                  onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.28)'}
                  onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.16)'}
                  title="ดาวน์โหลดรูปภาพต้นฉบับ"
                >
                  <Download size={14} /> {!isMobile && <span>ดาวน์โหลด</span>}
                </a>

                {/* Open in New Window */}
                <a
                  href={activeLightboxImage.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '6px 8px',
                    borderRadius: '7px',
                    backgroundColor: 'rgba(255, 255, 255, 0.1)',
                    color: '#ffffff',
                    textDecoration: 'none',
                    transition: 'background-color 0.2s'
                  }}
                  onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.25)'}
                  onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.1)'}
                  title="เปิดรูปในแท็บใหม่"
                >
                  <ExternalLink size={14} />
                </a>

                {/* Close Button */}
                <button
                  onClick={() => {
                    setLightboxData(null);
                    setLightboxZoom(1);
                    setLightboxRotation(0);
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#ffffff',
                    cursor: 'pointer',
                    padding: '6px',
                    borderRadius: '7px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: 'rgba(255, 255, 255, 0.1)',
                    transition: 'all 0.2s'
                  }}
                  onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.7)'}
                  onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.1)'}
                  title="ปิด (Esc)"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Main Viewer Area (Floating Prev/Next Buttons + Main Image) */}
            <div
              style={{
                position: 'relative',
                width: '100%',
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                minHeight: 0,
                padding: '6px 0'
              }}
            >
              {/* Previous Image Floating Button */}
              {hasMultipleImages && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePrevLightboxImage();
                  }}
                  style={{
                    position: 'absolute',
                    left: isMobile ? '8px' : '20px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    zIndex: 30,
                    width: isMobile ? '40px' : '50px',
                    height: isMobile ? '40px' : '50px',
                    borderRadius: '50%',
                    backgroundColor: 'rgba(15, 23, 42, 0.82)',
                    backdropFilter: 'blur(8px)',
                    border: '1.5px solid rgba(255, 255, 255, 0.28)',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.55)',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.backgroundColor = '#2563eb';
                    e.currentTarget.style.borderColor = '#60a5fa';
                    e.currentTarget.style.transform = 'translateY(-50%) scale(1.1)';
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.backgroundColor = 'rgba(15, 23, 42, 0.82)';
                    e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.28)';
                    e.currentTarget.style.transform = 'translateY(-50%) scale(1.0)';
                  }}
                  title="รูปก่อนหน้า (ปุ่มลูกศรซ้าย ← หรือปัดขวา)"
                >
                  <ChevronLeft size={isMobile ? 24 : 30} />
                </button>
              )}

              {/* Central Zoomable / Rotatable Image */}
              <div
                onClick={(e) => e.stopPropagation()}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setLightboxZoom(z => z > 1 ? 1 : 2);
                }}
                style={{
                  maxWidth: '90vw',
                  maxHeight: hasMultipleImages ? 'calc(75vh - 50px)' : '80vh',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '12px',
                  overflow: lightboxZoom > 1 ? 'auto' : 'hidden',
                  transition: 'transform 0.2s ease',
                  transform: `rotate(${lightboxRotation}deg) scale(${lightboxZoom})`,
                  cursor: lightboxZoom > 1 ? 'grab' : 'zoom-in',
                  boxShadow: '0 25px 60px rgba(0,0,0,0.6)'
                }}
                title={lightboxZoom > 1 ? 'ดับเบิลคลิกเพื่อรีเซ็ตขนาด' : 'ดับเบิลคลิกเพื่อซูมขยาย'}
              >
                <img
                  src={activeLightboxImage.url}
                  alt={activeLightboxImage.name || 'Full View'}
                  key={activeLightboxImage.url || lightboxData.currentIndex}
                  style={{
                    maxWidth: '100%',
                    maxHeight: hasMultipleImages ? 'calc(75vh - 50px)' : '80vh',
                    objectFit: 'contain',
                    display: 'block',
                    borderRadius: '8px',
                    userSelect: 'none',
                    animation: 'fadeIn 0.18s ease-out'
                  }}
                />
              </div>

              {/* Next Image Floating Button */}
              {hasMultipleImages && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleNextLightboxImage();
                  }}
                  style={{
                    position: 'absolute',
                    right: isMobile ? '8px' : '20px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    zIndex: 30,
                    width: isMobile ? '40px' : '50px',
                    height: isMobile ? '40px' : '50px',
                    borderRadius: '50%',
                    backgroundColor: 'rgba(15, 23, 42, 0.82)',
                    backdropFilter: 'blur(8px)',
                    border: '1.5px solid rgba(255, 255, 255, 0.28)',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.55)',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.backgroundColor = '#2563eb';
                    e.currentTarget.style.borderColor = '#60a5fa';
                    e.currentTarget.style.transform = 'translateY(-50%) scale(1.1)';
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.backgroundColor = 'rgba(15, 23, 42, 0.82)';
                    e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.28)';
                    e.currentTarget.style.transform = 'translateY(-50%) scale(1.0)';
                  }}
                  title="รูปถัดไป (ปุ่มลูกศรขวา → หรือปัดซ้าย)"
                >
                  <ChevronRight size={isMobile ? 24 : 30} />
                </button>
              )}
            </div>

            {/* Bottom Bar: Thumbnail Carousel Tray & Navigation Hints */}
            {hasMultipleImages && (
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  width: '100%',
                  maxWidth: '920px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '6px',
                  zIndex: 10
                }}
              >
                {/* Horizontal Scrollable Thumbnail Carousel */}
                <div
                  ref={lightboxThumbnailsRef}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '6px 12px',
                    maxWidth: '100%',
                    overflowX: 'auto',
                    backgroundColor: 'rgba(15, 23, 42, 0.78)',
                    backdropFilter: 'blur(10px)',
                    borderRadius: '14px',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.4)',
                    scrollbarWidth: 'thin'
                  }}
                >
                  {lightboxData.images.map((img, idx) => {
                    const isActive = idx === lightboxData.currentIndex;
                    return (
                      <div
                        key={img.id || idx}
                        data-active={isActive ? 'true' : 'false'}
                        onClick={() => handleSelectLightboxIndex(idx)}
                        style={{
                          position: 'relative',
                          width: isMobile ? '48px' : '56px',
                          height: isMobile ? '48px' : '56px',
                          borderRadius: '8px',
                          overflow: 'hidden',
                          cursor: 'pointer',
                          flexShrink: 0,
                          border: isActive ? '2.5px solid #3b82f6' : '1.5px solid rgba(255, 255, 255, 0.2)',
                          boxShadow: isActive ? '0 0 14px rgba(59, 130, 246, 0.7)' : 'none',
                          transform: isActive ? 'scale(1.08)' : 'scale(1.0)',
                          opacity: isActive ? 1 : 0.65,
                          transition: 'all 0.18s ease',
                          backgroundColor: '#0f172a'
                        }}
                        onMouseOver={(e) => {
                          if (!isActive) {
                            e.currentTarget.style.opacity = '1';
                            e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.6)';
                          }
                        }}
                        onMouseOut={(e) => {
                          if (!isActive) {
                            e.currentTarget.style.opacity = '0.65';
                            e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.2)';
                          }
                        }}
                        title={`รูปที่ ${idx + 1}`}
                      >
                        <img
                          src={img.previewUrl || img.url}
                          alt={`thumb-${idx + 1}`}
                          style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            display: 'block'
                          }}
                        />
                        <div
                          style={{
                            position: 'absolute',
                            bottom: '2px',
                            right: '2px',
                            backgroundColor: 'rgba(0, 0, 0, 0.75)',
                            color: '#ffffff',
                            padding: '1px 4px',
                            borderRadius: '3px',
                            fontSize: '0.6rem',
                            fontWeight: '700',
                            lineHeight: '1'
                          }}
                        >
                          #{idx + 1}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Navigation Hints */}
                <div
                  style={{
                    color: '#94a3b8',
                    fontSize: '0.72rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    textAlign: 'center'
                  }}
                >
                  <span>💡 กดปุ่มลูกศร <b>←</b> <b>→</b> บนคีย์บอร์ด หรือปัดหน้าจอเพื่อเลื่อนดูรูป</span>
                  {!isMobile && <span>• ดับเบิลคลิกเพื่อซูม</span>}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Portfolio & Texture Color Catalog Modal */}
      <PortfolioCatalogModal
        isOpen={isPortfolioCatalogOpen}
        onClose={() => setIsPortfolioCatalogOpen(false)}
        onSelectPhotoToSend={handleSelectCatalogPhoto}
        onSelectMultiplePhotosToSend={handleSelectMultipleCatalogPhotos}
        onInsertDescription={handleInsertCatalogDescription}
        activeLead={activeLead}
      />

      {/* Saved Replies (การตอบกลับที่บันทึกไว้ พร้อมรูปภาพ) Modal */}
      <SavedRepliesModal
        isOpen={isSavedRepliesOpen}
        onClose={() => setIsSavedRepliesOpen(false)}
        onSelectReply={handleSelectSavedReply}
      />

      {/* Customer Avatar Customization Modal */}
      {isAvatarModalOpen && activeLead && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 99999,
            padding: '16px'
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsAvatarModalOpen(false);
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              maxWidth: '480px',
              width: '100%',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              overflow: 'hidden'
            }}
          >
            {/* Header */}
            <div style={{
              padding: '16px 20px',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: '#f8fafc'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Camera size={18} color="#2563eb" />
                <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: '800', color: '#0f172a' }}>
                  เปลี่ยนรูปโปรไฟล์ลูกค้า
                </h3>
              </div>
              <button
                onClick={() => setIsAvatarModalOpen(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '4px',
                  borderRadius: '6px'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '20px', maxHeight: '78vh', overflowY: 'auto' }}>
              {/* Current Avatar Preview */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '16px',
                padding: '12px 16px',
                backgroundColor: '#f1f5f9',
                borderRadius: '12px',
                marginBottom: '20px'
              }}>
                <CustomerAvatar lead={activeLead} size={64} border="3px solid #ffffff" style={{ boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }} />
                <div>
                  <div style={{ fontWeight: '800', fontSize: '0.95rem', color: '#0f172a' }}>
                    {activeLead.name}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px' }}>
                    {activeLead.avatar ? '🟢 ใช้รูปภาพโปรไฟล์ที่กำหนดเอง' : '🔵 ใช้รูปภาพอัตโนมัติประจำตัว'}
                  </div>
                  {activeLead.avatar && (
                    <button
                      onClick={() => {
                        handleUpdateLeadField('avatar', null);
                        setToastNotification(`รีเซ็ตรูปโปรไฟล์ของ "${activeLead.name}" เป็นค่าเริ่มต้นแล้ว`);
                        setTimeout(() => setToastNotification(null), 3000);
                        setIsAvatarModalOpen(false);
                      }}
                      style={{
                        marginTop: '6px',
                        padding: '3px 8px',
                        fontSize: '0.72rem',
                        fontWeight: '700',
                        color: '#ef4444',
                        background: '#fee2e2',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer'
                      }}
                    >
                      ล้างรูป / กลับเป็นค่าเริ่มต้น
                    </button>
                  )}
                </div>
              </div>

              {/* Action 1: Upload from Device */}
              <div style={{ marginBottom: '18px' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '800', color: '#334155', marginBottom: '8px' }}>
                  📤 1. อัปโหลดรูปภาพจากอุปกรณ์
                </label>
                <input
                  type="file"
                  ref={avatarFileInputRef}
                  accept="image/*"
                  onChange={handleAvatarFileUpload}
                  style={{ display: 'none' }}
                />
                <button
                  onClick={() => avatarFileInputRef.current?.click()}
                  style={{
                    width: '100%',
                    padding: '10px 16px',
                    backgroundColor: '#ffffff',
                    border: '2px dashed #93c5fd',
                    borderRadius: '10px',
                    color: '#2563eb',
                    fontWeight: '700',
                    fontSize: '0.86rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    transition: 'all 0.15s ease'
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.backgroundColor = '#eff6ff';
                    e.currentTarget.style.borderColor = '#3b82f6';
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.backgroundColor = '#ffffff';
                    e.currentTarget.style.borderColor = '#93c5fd';
                  }}
                >
                  <Camera size={16} /> เลือกรูปภาพจากคอม/มือถือ (ย่อขนาดอัตโนมัติ)
                </button>
              </div>

              {/* Action 2: Preset Avatar Gallery */}
              <div style={{ marginBottom: '18px' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '800', color: '#334155', marginBottom: '8px' }}>
                  ✨ 2. เลือกจากคลังรูปโปรไฟล์สำเร็จรูป
                </label>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  gap: '10px'
                }}>
                  {PRESET_AVATARS.map((url, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        handleUpdateLeadField('avatar', url);
                        setToastNotification(`📷 เปลี่ยนรูปโปรไฟล์ของ "${activeLead.name}" เรียบร้อยแล้ว`);
                        setTimeout(() => setToastNotification(null), 3000);
                        setIsAvatarModalOpen(false);
                      }}
                      style={{
                        padding: 0,
                        border: activeLead.avatar === url ? '3px solid #2563eb' : '2px solid transparent',
                        borderRadius: '50%',
                        cursor: 'pointer',
                        overflow: 'hidden',
                        aspectRatio: '1/1',
                        transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
                      }}
                      onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.08)'}
                      onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
                    >
                      <img
                        src={url}
                        alt={`Preset ${idx + 1}`}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    </button>
                  ))}
                </div>
              </div>

              {/* Action 3: Direct URL */}
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '800', color: '#334155', marginBottom: '8px' }}>
                  🔗 3. วางลิงก์รูปภาพ (Direct Image URL)
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="url"
                    placeholder="https://example.com/avatar.jpg"
                    value={customAvatarUrlInput}
                    onChange={(e) => setCustomAvatarUrlInput(e.target.value)}
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.82rem',
                      outline: 'none'
                    }}
                  />
                  <button
                    onClick={() => {
                      if (!customAvatarUrlInput.trim()) return;
                      handleUpdateLeadField('avatar', customAvatarUrlInput.trim());
                      setToastNotification(`📷 อัปเดตรูปโปรไฟล์ของ "${activeLead.name}" เรียบร้อยแล้ว`);
                      setTimeout(() => setToastNotification(null), 3000);
                      setCustomAvatarUrlInput('');
                      setIsAvatarModalOpen(false);
                    }}
                    style={{
                      padding: '8px 14px',
                      backgroundColor: '#2563eb',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '8px',
                      fontWeight: '700',
                      fontSize: '0.82rem',
                      cursor: 'pointer'
                    }}
                  >
                    บันทึก
                  </button>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div style={{
              padding: '12px 20px',
              backgroundColor: '#f8fafc',
              borderTop: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'flex-end'
            }}>
              <button
                onClick={() => setIsAvatarModalOpen(false)}
                style={{
                  padding: '7px 16px',
                  backgroundColor: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  color: '#475569',
                  fontWeight: '700',
                  fontSize: '0.82rem',
                  cursor: 'pointer'
                }}
              >
                ปิด
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
