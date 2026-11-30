/**
 * Sporty email templates using system colors: navy, orange, white.
 * Inline CSS for maximum email client compatibility.
 */

const COLORS = {
  navy: "#0b3450",
  orange: "#ff8a00",
  white: "#ffffff",
  blue: "#2d9cdb",
  gray: "#6b7280",
  lightGray: "#f5f7fa",
  darkGray: "#222222",
};

// Optional hero image (sports field) – replace with your own hosted image if needed
const HERO_IMAGE_URL =
  "https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=600&h=200&fit=crop";

/**
 * Wraps email content in a sporty branded layout.
 * @param {Object} options
 * @param {string} options.title - Main heading (e.g. "Booking Confirmed")
 * @param {string} options.bodyHtml - Main content HTML (safe, already escaped where needed)
 * @param {'confirmation'|'cancellation'} [options.type] - Affects accent color and tone
 * @param {boolean} [options.showHeroImage] - Show sporty hero image (default true)
 */
export function sportyEmailWrapper({ title, bodyHtml, type = "confirmation", showHeroImage = true }) {
  const isCancellation = type === "cancellation";
  const accentBg = isCancellation ? "#dc2626" : COLORS.orange; // red tint for cancel

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0; padding:0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: ${COLORS.lightGray};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: ${COLORS.lightGray};">
    <tr>
      <td align="center" style="padding: 24px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; background-color: ${COLORS.white}; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.08);">
          <!-- Header: Navy with orange stripe -->
          <tr>
            <td style="background: linear-gradient(135deg, ${COLORS.navy} 0%, #0d4270 100%); padding: 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding: 20px 24px;">
                    <span style="font-size: 24px; font-weight: 700; color: ${COLORS.white}; letter-spacing: 0.5px;">⚽ SportsBook</span>
                  </td>
                </tr>
                <tr>
                  <td style="height: 4px; background-color: ${accentBg};"></td>
                </tr>
              </table>
            </td>
          </tr>
          ${showHeroImage ? `
          <!-- Hero image -->
          <tr>
            <td style="line-height:0;">
              <img src="${HERO_IMAGE_URL}" alt="Sports" width="600" style="display:block; width:100%; max-width:600px; height:auto; object-fit: cover;" />
            </td>
          </tr>
          ` : ""}
          <!-- Main content -->
          <tr>
            <td style="padding: 32px 24px;">
              <h1 style="margin: 0 0 24px 0; font-size: 22px; font-weight: 700; color: ${COLORS.navy};">
                ${escapeHtml(title)}
              </h1>
              <div style="font-size: 15px; line-height: 1.6; color: ${COLORS.darkGray};">
                ${bodyHtml}
              </div>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background-color: ${COLORS.navy}; padding: 20px 24px; text-align: center;">
              <p style="margin: 0; font-size: 13px; color: ${COLORS.white}; opacity: 0.9;">
                Book your next game at <strong style="color: ${COLORS.orange};">SportsBook</strong>
              </p>
              <p style="margin: 8px 0 0 0; font-size: 12px; color: ${COLORS.white}; opacity: 0.7;">
                © ${new Date().getFullYear()} SportsBook. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

export function escapeHtml(text) {
  if (typeof text !== "string") return "";
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Build confirmation email body (booking details). Pass already-safe values.
 * slotsFormatted may contain <br/> for line breaks (do not pass raw user input).
 */
export function confirmationBodyHtml({ playerName, groundName, bookingDate, slotsFormatted, totalPaid, navigationUrl }) {
  const navButton = navigationUrl
    ? `
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin: 24px 0;">
      <tr>
        <td align="center">
          <a href="${navigationUrl}" target="_blank" rel="noopener noreferrer"
            style="display: inline-block; padding: 12px 20px; background-color: ${COLORS.orange}; color: ${COLORS.white}; text-decoration: none; border-radius: 999px; font-size: 14px; font-weight: 600;">
            Navigate to Ground
          </a>
        </td>
      </tr>
    </table>
  `
    : "";

  return `
    <p style="margin: 0 0 16px 0;">Hi <strong>${escapeHtml(playerName)}</strong>,</p>
    <p style="margin: 0 0 20px 0;">Your booking for <strong style="color: ${COLORS.navy};">${escapeHtml(groundName)}</strong> has been confirmed.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: ${COLORS.lightGray}; border-radius: 8px; margin: 0 0 20px 0;">
      <tr>
        <td style="padding: 16px 20px;">
          <p style="margin: 0 0 8px 0; font-size: 13px; color: ${COLORS.gray}; text-transform: uppercase; letter-spacing: 0.5px;">Date</p>
          <p style="margin: 0; font-size: 16px; font-weight: 600; color: ${COLORS.navy};">${escapeHtml(bookingDate)}</p>
        </td>
      </tr>
      <tr>
        <td style="padding: 0 20px 16px 20px;">
          <p style="margin: 0 0 8px 0; font-size: 13px; color: ${COLORS.gray}; text-transform: uppercase; letter-spacing: 0.5px;">Time slots</p>
          <p style="margin: 0; font-size: 15px; color: ${COLORS.darkGray}; line-height: 1.5;">${slotsFormatted}</p>
        </td>
      </tr>
      <tr>
        <td style="padding: 0 20px 16px 20px; border-top: 1px solid #e5e7eb;">
          <p style="margin: 0 0 4px 0; font-size: 13px; color: ${COLORS.gray}; text-transform: uppercase; letter-spacing: 0.5px;">Total paid</p>
          <p style="margin: 0; font-size: 20px; font-weight: 700; color: ${COLORS.orange};">${escapeHtml(String(totalPaid))}</p>
        </td>
      </tr>
    </table>
    ${navButton}
    <p style="margin: 0 0 16px 0;">We look forward to seeing you on the court!</p>
    <p style="margin: 0; font-size: 14px; color: ${COLORS.gray};">— The SportsBook Team</p>
  `;
}

/**
 * Owner notification when a player booking is confirmed (Stripe). slotsFormatted may contain <br/>.
 */
export function ownerNewBookingBodyHtml({
  ownerName,
  playerName,
  playerEmail,
  specialRequirement,
  groundName,
  bookingDate,
  slotsFormatted,
  totalPaid,
  navigationUrl,
}) {
  const navButton = navigationUrl
    ? `
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin: 24px 0;">
      <tr>
        <td align="center">
          <a href="${navigationUrl}" target="_blank" rel="noopener noreferrer"
            style="display: inline-block; padding: 12px 20px; background-color: ${COLORS.orange}; color: ${COLORS.white}; text-decoration: none; border-radius: 999px; font-size: 14px; font-weight: 600;">
            Navigate to Ground
          </a>
        </td>
      </tr>
    </table>
  `
    : "";

  const emailRow =
    playerEmail && String(playerEmail).trim()
      ? `
      <tr>
        <td style="padding: 0 20px 16px 20px; border-top: 1px solid #e5e7eb;">
          <p style="margin: 0 0 8px 0; font-size: 13px; color: ${COLORS.gray}; text-transform: uppercase; letter-spacing: 0.5px;">Player email</p>
          <p style="margin: 0; font-size: 15px; color: ${COLORS.darkGray};"><a href="mailto:${encodeURIComponent(String(playerEmail))}" style="color: ${COLORS.blue};">${escapeHtml(String(playerEmail))}</a></p>
        </td>
      </tr>
    `
      : "";

  const specialRequirementRow =
    specialRequirement && String(specialRequirement).trim()
      ? `
      <tr>
        <td style="padding: 0 20px 16px 20px; border-top: 1px solid #e5e7eb;">
          <p style="margin: 0 0 8px 0; font-size: 13px; color: ${COLORS.gray}; text-transform: uppercase; letter-spacing: 0.5px;">Special requirement</p>
          <p style="margin: 0; font-size: 15px; color: ${COLORS.darkGray}; white-space: pre-wrap;">${escapeHtml(String(specialRequirement))}</p>
        </td>
      </tr>
    `
      : "";

  return `
    <p style="margin: 0 0 16px 0;">Hi <strong>${escapeHtml(ownerName)}</strong>,</p>
    <p style="margin: 0 0 20px 0;"><strong>${escapeHtml(playerName)}</strong> has a new confirmed booking at <strong style="color: ${COLORS.navy};">${escapeHtml(groundName)}</strong>.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: ${COLORS.lightGray}; border-radius: 8px; margin: 0 0 20px 0;">
      <tr>
        <td style="padding: 16px 20px;">
          <p style="margin: 0 0 8px 0; font-size: 13px; color: ${COLORS.gray}; text-transform: uppercase; letter-spacing: 0.5px;">Ground</p>
          <p style="margin: 0; font-size: 16px; font-weight: 600; color: ${COLORS.navy};">${escapeHtml(groundName)}</p>
        </td>
      </tr>
      <tr>
        <td style="padding: 0 20px 16px 20px;">
          <p style="margin: 0 0 8px 0; font-size: 13px; color: ${COLORS.gray}; text-transform: uppercase; letter-spacing: 0.5px;">Player</p>
          <p style="margin: 0; font-size: 15px; color: ${COLORS.darkGray};">${escapeHtml(playerName)}</p>
        </td>
      </tr>
      ${emailRow}
      ${specialRequirementRow}
      <tr>
        <td style="padding: 0 20px 16px 20px; border-top: 1px solid #e5e7eb;">
          <p style="margin: 0 0 8px 0; font-size: 13px; color: ${COLORS.gray}; text-transform: uppercase; letter-spacing: 0.5px;">Date</p>
          <p style="margin: 0; font-size: 16px; font-weight: 600; color: ${COLORS.navy};">${escapeHtml(bookingDate)}</p>
        </td>
      </tr>
      <tr>
        <td style="padding: 0 20px 16px 20px;">
          <p style="margin: 0 0 8px 0; font-size: 13px; color: ${COLORS.gray}; text-transform: uppercase; letter-spacing: 0.5px;">Time slots</p>
          <p style="margin: 0; font-size: 15px; color: ${COLORS.darkGray}; line-height: 1.5;">${slotsFormatted}</p>
        </td>
      </tr>
      <tr>
        <td style="padding: 0 20px 16px 20px; border-top: 1px solid #e5e7eb;">
          <p style="margin: 0 0 4px 0; font-size: 13px; color: ${COLORS.gray}; text-transform: uppercase; letter-spacing: 0.5px;">Total paid</p>
          <p style="margin: 0; font-size: 20px; font-weight: 700; color: ${COLORS.orange};">${escapeHtml(String(totalPaid))}</p>
        </td>
      </tr>
    </table>
    ${navButton}
    <p style="margin: 0; font-size: 14px; color: ${COLORS.gray};">You can manage this booking from your owner dashboard.</p>
    <p style="margin: 16px 0 0 0; font-size: 14px; color: ${COLORS.gray};">— The SportsBook Team</p>
  `;
}

/**
 * Build cancellation email body. slotsFormatted may contain <br/> (do not pass raw user input).
 */
export function cancellationBodyHtml({ groundName, bookingDate, slotsFormatted, refundLine = null }) {
  const refundHtml = refundLine
    ? `<p style="margin: 0 0 16px 0; font-weight: 600; color: ${COLORS.navy};">${escapeHtml(refundLine)}</p>`
    : "";
  return `
    <p style="margin: 0 0 16px 0;">Your booking has been cancelled as requested.</p>
    ${refundHtml}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: ${COLORS.lightGray}; border-radius: 8px; margin: 0 0 20px 0;">
      <tr>
        <td style="padding: 16px 20px;">
          <p style="margin: 0 0 8px 0; font-size: 13px; color: ${COLORS.gray}; text-transform: uppercase;">Ground</p>
          <p style="margin: 0; font-size: 16px; font-weight: 600; color: ${COLORS.navy};">${escapeHtml(groundName)}</p>
        </td>
      </tr>
      <tr>
        <td style="padding: 0 20px 16px 20px;">
          <p style="margin: 0 0 8px 0; font-size: 13px; color: ${COLORS.gray}; text-transform: uppercase;">Date</p>
          <p style="margin: 0; font-size: 15px; color: ${COLORS.darkGray};">${escapeHtml(bookingDate)}</p>
        </td>
      </tr>
      <tr>
        <td style="padding: 0 20px 16px 20px;">
          <p style="margin: 0 0 8px 0; font-size: 13px; color: ${COLORS.gray}; text-transform: uppercase;">Cancelled slots</p>
          <p style="margin: 0; font-size: 15px; color: ${COLORS.darkGray}; line-height: 1.5;">${slotsFormatted}</p>
        </td>
      </tr>
    </table>
    <p style="margin: 0; font-size: 14px; color: ${COLORS.gray};">If you did not request this cancellation, please contact our support.</p>
    <p style="margin: 16px 0 0 0; font-size: 14px; color: ${COLORS.gray};">— The SportsBook Team</p>
  `;
}

/**
 * Owner cancellation notification body. slotsFormatted may contain <br/> (do not pass raw user input).
 */
export function ownerCancellationBodyHtml({ ownerName, playerName, playerEmail, groundName, bookingDate, slotsFormatted }) {
  const emailRow =
    playerEmail && String(playerEmail).trim()
      ? `<p style="margin: 0 0 14px 0;">Player email: <a href="mailto:${encodeURIComponent(
          String(playerEmail)
        )}" style="color: ${COLORS.blue};">${escapeHtml(String(playerEmail))}</a></p>`
      : "";

  return `
    <p style="margin: 0 0 16px 0;">Hi <strong>${escapeHtml(ownerName)}</strong>,</p>
    <p style="margin: 0 0 14px 0;">A confirmed booking has been cancelled for your ground.</p>
    <p style="margin: 0 0 14px 0;"><strong>Player:</strong> ${escapeHtml(playerName)}</p>
    ${emailRow}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: ${COLORS.lightGray}; border-radius: 8px; margin: 0 0 20px 0;">
      <tr>
        <td style="padding: 16px 20px;">
          <p style="margin: 0 0 8px 0; font-size: 13px; color: ${COLORS.gray}; text-transform: uppercase;">Ground</p>
          <p style="margin: 0; font-size: 16px; font-weight: 600; color: ${COLORS.navy};">${escapeHtml(groundName)}</p>
        </td>
      </tr>
      <tr>
        <td style="padding: 0 20px 16px 20px;">
          <p style="margin: 0 0 8px 0; font-size: 13px; color: ${COLORS.gray}; text-transform: uppercase;">Date</p>
          <p style="margin: 0; font-size: 15px; color: ${COLORS.darkGray};">${escapeHtml(bookingDate)}</p>
        </td>
      </tr>
      <tr>
        <td style="padding: 0 20px 16px 20px;">
          <p style="margin: 0 0 8px 0; font-size: 13px; color: ${COLORS.gray}; text-transform: uppercase;">Cancelled slots</p>
          <p style="margin: 0; font-size: 15px; color: ${COLORS.darkGray}; line-height: 1.5;">${slotsFormatted}</p>
        </td>
      </tr>
    </table>
    <p style="margin: 0; font-size: 14px; color: ${COLORS.gray};">You can review your updated schedule from the owner dashboard.</p>
    <p style="margin: 16px 0 0 0; font-size: 14px; color: ${COLORS.gray};">— The SportsBook Team</p>
  `;
}
