function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildOtpEmail({ name = "there", otpCode, expiryMinutes = 10 }) {
  const safeName = escapeHtml(name);
  const safeCode = escapeHtml(otpCode);
  const year = new Date().getFullYear();
  const subject = "Your Signetix verification code";

  const serif = "'Fraunces', Georgia, 'Times New Roman', serif";
  const sans =
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

  const preheader =
    "Use this code to confirm your email and finish signing in to Signetix.";

  const html = `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="color-scheme" content="light only" />
  <meta name="supported-color-schemes" content="light only" />
  <title>${subject}</title>
  <!--[if mso]>
  <noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>
  <![endif]-->
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,300..600&display=swap');
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { -ms-interpolation-mode: bicubic; border: 0; outline: none; text-decoration: none; }
    body { margin: 0 !important; padding: 0 !important; width: 100% !important; }
    a { text-decoration: none; }
    @media only screen and (max-width: 600px) {
      .sx-container { width: 100% !important; }
      .sx-px { padding-left: 24px !important; padding-right: 24px !important; }
      .sx-code { font-size: 32px !important; letter-spacing: 8px !important; }
    }
  </style>
</head>
<body style="margin:0; padding:0; background-color:#eef5f9;">
  <div style="display:none; max-height:0; overflow:hidden; opacity:0; mso-hide:all;">
    ${preheader}&#8199;&#65279;&#847; &#847; &#847; &#847; &#847; &#847; &#847; &#847; &#847; &#847; &#847; &#847; &#847; &#847; &#847; &#847;
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#eef5f9;">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" class="sx-container" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px; max-width:600px;">
          <tr>
            <td class="sx-px" style="background-color:#1b4965; border-radius:14px 14px 0 0; padding:30px 40px;">
              <span style="font-family:${serif}; font-size:26px; font-weight:500; letter-spacing:-0.4px; color:#eef7fb;">Signetix</span>
            </td>
          </tr>
          <tr>
            <td class="sx-px" style="background-color:#ffffff; border-left:1px solid #d3e4ec; border-right:1px solid #d3e4ec; padding:40px;">
              <p style="margin:0 0 6px; font-family:${sans}; font-size:15px; color:#577484;">Hi ${safeName},</p>
              <h1 style="margin:0 0 14px; font-family:${serif}; font-size:28px; font-weight:400; line-height:1.2; color:#0c2430;">Confirm your email address</h1>
              <p style="margin:0 0 28px; font-family:${sans}; font-size:15px; line-height:1.6; color:#3d5563;">Enter the verification code below to finish signing in to Signetix.</p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center" style="background-color:#f6fafc; border:1px solid #d3e4ec; border-radius:12px; padding:26px 16px;">
                    <div class="sx-code" style="font-family:${serif}; font-size:40px; font-weight:500; letter-spacing:12px; line-height:1; color:#1b4965;">${safeCode}</div>
                  </td>
                </tr>
              </table>
              <p style="margin:26px 0 0; font-family:${sans}; font-size:14px; line-height:1.6; color:#577484;">This code expires in ${expiryMinutes} minutes.</p>
              <p style="margin:8px 0 0; font-family:${sans}; font-size:14px; line-height:1.6; color:#577484;">If you did not request this, you can safely ignore this email.</p>
            </td>
          </tr>
          <tr>
            <td class="sx-px" style="background-color:#ffffff; border:1px solid #d3e4ec; border-top:0; border-radius:0 0 14px 14px; padding:22px 40px 30px;">
              <div style="border-top:1px solid #e7eff4; padding-top:20px;">
                <p style="margin:0; font-family:${sans}; font-size:12px; line-height:1.6; color:#8aa3b1;">Signetix recognizes Pakistan Sign Language during a video call and speaks it aloud.</p>
                <p style="margin:10px 0 0; font-family:${sans}; font-size:12px; line-height:1.6; color:#8aa3b1;">&copy; ${year} Signetix. All rights reserved.</p>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `Hi ${name},

Confirm your email address.

Your Signetix verification code is: ${otpCode}

This code expires in ${expiryMinutes} minutes. If you did not request this, you can safely ignore this email.

(c) ${year} Signetix`;

  return { subject, html, text };
}

module.exports = { buildOtpEmail };
