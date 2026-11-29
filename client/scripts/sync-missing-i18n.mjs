import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const langDir = path.join(__dirname, '../src/lang');

function deepMergeMissing(target, source) {
  for (const [key, value] of Object.entries(source)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      if (!target[key] || typeof target[key] !== 'object') target[key] = {};
      deepMergeMissing(target[key], value);
    } else if (target[key] === undefined) {
      target[key] = value;
    }
  }
}

function deepAssign(target, patch) {
  for (const [key, value] of Object.entries(patch)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      if (!target[key] || typeof target[key] !== 'object') target[key] = {};
      deepAssign(target[key], value);
    } else {
      target[key] = value;
    }
  }
}

const en = JSON.parse(fs.readFileSync(path.join(langDir, 'en.json'), 'utf8'));

const overrides = {
  th: {
    hero: {
      taglineLead: 'ที่ที่คุณได้',
      taglineEmphasis: 'พักผ่อน',
      taglineTail: 'อย่างแท้จริง',
      imageAlt: 'ห้องส่วนตัว One J Spa',
    },
    masters: {
      comingSoonBody:
        'หน้านักบำบัดกำลังจัดทำ ทัก WhatsApp เพื่อสอบถามนัดหรือจัดเวลา',
      comingSoonHint: 'แจ้งความต้องการและช่วงเวลาที่สะดวกได้เลย',
    },
    recruit: {
      subtitle: 'เราเพิ่งเปิด — กำลังฝึกรุ่นนักเรียนใหม่',
      body: 'หากสนใจ ติดต่อเรา 9350 2200 เพื่อสมัคร',
      needsLabel: 'สิ่งที่ต้องการ',
      offersLabel: 'สิ่งที่เรามอบให้',
      needs: {
        n1: 'ไม่จำกัดวุฒิการศึกษา',
        n2: 'ผู้มีถิ่นที่อยู่ถาวรในฮ่องกง',
        n3: 'ผู้สนใจกีฬาและสุขภาพจะได้รับการพิจารณาเป็นพิเศษ',
      },
      offers: {
        o1: 'สมาชิกฟิตเนส',
        o2: 'การดูแลผิว',
        o3: 'หลักสูตรฝึกนวดและต่อยอด',
        o4: 'เวลายืดหยุ่น · เคารพความเป็นส่วนตัว',
      },
      points: {
        p1: 'ไม่จำกัดวุฒิการศึกษา',
        p2: 'ผู้มีถิ่นที่อยู่ถาวรในฮ่องกง',
        p3: 'ผู้สนใจกีฬาและสุขภาพจะได้รับการพิจารณาเป็นพิเศษ',
      },
      waMessage: 'สวัสดีครับ สนใจสมัครเป็นหมอนวดที่ One J Spa',
    },
    booking: {
      comingSoonBody: 'ระบบจองกำลังจะเปิด หากมีคำถาม ทัก WhatsApp ได้เลย',
      comingSoonHint: 'เราจะตอบกลับโดยเร็วที่สุด',
    },
    whatsapp: {
      inquiryMessage: 'สวัสดีครับ อยากสอบถามการจอง',
      bookingMessage: 'สวัสดีครับ อยากจองคิว',
      cta: 'ทัก WhatsApp',
    },
    footer: {
      brandStatement: 'พื้นที่ส่วนตัวที่ให้คุณผ่อนคลายอย่างแท้จริง',
      quickLinks: 'ลิงก์ด่วน',
      linkPricing: 'บริการและราคา',
      linkAddress: 'ที่อยู่',
      linkBooking: 'จอง',
      contactHeading: 'ติดต่อเรา',
      hoursLabel: 'เวลาเปิด',
      phoneCall: 'โทร',
      copyNumber: 'คัดลอกเบอร์',
      copied: 'คัดลอกแล้ว',
    },
    music: {
      natureLabel: 'Deep Meditation',
      meditationLabel: 'Deep Meditation',
      awaitInteraction: 'แตะหน้าจอเพื่อเปิดเสียง',
    },
    language: { close: 'ปิด', welcomeEyebrow: 'ยินดีต้อนรับ' },
  },
  ja: {
    hero: {
      taglineLead: 'あなたが心から',
      taglineEmphasis: 'リラックス',
      taglineTail: 'できる場所',
      imageAlt: 'One J Spa の個室',
    },
    masters: {
      comingSoonBody:
        'セラピスト紹介ページを準備中です。予約やご質問は WhatsApp でどうぞ。',
      comingSoonHint: 'ご希望の内容や時間帯をメッセージでお知らせください。',
    },
    recruit: {
      subtitle: '開業したばかり — 新しい研修生を育成しています。',
      body: 'ご興味があれば 9350 2200 までご連絡ください。',
      needsLabel: '募集要項',
      offersLabel: '待遇・サポート',
      needs: {
        n1: '学歴不問',
        n2: '香港永久住民',
        n3: 'スポーツ・健康への関心がある方優遇',
      },
      offers: {
        o1: 'ジム会員権',
        o2: 'スキンケア',
        o3: 'マッサージ研修・進修コース',
        o4: '柔軟なシフト · プライバシー尊重',
      },
      points: {
        p1: '学歴不問',
        p2: '香港永久住民',
        p3: 'スポーツ・健康への関心がある方優遇',
      },
      waMessage:
        '你好，我想應徵 One J Spa 師傅職位 / I want to apply as a master at One J Spa',
    },
    booking: {
      comingSoonBody: '予約機能はまもなく公開予定です。お問い合わせは WhatsApp へ。',
      comingSoonHint: 'できるだけ早くご返信します。',
    },
    whatsapp: {
      inquiryMessage: 'こんにちは、予約について問い合わせたいです',
      bookingMessage: 'こんにちは、予約したいです',
      cta: 'WhatsApp で問い合わせ',
    },
    footer: {
      brandStatement: 'あなたが本当に休める、プライベートな空間',
      quickLinks: 'クイックリンク',
      linkPricing: 'メニュー・料金',
      linkAddress: 'アクセス',
      linkBooking: '予約',
      contactHeading: 'お問い合わせ',
      hoursLabel: '営業時間',
      phoneCall: '電話する',
      copyNumber: '番号をコピー',
      copied: 'コピーしました',
    },
    music: {
      natureLabel: 'Deep Meditation',
      meditationLabel: 'Deep Meditation',
      awaitInteraction: '画面をタップして再生',
    },
    language: { close: '閉じる', welcomeEyebrow: 'ようこそ' },
  },
  ko: {
    hero: {
      taglineLead: '당신이 진심으로',
      taglineEmphasis: '쉬어가는',
      taglineTail: '곳',
      imageAlt: 'One J Spa 프라이빗 공간',
    },
    masters: {
      comingSoonBody:
        '테라피스트 소개 페이지를 준비 중입니다. WhatsApp으로 예약·문의해 주세요.',
      comingSoonHint: '원하시는 서비스와 시간대를 메시지로 알려 주세요.',
    },
    recruit: {
      subtitle: '막 오픈했습니다 — 새 수강생을 양성하고 있습니다.',
      body: '관심 있으시면 9350 2200으로 연락해 주세요.',
      needsLabel: '지원 자격',
      offersLabel: '제공 사항',
      needs: {
        n1: '학력 무관',
        n2: '홍콩 영주권자',
        n3: '운동·건강에 관심 있는 분 우대',
      },
      offers: {
        o1: '헬스장 회원권',
        o2: '스킨케어',
        o3: '마사지 교육·심화 과정',
        o4: '유연한 근무 · 프라이버시 존중',
      },
      points: {
        p1: '학력 무관',
        p2: '홍콩 영주권자',
        p3: '운동·건강에 관심 있는 분 우대',
      },
      waMessage:
        '你好，我想應徵 One J Spa 師傅職位 / I want to apply as a master at One J Spa',
    },
    booking: {
      comingSoonBody: '예약 기능이 곧 제공됩니다. 문의는 WhatsApp으로 부탁드립니다.',
      comingSoonHint: '빠른 시일 내에 답변드리겠습니다.',
    },
    whatsapp: {
      inquiryMessage: '안녕하세요, 예약 문의드립니다',
      bookingMessage: '안녕하세요, 예약하고 싶습니다',
      cta: 'WhatsApp 문의',
    },
    footer: {
      brandStatement: '당신이 진심으로 쉬어가는 프라이빗한 공간',
      quickLinks: '바로가기',
      linkPricing: '서비스·요금',
      linkAddress: '매장 주소',
      linkBooking: '예약',
      contactHeading: '연락처',
      hoursLabel: '영업시간',
      phoneCall: '전화하기',
      copyNumber: '번호 복사',
      copied: '복사됨',
    },
    music: {
      natureLabel: 'Deep Meditation',
      meditationLabel: 'Deep Meditation',
      awaitInteraction: '화면을 탭하면 재생됩니다',
    },
    language: { close: '닫기', welcomeEyebrow: '환영합니다' },
  },
  ms: {
    hero: {
      taglineLead: 'Ruang di mana anda',
      taglineEmphasis: 'benar-benar berehat',
      taglineTail: '',
      imageAlt: 'Suite peribadi One J Spa',
    },
    masters: {
      comingSoonBody:
        'Halaman terapis sedang dikemas kini. WhatsApp kami untuk tempahan atau pertanyaan.',
      comingSoonHint: 'Beritahu kami perkhidmatan dan masa yang anda mahukan.',
    },
    recruit: {
      subtitle: 'Kami baru dibuka — sedang melatih kumpulan pelajar baharu.',
      body: 'Berminat? Hubungi 9350 2200 untuk memohon.',
      needsLabel: 'Keperluan',
      offersLabel: 'Kami tawarkan',
      needs: {
        n1: 'Tiada syarat pendidikan minimum',
        n2: 'Pemastautin tetap Hong Kong',
        n3: 'Minat sukan & kesihatan diutamakan',
      },
      offers: {
        o1: 'Keahlian gim',
        o2: 'Penjagaan kulit',
        o3: 'Latihan urutan & kursus lanjutan',
        o4: 'Waktu fleksibel · hormat privasi',
      },
      points: {
        p1: 'Tiada syarat pendidikan minimum',
        p2: 'Pemastautin tetap Hong Kong',
        p3: 'Minat sukan & kesihatan diutamakan',
      },
      waMessage:
        '你好，我想應徵 One J Spa 師傅職位 / I want to apply as a master at One J Spa',
    },
    booking: {
      comingSoonBody: 'Tempahan dalam talian akan datang. Untuk pertanyaan, WhatsApp kami.',
      comingSoonHint: 'Kami akan membalas secepat mungkin.',
    },
    whatsapp: {
      inquiryMessage: 'Hello, saya ingin bertanya tentang tempahan',
      bookingMessage: 'Hello, saya ingin membuat tempahan',
      cta: 'WhatsApp kami',
    },
    footer: {
      brandStatement: 'Ruang peribadi untuk anda benar-benar berehat',
      quickLinks: 'Pautan pantas',
      linkPricing: 'Perkhidmatan & harga',
      linkAddress: 'Alamat',
      linkBooking: 'Tempah',
      contactHeading: 'Hubungi',
      hoursLabel: 'Waktu operasi',
      phoneCall: 'Panggil',
      copyNumber: 'Salin nombor',
      copied: 'Disalin',
    },
    music: {
      natureLabel: 'Deep Meditation',
      meditationLabel: 'Deep Meditation',
      awaitInteraction: 'Ketik halaman untuk bunyi',
    },
    language: { close: 'Tutup', welcomeEyebrow: 'Selamat datang' },
  },
  id: {
    hero: {
      taglineLead: 'Tempat di mana Anda',
      taglineEmphasis: 'benar-benar rileks',
      taglineTail: '',
      imageAlt: 'Suite privat One J Spa',
    },
    masters: {
      comingSoonBody:
        'Halaman terapis sedang disiapkan. WhatsApp kami untuk booking atau pertanyaan.',
      comingSoonHint: 'Beritahu layanan dan waktu yang Anda inginkan.',
    },
    recruit: {
      subtitle: 'Kami baru buka — melatih kohort siswa baru.',
      body: 'Tertarik? Hubungi 9350 2200 untuk melamar.',
      needsLabel: 'Persyaratan',
      offersLabel: 'Yang kami tawarkan',
      needs: {
        n1: 'Tanpa syarat pendidikan minimum',
        n2: 'Warga tetap Hong Kong',
        n3: 'Minat olahraga & kesehatan diutamakan',
      },
      offers: {
        o1: 'Keanggotaan gym',
        o2: 'Perawatan kulit',
        o3: 'Pelatihan pijat & kursus lanjutan',
        o4: 'Jam fleksibel · hormat privasi',
      },
      points: {
        p1: 'Tanpa syarat pendidikan minimum',
        p2: 'Warga tetap Hong Kong',
        p3: 'Minat olahraga & kesehatan diutamakan',
      },
      waMessage:
        '你好，我想應徵 One J Spa 師傅職位 / I want to apply as a master at One J Spa',
    },
    booking: {
      comingSoonBody: 'Fitur booking segera hadir. Untuk pertanyaan, WhatsApp kami.',
      comingSoonHint: 'Kami akan membalas secepat mungkin.',
    },
    whatsapp: {
      inquiryMessage: 'Halo, saya ingin menanyakan booking',
      bookingMessage: 'Halo, saya ingin membuat booking',
      cta: 'WhatsApp kami',
    },
    footer: {
      brandStatement: 'Ruang privat untuk Anda benar-benar rileks',
      quickLinks: 'Tautan cepat',
      linkPricing: 'Layanan & harga',
      linkAddress: 'Alamat',
      linkBooking: 'Booking',
      contactHeading: 'Kontak',
      hoursLabel: 'Jam operasional',
      phoneCall: 'Telepon',
      copyNumber: 'Salin nomor',
      copied: 'Disalin',
    },
    music: {
      natureLabel: 'Deep Meditation',
      meditationLabel: 'Deep Meditation',
      awaitInteraction: 'Ketuk halaman untuk audio',
    },
    language: { close: 'Tutup', welcomeEyebrow: 'Selamat datang' },
  },
  vi: {
    hero: {
      taglineLead: 'Nơi bạn được',
      taglineEmphasis: 'thư giãn',
      taglineTail: 'thật sự',
      imageAlt: 'Không gian riêng One J Spa',
    },
    masters: {
      comingSoonBody:
        'Trang kỹ thuật viên đang cập nhật. Nhắn WhatsApp để đặt lịch hoặc hỏi thêm.',
      comingSoonHint: 'Cho chúng tôi biết dịch vụ và khung giờ bạn muốn.',
    },
    recruit: {
      subtitle: 'Chúng tôi mới khai trương — đang đào tạo một khóa học viên mới.',
      body: 'Quan tâm? Gọi 9350 2200 để ứng tuyển.',
      needsLabel: 'Yêu cầu',
      offersLabel: 'Chúng tôi cung cấp',
      needs: {
        n1: 'Không yêu cầu bằng cấp tối thiểu',
        n2: 'Cư trú thường trú Hong Kong',
        n3: 'Ưu tiên người quan tâm thể thao & sức khỏe',
      },
      offers: {
        o1: 'Thẻ phòng gym',
        o2: 'Chăm sóc da',
        o3: 'Đào tạo massage & khóa nâng cao',
        o4: 'Giờ linh hoạt · tôn trọng riêng tư',
      },
      points: {
        p1: 'Không yêu cầu bằng cấp tối thiểu',
        p2: 'Cư trú thường trú Hong Kong',
        p3: 'Ưu tiên người quan tâm thể thao & sức khỏe',
      },
      waMessage:
        '你好，我想應徵 One J Spa 師傅職位 / I want to apply as a master at One J Spa',
    },
    booking: {
      comingSoonBody: 'Đặt lịch trực tuyến sắp ra mắt. Hỏi thêm qua WhatsApp nhé.',
      comingSoonHint: 'Chúng tôi sẽ phản hồi sớm nhất có thể.',
    },
    whatsapp: {
      inquiryMessage: 'Xin chào, tôi muốn hỏi về đặt lịch',
      bookingMessage: 'Xin chào, tôi muốn đặt lịch',
      cta: 'WhatsApp',
    },
    footer: {
      brandStatement: 'Không gian riêng để bạn thực sự thư giãn',
      quickLinks: 'Liên kết nhanh',
      linkPricing: 'Dịch vụ & giá',
      linkAddress: 'Địa chỉ',
      linkBooking: 'Đặt lịch',
      contactHeading: 'Liên hệ',
      hoursLabel: 'Giờ mở cửa',
      phoneCall: 'Gọi điện',
      copyNumber: 'Sao chép số',
      copied: 'Đã sao chép',
    },
    music: {
      natureLabel: 'Deep Meditation',
      meditationLabel: 'Deep Meditation',
      awaitInteraction: 'Chạm trang để bật âm thanh',
    },
    language: { close: 'Đóng', welcomeEyebrow: 'Chào mừng' },
  },
};

const locales = ['th', 'ja', 'ko', 'ms', 'id', 'vi'];

for (const loc of locales) {
  const filePath = path.join(langDir, `${loc}.json`);
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  deepMergeMissing(data, en);
  if (overrides[loc]) deepAssign(data, overrides[loc]);
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  console.log('synced', loc);
}

// zh-CN missing keys
const zhPath = path.join(langDir, 'zh-CN.json');
const zhCN = JSON.parse(fs.readFileSync(zhPath, 'utf8'));
deepMergeMissing(zhCN, en);
deepAssign(zhCN, {
  footer: {
    hoursLabel: '营业时间',
    phoneCall: '拨打电话',
    copyNumber: '复制号码',
    copied: '已复制',
  },
  language: { close: '关闭', welcomeEyebrow: '欢迎' },
});
fs.writeFileSync(zhPath, `${JSON.stringify(zhCN, null, 2)}\n`, 'utf8');
console.log('synced zh-CN');

// recruit.waMessage on reference locales
for (const f of ['zh-HK.json', 'zh-CN.json', 'en.json']) {
  const p = path.join(langDir, f);
  const data = JSON.parse(fs.readFileSync(p, 'utf8'));
  if (!data.recruit) data.recruit = {};
  data.recruit.waMessage =
    '你好，我想應徵 One J Spa 師傅職位 / I want to apply as a master at One J Spa';
  fs.writeFileSync(p, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}