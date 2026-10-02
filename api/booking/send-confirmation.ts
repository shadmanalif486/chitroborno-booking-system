// api/booking/send-confirmation.ts
// Vercel Serverless Function for Booking Confirmation Voice Call

function cleanBdMobileNumber(rawPhone: string | undefined | null): string {
  if (!rawPhone) return '';
  const bnToEnMap: Record<string, string> = {
    '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
    '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9'
  };
  const str = String(rawPhone).replace(/[০-৯]/g, (d) => bnToEnMap[d] || d);
  let clean = str.replace(/\D/g, '');

  if (clean.startsWith('0088')) clean = clean.slice(4);
  else if (clean.startsWith('088')) clean = clean.slice(3);
  else if (clean.startsWith('88')) clean = clean.slice(2);

  if (clean.length === 10 && clean.startsWith('1')) {
    clean = '0' + clean;
  }

  if (clean.length > 11 && clean.startsWith('01')) {
    clean = clean.slice(0, 11);
  }

  return clean;
}

export default async function handler(req: any, res: any) {
  // CORS Headers for Vercel
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const rawPhone = body.phoneNumber || body.phone;
    if (!rawPhone) {
      return res.status(400).json({ success: false, error: 'ফোন নম্বর প্রদান করা হয়নি।' });
    }

    const clean = cleanBdMobileNumber(rawPhone);
    if (!/^01\d{9}$/.test(clean)) {
      return res.status(400).json({ success: false, error: `সঠিক ১১ ডিজিটের মোবাইল নম্বর নয়: "${rawPhone}" (যেমন: 017xxxxxxxx)` });
    }

    console.log(`[Vercel send-confirmation API] Sending Automas confirmation call to ${clean}...`);

    // Step 1: Login to Automas portal
    const loginUrl = 'https://voice.automas.com.bd/admin/login';
    const loginParams = new URLSearchParams();
    loginParams.append('username', 'Shadman');
    loginParams.append('password', 'Shadman');
    loginParams.append('remember', '1');

    const loginRes = await fetch(loginUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      body: loginParams.toString(),
      redirect: 'manual'
    });

    const rawCookies = (loginRes.headers as any).getSetCookie 
      ? (loginRes.headers as any).getSetCookie() 
      : [loginRes.headers.get('set-cookie') || ''];
    const cookieHeader = rawCookies.map((c: string) => c ? c.split(';')[0] : '').filter(Boolean).join('; ');

    if (!cookieHeader) {
      throw new Error('Automas পোর্টালে লগইন ব্যর্থ হয়েছে (সেশন পাওয়া যায়নি)।');
    }

    // Step 2: Trigger Quick Play voice call
    const playUrl = 'https://voice.automas.com.bd/admin/voice_blast/play/create';
    const playParams = new URLSearchParams();
    playParams.append('action', 'Add');
    playParams.append('call_to', clean);
    playParams.append('caller_id', '09617458541');
    playParams.append('trunk', '52');
    playParams.append('sound', '145'); // Booking Confirmation voice
    playParams.append('sms_reply', '0');
    playParams.append('sms_text', '');

    const playRes = await fetch(playUrl, {
      method: 'POST',
      headers: {
        'Cookie': cookieHeader,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Referer': 'https://voice.automas.com.bd/admin/voice_blast/play',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      body: playParams.toString()
    });

    console.log(`[Vercel send-confirmation API] Call status: ${playRes.status}`);

    return res.status(200).json({
      success: true,
      phoneNumber: clean,
      callSent: true,
      message: `ক্লায়েন্টের নম্বরে (${clean}) বুকিং কনফার্মেশন ভয়েস কল সফলভাবে পাঠানো হয়েছে!`
    });
  } catch (err: any) {
    console.error('[Vercel send-confirmation API Error]:', err);
    return res.status(500).json({
      success: false,
      error: err.message || 'ভয়েস কল পাঠাতে ত্রুটি হয়েছে'
    });
  }
}
