/**
 * One-off alignment: patch specific keys to match zh-HK meaning.
 * Does not rewrite entire locale files.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const langDir = path.join(__dirname, '../src/lang');
const changelog = [];

function deepAssign(target, patch) {
  for (const [key, value] of Object.entries(patch)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      if (!target[key] || typeof target[key] !== 'object') target[key] = {};
      deepAssign(target[key], value);
    } else if (target[key] !== value) {
      changelog.push({
        before: target[key],
        after: value,
        path: key,
      });
      target[key] = value;
    }
  }
}

function apply(loc, patch, ctx = '') {
  const filePath = path.join(langDir, `${loc}.json`);
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const beforeLen = changelog.length;
  deepAssignWithPath(data, patch, ctx);
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  return changelog.length - beforeLen;
}

function deepAssignWithPath(target, patch, prefix) {
  for (const [key, value] of Object.entries(patch)) {
    const p = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      if (!target[key] || typeof target[key] !== 'object') target[key] = {};
      deepAssignWithPath(target[key], value, p);
    } else if (target[key] !== value) {
      changelog.push({ lang: prefix.split('.')[0] || 'root', key: p, before: target[key], after: value });
      target[key] = value;
    }
  }
}

const patches = {
  en: {
    hero: {
      brandTc: 'Discreet & confidential',
      tagline: 'Your place to unwind',
      taglineLead: 'Your ',
      taglineEmphasis: 'relaxation',
      taglineTail: ' place',
    },
    footer: {
      brandStatement: 'Your place to unwind',
      tagline: 'Discreet & confidential',
    },
  },
  'zh-CN': {
    admin: {
      confirm: '确认',
      confirmed: '已确认',
      pending: '待确认',
      status: '状态',
    },
    booking: { steps: { confirm: '确认完成' } },
    pricing: {
      items: {
        delight: { nameZh: '悦享 · 经典按摩' },
        indulgence: { nameZh: '尊享 · 经典按摩' },
        pinnacle: { nameZh: '臻享 · 经典按摩' },
      },
    },
    services: {
      items: {
        s60: {
          desc: '全身舒缓按摩，针对男性体格与日常紧张部位，温柔而精准——让你的身体被理解。',
        },
      },
    },
  },
  ja: {
    nav: { faq: 'よくある質問' },
    hero: {
      brandTc: '低調に、厳守のプライバシー',
      tagline: 'あなたのリラックスの場所',
      taglineLead: 'あなたの',
      taglineEmphasis: 'リラックス',
      taglineTail: 'の場所',
    },
    footer: {
      brandStatement: 'あなたのリラックスの場所',
      tagline: '低調に、厳守のプライバシー',
    },
    faq: { eyebrow: 'よくある質問' },
    pricing: {
      items: {
        delight: {
          waMessage: 'こんにちは、【Delight · クラシックマッサージ】を予約したいです',
        },
        indulgence: {
          waMessage: 'こんにちは、【Indulgence · クラシックマッサージ】を予約したいです',
        },
        pinnacle: {
          waMessage: 'こんにちは、【Pinnacle · クラシックマッサージ】を予約したいです',
        },
      },
    },
    trust: { items: { location: { title: '銅鑼灣エリア' } } },
  },
  ko: {
    nav: { faq: '자주 묻는 질문' },
    hero: {
      brandTc: '은밀하고 철저한 비공개',
      tagline: '당신만의 휴식 공간',
      taglineLead: '당신만의',
      taglineEmphasis: '휴식',
      taglineTail: ' 공간',
    },
    footer: {
      brandStatement: '당신만의 휴식 공간',
      tagline: '은밀하고 철저한 비공개',
      addressRegion: '홍콩 · 코즈웨이베이',
      addressFloor: '8층',
    },
    faq: { eyebrow: '자주 묻는 질문' },
    pricing: {
      items: {
        delight: { waMessage: '안녕하세요, 【Delight · 클래식 마사지】 예약하고 싶습니다' },
        indulgence: { waMessage: '안녕하세요, 【Indulgence · 클래식 마사지】 예약하고 싶습니다' },
        pinnacle: { waMessage: '안녕하세요, 【Pinnacle · 클래식 마사지】 예약하고 싶습니다' },
      },
    },
    trust: { items: { location: { title: '코즈웨이베이' } } },
  },
  th: {
    nav: { faq: 'คำถามที่พบบ่อย' },
    hero: {
      brandTc: 'รอบคอบ รักษาความลับ',
      tagline: 'สถานที่พักผ่อนของคุณ',
      taglineLead: 'สถานที่พักผ่อน',
      taglineEmphasis: 'ของคุณ',
      taglineTail: '',
    },
    footer: {
      brandStatement: 'สถานที่พักผ่อนของคุณ',
      tagline: 'รอบคอบ รักษาความลับ',
      addressRegion: 'ฮ่องกง · คอซเวย์เบย์',
      addressFloor: 'ชั้น 8',
    },
    faq: { eyebrow: 'คำถามที่พบบ่อย' },
    trust: { items: { location: { title: 'คอซเวย์เบย์' } } },
  },
  vi: {
    nav: { faq: 'Câu hỏi thường gặp' },
    hero: {
      brandTc: 'Kín đáo & bảo mật',
      tagline: 'Nơi thư giãn của riêng bạn',
      taglineLead: 'Nơi ',
      taglineEmphasis: 'thư giãn',
      taglineTail: ' của bạn',
    },
    footer: {
      brandStatement: 'Nơi thư giãn của riêng bạn',
      tagline: 'Kín đáo & bảo mật',
      addressRegion: 'Hồng Kông · Causeway Bay',
      addressFloor: 'Tầng 8',
    },
    faq: { eyebrow: 'Câu hỏi thường gặp' },
    booking: { email: 'Email' },
    pricing: {
      items: {
        delight: { waMessage: 'Xin chào, tôi muốn đặt 【Delight · Massage cổ điển】' },
        indulgence: { waMessage: 'Xin chào, tôi muốn đặt 【Indulgence · Massage cổ điển】' },
        pinnacle: { waMessage: 'Xin chào, tôi muốn đặt 【Pinnacle · Massage cổ điển】' },
      },
    },
    trust: { items: { location: { title: 'Causeway Bay' } } },
  },
  id: {
    nav: { faq: 'Pertanyaan umum' },
    hero: {
      brandTc: 'Diskret & rahasia',
      tagline: 'Tempat Anda beristirahat',
      taglineLead: 'Tempat ',
      taglineEmphasis: 'istirahat',
      taglineTail: ' Anda',
    },
    footer: {
      brandStatement: 'Tempat Anda beristirahat',
      tagline: 'Diskret & rahasia',
      addressRegion: 'Hong Kong · Causeway Bay',
      addressFloor: 'Lantai 8',
      addressLine1: 'Causeway Bay, Hong Kong',
      admin: 'Admin',
    },
    faq: { eyebrow: 'Pertanyaan umum' },
    booking: { email: 'Email', eyebrow: 'Booking' },
    admin: { title: 'Admin', status: 'Status', ref: 'Ref' },
    pricing: {
      items: {
        delight: { waMessage: 'Halo, saya ingin memesan 【Delight · Pijat klasik】' },
        indulgence: { waMessage: 'Halo, saya ingin memesan 【Indulgence · Pijat klasik】' },
        pinnacle: { waMessage: 'Halo, saya ingin memesan 【Pinnacle · Pijat klasik】' },
      },
    },
    trust: { items: { location: { title: 'Causeway Bay' } } },
  },
  ms: {
    nav: { faq: 'Soalan lazim' },
    hero: {
      brandTc: 'Diskret & sulit',
      tagline: 'Tempat anda berehat',
      taglineLead: 'Tempat ',
      taglineEmphasis: 'rehat',
      taglineTail: ' anda',
    },
    footer: {
      brandStatement: 'Tempat anda berehat',
      tagline: 'Diskret & sulit',
      addressRegion: 'Hong Kong · Causeway Bay',
      addressFloor: 'Tingkat 8',
      addressLine1: 'Causeway Bay, Hong Kong',
      admin: 'Admin',
    },
    faq: { eyebrow: 'Soalan lazim' },
    admin: { title: 'Admin', status: 'Status' },
    services: { min: 'min' },
    pricing: {
      items: {
        delight: { waMessage: 'Hello, saya ingin menempah 【Delight · Urutan klasik】' },
        indulgence: { waMessage: 'Hello, saya ingin menempah 【Indulgence · Urutan klasik】' },
        pinnacle: { waMessage: 'Hello, saya ingin menempah 【Pinnacle · Urutan klasik】' },
      },
    },
    trust: { items: { location: { title: 'Causeway Bay' } } },
  },
};

for (const loc of Object.keys(patches)) {
  const filePath = path.join(langDir, `${loc}.json`);
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const start = changelog.length;
  deepAssignWithPath(data, patches[loc], loc);
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  console.log(loc, 'patched', changelog.length - start, 'keys');
}

fs.writeFileSync(
  path.join(__dirname, 'translation-fixes-changelog.json'),
  JSON.stringify(changelog, null, 2),
);

console.log('total changes', changelog.length);