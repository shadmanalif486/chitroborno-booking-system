// api/sms/send.ts
// Vercel Serverless Function for Automas SMS

export default async function handler(req: any, res: any) {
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
    const targetPhone = body.phone || body.recipientPhone;
    const { message } = body;

    if (!targetPhone || !message) {
      return res.status(400).json({ success: false, error: 'Phone number and message are required' });
    }

    const clean = targetPhone.replace(/\D/g, '');
    let formattedPhone = clean;
    if (clean.length === 11 && clean.startsWith('01')) {
      formattedPhone = '88' + clean;
    } else if (clean.length === 10 && clean.startsWith('1')) {
      formattedPhone = '880' + clean;
    } else if (!clean.startsWith('880')) {
      formattedPhone = '880' + clean.replace(/^0+/, '');
    }

    const apiKey = '0e428e2ad63e8a49a9307771ba05273ba526ce39';
    const senderId = '8809617621430';
    const url = `https://api.automas.com.bd/smsapiv3?apikey=${encodeURIComponent(apiKey)}&sender=${encodeURIComponent(senderId)}&msisdn=${encodeURIComponent(formattedPhone)}&smstext=${encodeURIComponent(message)}&type=unicode`;

    const smsRes = await fetch(url, { method: 'GET' });
    const text = await smsRes.text();

    return res.status(200).json({
      success: true,
      message: 'SMS sent',
      response: text
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message || 'SMS send failed' });
  }
}
