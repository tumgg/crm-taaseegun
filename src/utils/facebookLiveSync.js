// Utility to fetch real live conversations and messages from Meta Graph API

// Helper: Extract numeric millisecond timestamp of last activity from any lead object
export function getLeadTimestamp(lead) {
  if (!lead) return 0;

  let maxT = 0;

  // 1. Direct timestamp if valid number
  if (typeof lead.timestamp === 'number' && !isNaN(lead.timestamp) && lead.timestamp > 0) {
    maxT = lead.timestamp;
  }

  // 2. updatedTime ISO string from Facebook Meta Graph API
  if (lead.updatedTime) {
    const t = new Date(lead.updatedTime).getTime();
    if (!isNaN(t) && t > maxT) maxT = t;
  }

  // 3. Scan messages for latest timestamp across thread
  if (Array.isArray(lead.messages) && lead.messages.length > 0) {
    for (const msg of lead.messages) {
      if (!msg) continue;
      const t = msg.timestamp || (msg.created_time ? new Date(msg.created_time).getTime() : 0);
      if (t && !isNaN(t) && t > maxT) {
        maxT = t;
      }
    }
  }

  if (maxT > 0) return maxT;

  // 4. Parse lead.date (e.g. "2026-10-05 14:11" or ISO string)
  if (lead.date) {
    let parsed = new Date(lead.date).getTime();
    if (!isNaN(parsed) && parsed > 0) return parsed;

    const parts = String(lead.date).trim().split(' ');
    if (parts.length >= 2) {
      const dParts = parts[0].split('-');
      const tParts = parts[1].split(':');
      if (dParts.length === 3 && tParts.length >= 2) {
        const d = new Date(
          parseInt(dParts[0], 10),
          parseInt(dParts[1], 10) - 1,
          parseInt(dParts[2], 10),
          parseInt(tParts[0], 10),
          parseInt(tParts[1], 10)
        );
        if (!isNaN(d.getTime())) return d.getTime();
      }
    }
  }

  return 0;
}

// Helper: Always sort array of leads by newest activity first
export function sortLeadsByLatest(leads) {
  if (!Array.isArray(leads)) return [];
  return [...leads].sort((a, b) => getLeadTimestamp(b) - getLeadTimestamp(a));
}

// Persistent storage for message reply quotes so quotes are never lost during sync or page refresh
const REPLY_QUOTES_KEY = 'omnisocial_reply_quotes_map_v1';

export function saveReplyQuoteCache(key, replyToObj) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (!key || !replyToObj) return;
    const raw = localStorage.getItem(REPLY_QUOTES_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[String(key)] = replyToObj;
    localStorage.setItem(REPLY_QUOTES_KEY, JSON.stringify(map));
  } catch (e) {
    console.warn('Failed to save reply quote to cache:', e);
  }
}

export function getReplyQuoteCache(key) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    if (!key) return null;
    const raw = localStorage.getItem(REPLY_QUOTES_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw);
    return map[String(key)] || null;
  } catch (e) {
    return null;
  }
}

// Helper: Format conversation time friendly (e.g., 2 นาทีก่อน, 14:49, เมื่อวาน, 24 ก.ย.)
export function formatConversationTime(lead) {
  const ts = getLeadTimestamp(lead);
  if (!ts) {
    return lead?.date?.split(' ')[1] || 'เมื่อสักครู่';
  }

  const msgDate = new Date(ts);
  const now = new Date();

  const diffMs = now.getTime() - ts;
  const diffMinutes = Math.floor(diffMs / (1000 * 60));

  if (diffMinutes < 1) return 'เมื่อสักครู่';
  if (diffMinutes < 60) return `${diffMinutes} นาทีก่อน`;

  const isToday =
    msgDate.getDate() === now.getDate() &&
    msgDate.getMonth() === now.getMonth() &&
    msgDate.getFullYear() === now.getFullYear();

  const pad = (n) => String(n).padStart(2, '0');
  const timeStr = `${pad(msgDate.getHours())}:${pad(msgDate.getMinutes())}`;

  if (isToday) return timeStr;

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const isYesterday =
    msgDate.getDate() === yesterday.getDate() &&
    msgDate.getMonth() === yesterday.getMonth() &&
    msgDate.getFullYear() === yesterday.getFullYear();

  if (isYesterday) return `เมื่อวาน ${timeStr}`;

  const thaiMonths = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  if (msgDate.getFullYear() === now.getFullYear()) {
    return `${msgDate.getDate()} ${thaiMonths[msgDate.getMonth()]}`;
  }

  const thaiShortYear = (msgDate.getFullYear() + 543) % 100;
  return `${msgDate.getDate()} ${thaiMonths[msgDate.getMonth()]} ${thaiShortYear}`;
}

// Parse and normalize Facebook Graph API messages array
export function parseFacebookMessagesArray(dataArray, pageId, pageName, customerName, convId) {
  if (!Array.isArray(dataArray) || dataArray.length === 0) return [];

  // Sort ascending by created_time (oldest first, newest last)
  const sorted = [...dataArray].sort((a, b) => {
    const timeA = a.created_time ? new Date(a.created_time).getTime() : 0;
    const timeB = b.created_time ? new Date(b.created_time).getTime() : 0;
    return timeA - timeB;
  });

  const parsed = sorted.map(m => {
    const isFromPage = String(m.from?.id) === String(pageId) || m.is_echo === true || Boolean(pageName && m.from?.name && m.from.name.includes(pageName));
    const msgDate = m.created_time ? new Date(m.created_time) : new Date();
    const timeStr = `${String(msgDate.getHours()).padStart(2, '0')}:${String(msgDate.getMinutes()).padStart(2, '0')}`;

    // Parse attachments (photos, videos, audio, documents, stickers)
    const rawAtts = m.attachments?.data || [];
    const parsedAttachments = rawAtts.map(att => normalizeAttachment(att)).filter(Boolean);

    let text = typeof m.message === 'string' && m.message.trim() ? m.message.trim() : '';
    if (!text && parsedAttachments.length > 0) {
      if (parsedAttachments.some(a => a.isSticker)) {
        text = '🏷️ สติกเกอร์';
      } else if (parsedAttachments.some(a => a.type === 'image')) {
        text = '🖼️ รูปภาพ';
      } else if (parsedAttachments.some(a => a.type === 'video')) {
        text = '🎥 วิดีโอ';
      } else {
        text = '📎 ไฟล์แนบ';
      }
    } else if (!text) {
      text = '(ข้อความว่าง)';
    }

    // Extract reply_to info from Facebook Messenger payload if present
    let parsedReplyTo = null;
    if (m.reply_to) {
      const targetMid = m.reply_to.mid || m.reply_to.id || (typeof m.reply_to === 'string' ? m.reply_to : null);
      parsedReplyTo = {
        id: targetMid,
        mid: targetMid,
        text: m.reply_to.message || m.reply_to.text || '',
        sender: m.reply_to.from?.id === pageId ? 'admin' : 'lead',
        name: m.reply_to.from?.id === pageId ? (pageName || 'คุณ (แอดมิน)') : customerName
      };
    }

    // Check persistent reply quote cache if Facebook Graph API didn't return reply_to
    if (!parsedReplyTo && m.id) {
      parsedReplyTo = getReplyQuoteCache(m.id) || getReplyQuoteCache(`${convId}_${text}`) || null;
    }
    if (parsedReplyTo && m.id) {
      saveReplyQuoteCache(m.id, parsedReplyTo);
    }

    return {
      id: m.id || `msg-${Date.now()}-${Math.random()}`,
      sender: isFromPage ? 'admin' : 'lead',
      adminName: isFromPage ? (pageName || 'แอดมินเพจ') : undefined,
      text: text,
      attachments: parsedAttachments,
      time: timeStr,
      created_time: m.created_time,
      timestamp: m.created_time ? new Date(m.created_time).getTime() : Date.now(),
      replyTo: parsedReplyTo
    };
  });

  // Post-process to resolve any replyTo against the messages in this thread
  parsed.forEach(item => {
    if (item.replyTo) {
      const ref = parsed.find(target => target.id === item.replyTo.id || target.id === item.replyTo.mid);
      if (ref) {
        if (!item.replyTo.text || item.replyTo.text === '') {
          item.replyTo.text = ref.text;
        }
        item.replyTo.sender = ref.sender;
        item.replyTo.name = ref.sender === 'admin' ? (ref.adminName || 'คุณ (แอดมิน)') : customerName;
        item.replyTo.attachments = ref.attachments;
      }
      if (item.id) {
        saveReplyQuoteCache(item.id, item.replyTo);
      }
    }
  });

  // Resolve read status: Any admin message sent before a customer message is definitively read!
  let lastCustomerTimestamp = 0;
  parsed.forEach(item => {
    if (item.sender === 'lead' && (item.timestamp || 0) > lastCustomerTimestamp) {
      lastCustomerTimestamp = item.timestamp || 0;
    }
  });

  parsed.forEach(item => {
    if (item.sender === 'admin') {
      if (lastCustomerTimestamp > 0 && (item.timestamp || 0) <= lastCustomerTimestamp) {
        item.isRead = true;
      }
    }
  });

  return parsed;
}

// Helper to generate authenticated CRM headers for backend proxy
export function getCrmAuthHeaders(additional = {}) {
  const headers = { 'Content-Type': 'application/json', ...additional };
  try {
    const userStr = typeof window !== 'undefined' ? localStorage.getItem('omnisocial_current_user') : null;
    if (userStr) {
      const user = JSON.parse(userStr);
      headers['X-Admin-Session'] = btoa(unescape(encodeURIComponent(JSON.stringify({
        id: user.id || 'user-tumkung',
        role: user.role || 'owner',
        name: user.name || 'พี่ตั้ม'
      }))));
    } else {
      headers['X-Admin-Session'] = btoa(JSON.stringify({ id: 'user-tumkung', role: 'owner', name: 'พี่ตั้ม' }));
    }
  } catch {
    headers['X-Admin-Session'] = btoa(JSON.stringify({ id: 'user-tumkung', role: 'owner', name: 'พี่ตั้ม' }));
  }
  return headers;
}

// Fetch older conversation messages via pagination URL
export async function fetchOlderConversationMessages(olderUrl, pageId, pageName, customerName, convId, pageToken) {
  if (!olderUrl) return { messages: [], nextOlderUrl: null, hasMore: false };
  try {
    // 1. Try secure backend serverless proxy first
    try {
      const res = await fetch('/api/facebook', {
        method: 'POST',
        headers: getCrmAuthHeaders(),
        body: JSON.stringify({
          action: 'get_older_messages',
          olderUrl,
          pageId,
          pageName,
          customerName,
          convId
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          return {
            messages: data.messages || [],
            nextOlderUrl: data.nextOlderUrl || null,
            hasMore: !!data.hasMore
          };
        }
      }
    } catch (proxyErr) {
      console.warn('Backend older messages proxy failed, falling back:', proxyErr);
    }

    // 2. Direct Graph API fallback if token present (local development)
    let targetUrl = olderUrl;
    if (pageToken && !targetUrl.includes('access_token=')) {
      targetUrl += (targetUrl.includes('?') ? '&' : '?') + `access_token=${encodeURIComponent(pageToken)}`;
    }
    const res = await fetch(targetUrl);
    const data = await res.json();
    if (data.data && Array.isArray(data.data)) {
      const parsed = parseFacebookMessagesArray(data.data, pageId, pageName, customerName, convId);
      return {
        messages: parsed,
        nextOlderUrl: data.paging?.next || null,
        hasMore: !!data.paging?.next
      };
    }
    return { messages: [], nextOlderUrl: null, hasMore: false };
  } catch (err) {
    console.error('Error fetching older conversation messages:', err);
    return { messages: [], nextOlderUrl: null, hasMore: false };
  }
}

export async function fetchLiveFacebookConversations(pageId, pageToken, pageName) {
  let proxyErrorMessage = null;
  try {
    // 1. Try secure backend serverless proxy first (/api/facebook)
    try {
      const proxyUrl = `/api/facebook?action=get_conversations&pageId=${encodeURIComponent(pageId)}&pageName=${encodeURIComponent(pageName || '')}`;
      const res = await fetch(proxyUrl, {
        headers: getCrmAuthHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.leads)) {
          return sortLeadsByLatest(data.leads);
        }
      } else {
        const errData = await res.json().catch(() => ({}));
        proxyErrorMessage = errData.error || errData.message || `HTTP ${res.status}`;
      }
    } catch (proxyErr) {
      console.warn('Backend proxy fetch failed, falling back to direct Graph API if token available:', proxyErr);
    }

    if (!pageToken) {
      // Surface backend failures (e.g. expired/invalid page token) instead of silently returning nothing
      if (proxyErrorMessage) throw new Error(proxyErrorMessage);
      return [];
    }

    const url = `https://graph.facebook.com/v19.0/${pageId}/conversations?fields=id,snippet,updated_time,unread_count,senders{id,name,email,picture}&access_token=${encodeURIComponent(pageToken)}`;
    const res = await fetch(url);
    const data = await res.json();

    if (data.error) {
      throw new Error(data.error.message || 'เกิดข้อผิดพลาดในการเชื่อมต่อ Facebook API');
    }

    if (!data.data || !Array.isArray(data.data)) {
      return [];
    }

    // Process each conversation and fetch message details (top 15 conversations per page)
    const leadsPromises = data.data.slice(0, 15).map(async (conv, idx) => {
      try {
        // Find customer sender (exclude the page itself)
        const customerSender = conv.senders?.data?.find(s => s.id !== pageId) || conv.senders?.data?.[0];
        const customerName = (customerSender?.name && customerSender.name.trim()) 
          ? customerSender.name.trim() 
          : `ลูกค้า Facebook #${conv.id ? conv.id.slice(-4) : 'Inbox'}`;
        const customerEmail = customerSender?.email || '';
        const customerAvatar = customerSender?.picture?.data?.url || null;

        // Try fetching conversation messages with attachments and reply_to quotes (limit=100 for full chat history)
        let messageList = [];
        let olderMessagesUrl = null;
        try {
          let msgData = null;
          const fieldsWithReply = 'id,message,created_time,from,reply_to,attachments{id,mime_type,name,size,image_data,video_data,file_url}';
          const fieldsFallback = 'id,message,created_time,from,attachments{id,mime_type,name,size,image_data,video_data,file_url}';

          try {
            const msgRes = await fetch(`https://graph.facebook.com/v19.0/${conv.id}/messages?fields=${fieldsWithReply}&limit=100&access_token=${encodeURIComponent(pageToken)}`);
            msgData = await msgRes.json();
          } catch (fetchErr) {
            console.warn('Initial fetch with reply_to failed, retrying without reply_to:', fetchErr);
          }

          if (!msgData || msgData.error) {
            const fallbackRes = await fetch(`https://graph.facebook.com/v19.0/${conv.id}/messages?fields=${fieldsFallback}&limit=100&access_token=${encodeURIComponent(pageToken)}`);
            msgData = await fallbackRes.json();
          }

          if (msgData.data && Array.isArray(msgData.data)) {
            let allRawMessages = [...msgData.data];
            olderMessagesUrl = msgData.paging?.next || null;

            // If 100 messages returned and there is a next page, auto-fetch 2nd batch (up to 200 messages)
            if (allRawMessages.length >= 100 && olderMessagesUrl) {
              try {
                let p2Url = olderMessagesUrl;
                if (!p2Url.includes('access_token=')) {
                  p2Url += `&access_token=${encodeURIComponent(pageToken)}`;
                }
                const page2Res = await fetch(p2Url);
                const page2Data = await page2Res.json();
                if (page2Data.data && Array.isArray(page2Data.data)) {
                  allRawMessages = [...allRawMessages, ...page2Data.data];
                  olderMessagesUrl = page2Data.paging?.next || null;
                }
              } catch (p2Err) {
                console.warn('Auto-fetch 2nd batch of older messages failed:', p2Err);
              }
            }

            messageList = parseFacebookMessagesArray(allRawMessages, pageId, pageName, customerName, conv.id);
          }
        } catch (err) {
          console.warn('Could not fetch message details for conv', conv.id, err);
        }

        // Default message if fetch details failed
        if (messageList.length === 0 && conv.snippet) {
          messageList = [
            {
              id: `placeholder-${conv.id}`,
              sender: (conv.unread_count === 0 && !conv.snippet.startsWith('ลูกค้า')) ? 'admin' : 'lead',
              text: conv.snippet,
              attachments: [],
              time: 'ล่าสุด',
              timestamp: conv.updated_time ? new Date(conv.updated_time).getTime() : Date.now()
            }
          ];
        }

        const updateDate = conv.updated_time ? new Date(conv.updated_time) : new Date();
        const convTimestamp = !isNaN(updateDate.getTime()) ? updateDate.getTime() : Date.now();
        const pad = (n) => String(n).padStart(2, '0');
        const dateStr = `${updateDate.getFullYear()}-${pad(updateDate.getMonth() + 1)}-${pad(updateDate.getDate())}`;
        const timeStr = `${pad(updateDate.getHours())}:${pad(updateDate.getMinutes())}`;

        // Clean inquiry snippet if it had placeholder
        const latestMsg = messageList.length > 0 ? messageList[messageList.length - 1] : null;
        let cleanInquiry = (typeof conv.snippet === 'string' && conv.snippet.trim()) ? conv.snippet.trim() : 'สนใจสอบถามบริการ';
        if (latestMsg && latestMsg.attachments?.length > 0 && (!cleanInquiry || cleanInquiry.includes('ไฟล์แนบ') || cleanInquiry.includes('สติกเกอร์') || cleanInquiry === 'สนใจสอบถามบริการ')) {
          cleanInquiry = latestMsg.text;
        }

        const latestMsgTime = latestMsg?.timestamp || (latestMsg?.created_time ? new Date(latestMsg.created_time).getTime() : 0);
        const effectiveTimestamp = Math.max(convTimestamp, latestMsgTime || 0);

        return {
          id: `fb-live-${conv.id}`,
          name: customerName,
          platform: 'facebook',
          channel: pageId,
          channelName: pageName || 'เพจ Facebook จริง',
          sourceType: 'inbox',
          sourceTitle: 'Messenger Inbox (Live)',
          sourceLink: `https://www.facebook.com${conv.link || ''}`,
          contact: customerEmail ? `Email: ${customerEmail}` : 'Facebook Messenger',
          inquiry: cleanInquiry,
          dealValue: 0,
          status: (conv.unread_count && conv.unread_count > 0) ? 'ทักใหม่ (New)' : 'ติดต่อแล้ว',
          date: `${dateStr} ${timeStr}`,
          updatedTime: conv.updated_time || updateDate.toISOString(),
          timestamp: effectiveTimestamp,
          lastActivity: effectiveTimestamp,
          followUpDate: null,
          admin: 'ช่างเสือ ทาสี',
          notes: `ทักมาจากโฆษณา/Inbox หน้าเพจจริง (${conv.id})`,
          isLiveFacebookLead: true,
          unreadCount: conv.unread_count || 0,
          tag: 'ลูกค้าเพจจริง',
          convId: conv.id,
          customerPsid: customerSender?.id || null,
          avatar: customerAvatar || null,
          activePageToken: pageToken,
          messages: messageList,
          olderMessagesUrl: olderMessagesUrl || null,
          hasMoreOlderMessages: !!olderMessagesUrl
        };
      } catch (convErr) {
        console.warn('Failed parsing conversation', conv.id, convErr);
        return null;
      }
    });

    const results = (await Promise.all(leadsPromises)).filter(Boolean);
    return sortLeadsByLatest(results);
  } catch (error) {
    console.error('Error fetching live Facebook conversations:', error);
    throw error;
  }
}

// Normalize any attachment object from Graph API, Webhook, or local upload
export function normalizeAttachment(att) {
  if (!att) return null;

  // Graph API format (image_data, video_data, file_url)
  if (att.image_data || att.video_data || att.file_url) {
    const isImage = att.mime_type?.startsWith('image/') || (!att.mime_type && !!att.image_data);
    const isVideo = att.mime_type?.startsWith('video/') || (!att.mime_type && !!att.video_data);
    const isAudio = att.mime_type?.startsWith('audio/');
    return {
      id: String(att.id || `att-${Date.now()}-${Math.random()}`),
      type: isImage ? 'image' : isVideo ? 'video' : isAudio ? 'audio' : 'file',
      mimeType: att.mime_type || (isImage ? 'image/jpeg' : 'application/octet-stream'),
      name: att.name || (isImage ? 'รูปภาพ' : isVideo ? 'วิดีโอ' : 'ไฟล์แนบ'),
      size: att.size || null,
      url: att.image_data?.url || att.video_data?.url || att.file_url,
      previewUrl: att.image_data?.preview_url || att.image_data?.url || att.video_data?.url || att.file_url,
      isSticker: att.image_data?.render_as_sticker || false
    };
  }

  // Webhook format: { type: 'image', payload: { url: '...', sticker_id: ... } }
  if (att.payload || att.type) {
    const type = att.type || 'file';
    const isSticker = !!att.payload?.sticker_id || type === 'sticker';
    const directUrl = att.payload?.url || att.url;
    return {
      id: String(att.payload?.sticker_id || att.id || `att-${Date.now()}-${Math.random()}`),
      type: isSticker ? 'image' : type,
      mimeType: type === 'image' ? 'image/jpeg' : (type === 'video' ? 'video/mp4' : 'application/octet-stream'),
      name: att.name || (type === 'image' ? (isSticker ? 'สติกเกอร์' : 'รูปภาพ') : (type === 'video' ? 'วิดีโอ' : 'ไฟล์แนบ')),
      size: att.size || null,
      url: directUrl,
      previewUrl: directUrl,
      isSticker: isSticker
    };
  }

  // Fallback generic format
  return {
    id: String(att.id || `att-${Date.now()}-${Math.random()}`),
    type: att.type || 'file',
    mimeType: att.mimeType,
    name: att.name || 'ไฟล์แนบ',
    size: att.size,
    url: att.url,
    previewUrl: att.previewUrl || att.url,
    isSticker: att.isSticker || false
  };
}

export async function sendFacebookMessengerReply(pageToken, recipientPsid, messageText, replyToMid = null, pageId = null) {
  try {
    // 1. Try secure backend proxy first if pageId provided
    if (pageId) {
      try {
        const res = await fetch('/api/facebook', {
          method: 'POST',
          headers: getCrmAuthHeaders(),
          body: JSON.stringify({
            action: 'send_message',
            pageId,
            recipientPsid,
            messageText,
            replyToMid
          })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) return data.result;
        if (data.error) throw new Error(data.error);
      } catch (backendErr) {
        console.warn('Backend send message proxy failed:', backendErr);
        if (backendErr.message && !backendErr.message.includes('fetch')) throw backendErr;
      }
    }

    // 2. Direct Graph API fallback if pageToken present (local dev)
    if (pageToken) {
      const url = `https://graph.facebook.com/v19.0/me/messages?access_token=${encodeURIComponent(pageToken)}`;
      const postBody = {
        recipient: { id: recipientPsid },
        message: { text: messageText },
        messaging_type: 'RESPONSE'
      };

      if (replyToMid && typeof replyToMid === 'string' && !replyToMid.startsWith('msg-') && !replyToMid.startsWith('att-')) {
        postBody.reply_to = { mid: replyToMid };
      }

      let res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(postBody)
      });
      let data = await res.json();

      if (data.error && postBody.reply_to) {
        delete postBody.reply_to;
        res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(postBody)
        });
        data = await res.json();
      }

      if (data.error) throw new Error(data.error.message || 'ไม่สามารถส่งข้อความผ่าน Facebook API ได้');
      return data;
    }

    throw new Error('ไม่สามารถส่งข้อความได้: กรุณาตรวจสอบการตั้งค่าเพจหรือลองใหม่อีกครั้ง');
  } catch (err) {
    console.error('Error sending Facebook Messenger reply:', err);
    throw err;
  }
}

// Send File / Photo / Video / Document attachment directly to customer's Messenger inbox
export async function sendFacebookAttachment(pageToken, recipientPsid, file, pageId = null) {
  try {
    let fileType = 'file';
    if (file.type?.startsWith('image/')) fileType = 'image';
    else if (file.type?.startsWith('video/')) fileType = 'video';
    else if (file.type?.startsWith('audio/')) fileType = 'audio';

    // 1. Try secure backend proxy first if pageId provided
    if (pageId && file) {
      try {
        const base64 = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const res = reader.result;
            resolve(typeof res === 'string' ? res.split(',')[1] : null);
          };
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });

        if (base64) {
          const res = await fetch('/api/facebook', {
            method: 'POST',
            headers: getCrmAuthHeaders(),
            body: JSON.stringify({
              action: 'send_attachment',
              pageId,
              recipientPsid,
              fileBase64: base64,
              fileName: file.name,
              fileType,
              mimeType: file.type
            })
          });
          if (res.ok) {
            const data = await res.json();
            if (data.success) return data.result;
          }
        }
      } catch (proxyErr) {
        console.warn('Backend send attachment proxy failed, falling back:', proxyErr);
      }
    }

    // 2. Direct Graph API fallback if pageToken present
    if (pageToken) {
      const formData = new FormData();
      formData.append('recipient', JSON.stringify({ id: recipientPsid }));
      formData.append('message', JSON.stringify({
        attachment: {
          type: fileType,
          payload: { is_reusable: true }
        }
      }));
      formData.append('filedata', file);

      const url = `https://graph.facebook.com/v19.0/me/messages?access_token=${encodeURIComponent(pageToken)}`;
      const res = await fetch(url, {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error.message || 'ไม่สามารถส่งไฟล์แนบผ่าน Facebook API ได้');
      return data;
    }

    throw new Error('ไม่สามารถส่งไฟล์แนบได้');
  } catch (err) {
    console.error('Error sending Facebook attachment:', err);
    throw err;
  }
}

// 1. Reply publicly under a post comment (text only)
export async function replyToFacebookComment(pageToken, commentId, messageText, pageId = null) {
  try {
    // 1. Try secure backend proxy first if pageId provided
    if (pageId) {
      try {
        const res = await fetch('/api/facebook', {
          method: 'POST',
          headers: getCrmAuthHeaders(),
          body: JSON.stringify({
            action: 'reply_comment',
            pageId,
            commentId,
            messageText
          })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) return data.result;
        if (data.error) throw new Error(data.error);
      } catch (proxyErr) {
        console.warn('Backend reply comment proxy failed:', proxyErr);
        if (proxyErr.message && !proxyErr.message.includes('fetch')) throw proxyErr;
      }
    }

    if (pageToken) {
      const url = `https://graph.facebook.com/v19.0/${commentId}/comments?access_token=${encodeURIComponent(pageToken)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: messageText })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error.message || 'ไม่สามารถตอบใต้คอมเมนต์ผ่าน Facebook API ได้');
      return data;
    }

    throw new Error('ไม่สามารถตอบกลับคอมเมนต์ได้');
  } catch (err) {
    console.error('Error replying to Facebook comment:', err);
    throw err;
  }
}

// Reply publicly under a post comment with an image attachment
export async function replyToFacebookCommentWithAttachment(pageToken, commentId, file, messageText = '', pageId = null) {
  try {
    // 1. Try secure backend proxy first if pageId provided
    if (pageId && file) {
      try {
        const base64 = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const res = reader.result;
            resolve(typeof res === 'string' ? res.split(',')[1] : null);
          };
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });

        if (base64) {
          const res = await fetch('/api/facebook', {
            method: 'POST',
            headers: getCrmAuthHeaders(),
            body: JSON.stringify({
              action: 'reply_comment_attachment',
              pageId,
              commentId,
              messageText,
              fileBase64: base64,
              fileName: file.name,
              mimeType: file.type
            })
          });
          if (res.ok) {
            const data = await res.json();
            if (data.success) return data.result;
          }
        }
      } catch (proxyErr) {
        console.warn('Backend reply comment with attachment proxy failed, falling back:', proxyErr);
      }
    }

    if (pageToken) {
      const formData = new FormData();
      if (messageText) formData.append('message', messageText);
      formData.append('source', file);

      const url = `https://graph.facebook.com/v19.0/${commentId}/comments?access_token=${encodeURIComponent(pageToken)}`;
      const res = await fetch(url, { method: 'POST', body: formData });
      const data = await res.json();
      if (data.error) throw new Error(data.error.message || 'ไม่สามารถส่งรูปภาพตอบกลับคอมเมนต์ได้');
      return data;
    }

    throw new Error('ไม่สามารถตอบกลับคอมเมนต์พร้อมรูปภาพได้');
  } catch (err) {
    console.error('Error replying to Facebook comment with attachment:', err);
    throw err;
  }
}

// 2. Reply privately into customer's Messenger Inbox from a post comment
export async function sendFacebookPrivateReply(pageToken, commentId, messageText, pageId = null) {
  try {
    // 1. Try secure backend proxy first if pageId provided
    if (pageId) {
      try {
        const res = await fetch('/api/facebook', {
          method: 'POST',
          headers: getCrmAuthHeaders(),
          body: JSON.stringify({
            action: 'private_reply',
            pageId,
            commentId,
            messageText
          })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) return data.result;
        if (data.error) throw new Error(data.error);
      } catch (proxyErr) {
        console.warn('Backend private reply proxy failed:', proxyErr);
        if (proxyErr.message && !proxyErr.message.includes('fetch')) throw proxyErr;
      }
    }

    if (pageToken) {
      const url = `https://graph.facebook.com/v19.0/me/messages?access_token=${encodeURIComponent(pageToken)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipient: { comment_id: commentId },
          message: { text: messageText }
        })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error.message || 'ไม่สามารถส่งข้อความส่วนตัวเข้า Inbox จากคอมเมนต์ได้');
      return data;
    }

    throw new Error('ไม่สามารถส่งข้อความส่วนตัวไปยังคอมเมนต์ได้');
  } catch (err) {
    console.error('Error sending private reply to comment:', err);
    throw err;
  }
}

/**
 * Send / remove a reaction on a Facebook Messenger message
 */
export async function sendFacebookMessageReaction(pageId, recipientPsid, messageMid, reaction = '❤️', isRemoving = false, pageToken = null) {
  try {
    // 1. Try secure backend proxy first
    if (pageId) {
      try {
        const res = await fetch('/api/facebook', {
          method: 'POST',
          headers: getCrmAuthHeaders(),
          body: JSON.stringify({
            action: isRemoving ? 'unreact_message' : 'react_message',
            pageId,
            recipientPsid,
            messageMid,
            reaction
          })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) return data.result;
        if (data.error) throw new Error(data.error);
      } catch (backendErr) {
        console.warn('Backend react message proxy failed:', backendErr);
        if (backendErr.message && !backendErr.message.includes('fetch')) throw backendErr;
      }
    }

    // 2. Direct Graph API fallback if pageToken present
    if (pageToken) {
      const url = `https://graph.facebook.com/v19.0/me/messages?access_token=${encodeURIComponent(pageToken)}`;
      const postBody = {
        recipient: { id: recipientPsid },
        sender_action: isRemoving ? 'unreact' : 'react',
        payload: isRemoving ? { message_id: messageMid } : { message_id: messageMid, reaction }
      };

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(postBody)
      });
      const data = await res.json();
      return data;
    }
  } catch (err) {
    console.warn('Error sending Facebook message reaction:', err);
    throw err;
  }
}

/**
 * React or like a Facebook post comment
 */
export async function sendFacebookCommentReaction(pageId, commentId, reaction = 'LIKE', isRemoving = false, pageToken = null) {
  try {
    if (pageId) {
      try {
        const res = await fetch('/api/facebook', {
          method: 'POST',
          headers: getCrmAuthHeaders(),
          body: JSON.stringify({
            action: 'react_comment',
            pageId,
            commentId,
            reaction,
            isRemoving
          })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) return data.result;
        if (data.error) throw new Error(data.error);
      } catch (backendErr) {
        console.warn('Backend comment react proxy failed:', backendErr);
        if (backendErr.message && !backendErr.message.includes('fetch')) throw backendErr;
      }
    }

    if (pageToken) {
      const method = isRemoving ? 'DELETE' : 'POST';
      let url = `https://graph.facebook.com/v19.0/${commentId}/likes?access_token=${encodeURIComponent(pageToken)}`;
      const res = await fetch(url, { method });
      const data = await res.json();
      return data;
    }
  } catch (err) {
    console.warn('Error sending Facebook comment reaction:', err);
    throw err;
  }
}
